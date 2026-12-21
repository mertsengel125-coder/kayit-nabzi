import React, { useState } from "react";
import { PanelProps, LoadingState } from "@grafana/data";
import { useTheme2 } from "@grafana/ui";
import { clock, fmt, read, summary } from "./model";
import { Chart } from "./Chart";
import "./panel.css";
import { Insight } from "./Insight";

export interface Options {
  limit: number;
  mode: "detail" | "simple";
}
function Mark() {
  return (
    <svg width="32" height="32" viewBox="0 0 40 40" aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="38"
        height="38"
        rx="11"
        fill="currentColor"
        opacity=".12"
      />
      <path
        d="M6 22H13L17 10L23 30L27 17L30 22H34"
        stroke="currentColor"
        fill="none"
        strokeWidth="2.8"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function Pulse({ width, height, data, options }: PanelProps<Options>) {
  const dark = useTheme2().isDark;
  const [pinned, setPinned] = useState<number>();
  const frame = data.series[0];
  const points = frame ? read(frame) : [];
  const step = Number(frame?.meta?.custom?.seconds || 5) * 1000;
  const stream = frame?.meta?.custom;
  const last = points[points.length - 1];
  const chosen = points.find((p) => p.time === pinned);
  const focus = chosen || last;
  const limit = options.limit > 0 ? options.limit : 300;
  const stats = summary(points, limit);
  const compact = width < 590;
  const pad = compact ? 12 : 24;
  const inner = width - 2 * pad;
  const small = height < 320 || width < 270;
  const showDetails =
    options.mode !== "simple" && height >= (compact ? 485 : 405);
  const showAI = showDetails && height >= (compact ? 510 : 452);
  const chartHeight =
    height -
    (showAI ? 64 : 0) -
    (compact ? 202 : 190) -
    (showDetails ? (compact ? 116 : 93) : 0);
  const over = last?.p95 > limit;
  const error = data.error?.message || data.errors?.[0]?.message;
  const message =
    error ||
    (data.state === LoadingState.Loading
      ? "Ölçümler alınıyor…"
      : frame?.length
        ? "Kayıt API kaynağını seçin."
        : "Bu aralıkta ölçüm yok. Son 3 dakikayı seçip yenileyin.");
  return (
    <section
      data-testid="kayit-panel"
      className={"kn " + (dark ? "dark" : "light") + (compact ? " narrow" : "")}
      style={{ width, height, paddingInline: pad }}
    >
      {height >= 112 && (
        <header>
          <div className="brand">
            <Mark />
            <div>
              <div className="eyebrow">KAYIT NABZI</div>
              <h2>{frame?.name || "Ders kaydı"}</h2>
            </div>
          </div>
          {last && !error && width >= 290 && (
            <span
              className={
                "pill " +
                (over || stream?.state === "reconnecting" ? "kn-over" : "")
              }
            >
              <i />
              {stream?.state === "reconnecting"
                ? "Yeniden bağlanıyor"
                : over
                  ? "Eşik aşıldı"
                  : "Eşik altında"}
            </span>
          )}
        </header>
      )}
      {error || !last ? (
        <div role="status" className="empty">
          {message}
        </div>
      ) : small ? (
        <div className="empty">
          {height > 86 && <strong>p95 · {fmt(last.p95)} ms</strong>}
          {height > 180 && (
            <span>
              Eşik {limit} ms · {stats.requests} istek
            </span>
          )}
        </div>
      ) : (
        <>
          {showDetails && (
            <div className="stats">
              <div>
                <span>Son p95</span>
                <strong
                  style={{ color: over ? "var(--amber)" : "var(--mint)" }}
                >
                  {fmt(last.p95)} <small>ms</small>
                </strong>
              </div>
              <div>
                <span>En yüksek p95</span>
                <strong>
                  {fmt(stats.peak)} <small>ms</small>
                </strong>
              </div>
              <div>
                <span>Toplam istek</span>
                <strong>{fmt(stats.requests)}</strong>
              </div>
              <div>
                <span>Hata oranı</span>
                <strong>%{stats.rate.toFixed(1).replace(".", ",")}</strong>
              </div>
            </div>
          )}
          {showAI && (
            <Insight
              points={points}
              selected={chosen?.time}
              limit={limit}
              step={step}
              from={Number(stream?.from || 0)}
              to={Number(stream?.to || Date.now())}
              stale={stream?.state === "reconnecting"}
              compact={width < 700}
            />
          )}
          <div className="legend">
            <span>p95</span>
            <span>Ortanca</span>
            <span>Eşik {limit} ms</span>
            {!compact && (
              <em>
                {stats.breaches} / {points.length} dilimde eşik aşıldı
              </em>
            )}
          </div>
          <Chart
            points={points}
            width={inner}
            height={Math.max(68, chartHeight)}
            step={step}
            limit={limit}
            selected={chosen?.time}
            pin={setPinned}
          />
          <div className="detail" aria-live="polite">
            <b>
              {chosen ? "Seçili" : "Son"} · {clock(focus.time)}
            </b>
            <span>{focus.requests} istek</span>
            {!compact && (
              <>
                <span>{focus.errors} hata</span>
                <span>p95 {fmt(focus.p95)} ms</span>
              </>
            )}
            {chosen ? (
              <button type="button" onClick={() => setPinned(undefined)}>
                Temizle
              </button>
            ) : width > 760 ? (
              <em>Ayrıntı için tıkla veya ← → kullan</em>
            ) : null}
          </div>
        </>
      )}
      <footer>
        {width >= 580 && stream?.state && (
          <span
            data-testid="live-state"
            data-id={stream.lastId}
            data-from={stream.from}
            data-to={stream.to}
            data-count={stats.requests}
            style={{
              color: stream.state === "live" ? "var(--mint)" : "var(--amber)",
            }}
          >
            {stream.state === "live"
              ? "● WebSocket · " + stream.received + " mesaj"
              : stream.state === "reconnecting"
                ? "Koptu · Son veri gösteriliyor"
                : stream.state === "connecting"
                  ? "Bağlanıyor…"
                  : "REST · Geçmiş"}
          </span>
        )}
        {width >= 580 && (
          <span>
            Yerel HTTP deneyi{last ? " · " + step / 1000 + " sn aralık" : ""}
          </span>
        )}
        <span>
          Developed by <b>Arif Mert Şengel</b>
        </span>
      </footer>
    </section>
  );
}
