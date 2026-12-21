export type Operation = "register" | "search";
export const labels = { register: "Ders kaydı", search: "Ders arama" };
export const intervals = [5, 10, 15, 30, 60];
export interface Sample {
  id: string;
  operation: Operation;
  time: number;
  ms: number;
  status: number;
}
export interface Bucket {
  time: number;
  median: number;
  p95: number;
  requests: number;
  errors: number;
  errorRate: number;
}

export function validate(item: unknown): asserts item is Sample {
  const s = item as Sample;
  if (
    !s ||
    typeof s.id !== "string" ||
    !s.id ||
    !["register", "search"].includes(s.operation) ||
    !Number.isSafeInteger(s.time) ||
    !Number.isFinite(s.ms) ||
    s.ms < 0 ||
    !Number.isInteger(s.status) ||
    s.status < 100 ||
    s.status > 599
  ) {
    throw Error("Geçersiz ölçüm satırı. API alanlarını kontrol edin.");
  }
}
export function aggregate(
  payload: unknown,
  op: Operation,
  from: number,
  to: number,
  seconds: number,
): Bucket[] {
  if (!intervals.includes(seconds)) throw Error("Geçersiz zaman adımı.");
  if (
    !payload ||
    typeof payload !== "object" ||
    !("samples" in payload) ||
    !Array.isArray(payload.samples)
  )
    throw Error("Beklenmeyen JSON. Ölçüm listesi bulunamadı.");
  const seen = new Set<string>();
  const groups = new Map<number, Sample[]>();
  const step = seconds * 1000;
  for (const item of payload.samples) {
    validate(item);
    if (
      item.time < from ||
      item.time >= to ||
      item.operation !== op ||
      seen.has(item.id)
    )
      continue;
    seen.add(item.id);
    // Epoch-aligned windows remain stable between dashboard refreshes.
    const time = Math.floor(item.time / step) * step;
    if (!groups.has(time)) groups.set(time, []);
    groups.get(time)!.push(item);
  }
  return [...groups]
    .sort(([a], [b]) => a - b)
    .map(([time, rows]) => {
      const n = rows.length;
      const values = rows.map((s) => s.ms).sort((a, b) => a - b);
      const errors = rows.filter((s) => s.status >= 400).length;
      return {
        time,
        requests: n,
        errors,
        errorRate: (100 * errors) / n,
        median:
          (values[Math.floor((n - 1) / 2)] + values[Math.floor(n / 2)]) / 2,
        p95: values[Math.ceil(n * 0.95) - 1],
      };
    });
}
