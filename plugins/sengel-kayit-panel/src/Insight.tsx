import React from "react";
import type { Point } from "./model";
import { clock, fmt } from "./model";
import { classify, features } from "./classifier";
import model from "./knn-model.json";

interface Props {
  points: Point[];
  selected?: number;
  limit: number;
  step: number;
  from: number;
  to: number;
  stale: boolean;
  compact: boolean;
}
export function Insight({
  points,
  selected,
  limit,
  step,
  from,
  to,
  stale,
  compact,
}: Props) {
  const rows = points
    .filter(
      (p) =>
        p.time >= from &&
        p.time + step <= to &&
        (selected === undefined || p.time <= selected),
    )
    .slice(-6);
  const end = rows[rows.length - 1];
  const values = features(rows);
  const warning = stale
    ? "Akış durdu. Tahmin bekletiliyor."
    : step !== 5000
      ? "AI için 5 sn adımını seç."
      : selected !== undefined && end?.time !== selected
        ? "Tamamlanmış bir dilim seç."
        : !values ||
            !end ||
            (to - (end.time + step) >= step && selected === undefined)
          ? "Altı tam 5 sn dilimi bekleniyor."
          : null;
  if (warning || !values)
    return (
      <div data-testid="kn-ai" className="kn-ai">
        k-NN · {warning}
      </div>
    );
  const prediction = classify(values, model);
  const sample = prediction.neighbor;
  const status = prediction.slow
    ? "Kalıcı yavaşlama olası"
    : "Kalıcı yavaşlama sinyali yok";
  return (
    <div
      className="kn-ai"
      data-testid="kn-ai"
      data-window={end.time}
      data-votes={prediction.votes}
    >
      <div>
        <strong
          style={{ color: prediction.slow ? "var(--amber)" : "var(--mint)" }}
        >
          k-NN · {status}
        </strong>
        <span>
          {clock(end.time)} · {prediction.votes}/{model.k} yavaşlama oyu ·{" "}
          {end.p95 > limit ? "Eşik aşıldı" : "Eşik aşılmadı"}
        </span>
      </div>
      {!compact && (
        <div>
          <strong>
            En yakın örnek · {sample.id} · {sample.slow ? "Yavaş" : "Olağan"}
          </strong>
          <span>
            Ortanca {fmt(sample.median)} ms · p95 {fmt(sample.p95)} ms
          </span>
        </div>
      )}
    </div>
  );
}
