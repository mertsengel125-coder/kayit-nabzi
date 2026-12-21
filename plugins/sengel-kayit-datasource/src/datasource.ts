import {
  DataSourceApi,
  DataQueryRequest,
  DataQueryResponse,
  DataSourceInstanceSettings,
  createDataFrame,
  FieldType,
} from "@grafana/data";
import { DataQuery } from "@grafana/schema";
import { getBackendSrv, isFetchError } from "@grafana/runtime";
import { lastValueFrom, timeout, TimeoutError } from "rxjs";
import { aggregate, labels, Operation, Bucket } from "./aggregate";

export interface Query extends DataQuery {
  operation?: Operation;
  seconds?: number;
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
        throw Error("Ölçüm isteği zaman aşımına uğradı. Yenileyin.");
      const status = isFetchError(e) ? e.status : 0;
      if (status === 400)
        throw Error("Geçersiz istek. İşlemi ve tarih aralığını kontrol edin.");
      throw Error(
        "Ölçüm servisine ulaşılamadı" +
          (status ? " (HTTP " + status + ")" : "") +
          ". Bağlantıyı kontrol edip yenileyin.",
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
  async query(req: DataQueryRequest<Query>): Promise<DataQueryResponse> {
    const from = req.range.from.valueOf(),
      to = req.range.to.valueOf();
    if (to <= from || to - from > 3600000)
      throw Error("En fazla 1 saatlik bir zaman aralığı seçin.");
    const data = await Promise.all(
      req.targets
        .filter((q) => !q.hide)
        .map(async (q) => {
          const { operation, seconds } = { ...defaults, ...q };
          const params = new URLSearchParams({
            operation,
            from: String(from),
            to: String(to),
          });
          const rows = aggregate(
            await this.read("/samples?" + params),
            operation,
            from,
            to,
            seconds,
          );
          const number = (name: keyof Bucket, unit: string) => ({
            name,
            type: FieldType.number,
            config: { unit },
            values: rows.map((r) => r[name]),
          });
          return createDataFrame({
            refId: q.refId,
            name: labels[operation],
            meta: { custom: { seconds, operation } },
            fields: [
              {
                name: "time",
                type: FieldType.time,
                values: rows.map((r) => r.time),
              },
              number("p95", "ms"),
              number("median", "ms"),
              number("requests", "short"),
              number("errors", "short"),
              number("errorRate", "percent"),
            ],
          });
        }),
    );
    return { data };
  }
}
