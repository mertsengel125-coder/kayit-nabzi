import {
  DataSourceApi,
  DataQueryRequest,
  DataQueryResponse,
  DataSourceInstanceSettings,
  createDataFrame,
  FieldType,
  DataFrame,
  LoadingState,
} from "@grafana/data";
import { DataQuery } from "@grafana/schema";
import { getBackendSrv, isFetchError } from "@grafana/runtime";
import {
  lastValueFrom,
  timeout,
  TimeoutError,
  Observable,
  combineLatest,
  map,
  of,
} from "rxjs";
import {
  aggregate,
  labels,
  Operation,
  Bucket,
  Sample,
  validate,
} from "./aggregate";

export interface Query extends DataQuery {
  operation?: Operation;
  seconds?: number;
  live?: boolean;
}
export const defaults = { operation: "register" as const, seconds: 5 };
export class Source extends DataSourceApi<Query> {
  private url: string;
  constructor(settings: DataSourceInstanceSettings) {
    super(settings);
    this.url = (
      settings.url || "/api/datasources/proxy/uid/" + settings.uid
    ).replace(/\/$/, "");
  }
  getDefaultQuery() {
    return defaults;
  }
  async read(path: string) {
    try {
      const response = await lastValueFrom(
        getBackendSrv()
          .fetch<unknown>({ url: this.url + path, showErrorAlert: false })
          .pipe(timeout(6000)),
      );
      return response.data;
    } catch (e) {
      if (e instanceof TimeoutError)
        throw Error("Ölçüm isteği zaman aşımına uğradı. Yenileyin.", {
          cause: e,
        });
      const status = isFetchError(e) ? e.status : 0;
      if (status === 400)
        throw Error("Geçersiz istek. İşlemi ve tarih aralığını kontrol edin.", {
          cause: e,
        });
      throw Error(
        "Ölçüm servisine ulaşılamadı" +
          (status ? " (HTTP " + status + ")" : "") +
          ". Bağlantıyı kontrol edip yenileyin.",
        { cause: e },
      );
    }
  }
  async testDatasource() {
    try {
      const data = (await this.read("/health")) as { status?: string };
      if (data?.status !== "ok") throw Error("Servis hazır değil.");
      return {
        status: "success",
        message: "Kayıt API ve PostgreSQL bağlantısı başarılı.",
      };
    } catch (e) {
      return { status: "error", message: (e as Error).message };
    }
  }
  query(req: DataQueryRequest<Query>): Observable<DataQueryResponse> {
    const from = req.range.from.valueOf(),
      to = req.range.to.valueOf();
    if (to <= from || to - from > 3600000)
      throw Error("En fazla 1 saatlik bir zaman aralığı seçin.");
    const targets = req.targets.filter((q) => !q.hide);
    if (!targets.length) return of({ data: [] });
    const live = req.range.raw.to === "now";
    return combineLatest(
      targets.map((q) => this.frames(q, from, to, live && !!q.live)),
    ).pipe(
      map((data) => ({
        data,
        state:
          live && targets.some((q) => q.live)
            ? LoadingState.Streaming
            : LoadingState.Done,
      })),
    );
  }
  private frames(q: Query, from: number, to: number, live: boolean) {
    const { operation, seconds } = { ...defaults, ...q };
    const span = to - from;
    const history = async (start: number, end: number) => {
      const params = new URLSearchParams({
        operation,
        from: String(start),
        to: String(end),
      });
      const body = await this.read("/samples?" + params);
      if (
        !body ||
        typeof body !== "object" ||
        !("samples" in body) ||
        !Array.isArray(body.samples)
      )
        throw Error("Beklenmeyen JSON. Ölçüm listesi bulunamadı.");
      return body.samples as Sample[];
    };
    return new Observable<DataFrame>((subscriber) => {
      const buffer = new Map<string, Sample>();
      let socket: WebSocket | undefined;
      let retry: number | undefined,
        watchdog: number | undefined,
        attempts = 0;
      let received = 0,
        lastId = "",
        ready = false,
        state = live ? "connecting" : "history";
      const add = (sample: Sample) => {
        validate(sample);
        if (sample.operation === operation) buffer.set(sample.id, sample);
      };
      const emit = () => {
        const end = live ? Date.now() + 1 : to;
        const start = end - span;
        for (const [id, row] of buffer) if (row.time < start) buffer.delete(id);
        const rows = aggregate(
          { samples: [...buffer.values()] },
          operation,
          start,
          end,
          seconds,
        );
        const numeric = (name: keyof Bucket, unit: string) => ({
          name,
          type: FieldType.number,
          config: { unit },
          values: rows.map((r) => r[name]),
        });
        subscriber.next(
          createDataFrame({
            name: labels[operation],
            refId: q.refId,
            meta: {
              custom: {
                operation,
                seconds,
                state,
                received,
                lastId,
                from: start,
                to: end,
              },
            },
            fields: [
              {
                name: "time",
                type: FieldType.time,
                values: rows.map((r) => r.time),
              },
              numeric("p95", "ms"),
              numeric("median", "ms"),
              numeric("requests", "short"),
              numeric("errors", "short"),
              numeric("errorRate", "percent"),
            ],
          }),
        );
      };
      const connect = () => {
        if (subscriber.closed) return;
        const url = new URL(
          this.url + "/stream?operation=" + operation,
          window.location.href,
        );
        url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
        const ws = (socket = new WebSocket(url));
        const resetTimer = () => {
          window.clearTimeout(watchdog);
          watchdog = window.setTimeout(() => ws.close(), 9000);
        };
        resetTimer();
        ws.onopen = async () => {
          // Re-read an overlapping window after opening, so requests arriving during the
          // REST round trip and during reconnect are covered. IDs remove duplicates.
          const end = Date.now() + 1;
          try {
            const rows = await history(end - span, end);
            if (
              subscriber.closed ||
              ws !== socket ||
              ws.readyState !== WebSocket.OPEN
            )
              return;
            rows.forEach(add);
            ready = true;
            attempts = 0;
            state = "live";
            emit();
          } catch {
            ws.close();
          }
        };
        ws.onmessage = (e) => {
          try {
            const row = JSON.parse(e.data);
            add(row);
            lastId = row.id;
            received++;
            resetTimer();
            if (ready) emit();
          } catch {
            ws.close();
          }
        };
        ws.onclose = () => {
          window.clearTimeout(watchdog);
          if (subscriber.closed) return;
          ready = false;
          state = "reconnecting";
          emit();
          retry = window.setTimeout(
            connect,
            Math.min(8000, 500 * 2 ** attempts++),
          );
        };
        ws.onerror = () => ws.close();
      };
      history(from, to)
        .then((rows) => {
          if (subscriber.closed) return;
          rows.forEach(add);
          emit();
          if (live) connect();
          else subscriber.complete();
        })
        .catch((e) => subscriber.error(e));
      return () => {
        window.clearTimeout(retry);
        window.clearTimeout(watchdog);
        socket?.close();
      };
    });
  }
}
