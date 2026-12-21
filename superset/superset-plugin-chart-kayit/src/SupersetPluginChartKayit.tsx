import React from "react";
type Row = {
  operation: string;
  p95: number;
  median_ms: number;
  requests: number;
  error_rate: number;
};
type Props = {
  rows: Row[];
  width: number;
  height: number;
  showMedian: boolean;
};
export default function SupersetPluginChartKayit({
  rows,
  width,
  height,
  showMedian,
}: Props) {
  const max = Math.max(1, ...rows.map((r) => Number(r.p95)));
  return (
    <section
      data-testid="kn-superset"
      style={{
        width,
        height,
        background: "#0d1726",
        borderRadius: 12,
        padding: width < 500 ? 16 : 32,
        overflow: "auto",
        color: "#f3f7ff",
        fontFamily: "system-ui",
      }}
    >
      <div
        style={{
          color: "#53dfbb",
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: 2,
        }}
      >
        KAYIT NABZI / 03 DK
      </div>
      <div
        style={{
          fontSize: width < 500 ? 20 : 28,
          fontWeight: 650,
          margin: "8px 0",
        }}
      >
        Yanıt süresi karşılaştırması
      </div>
      <div style={{ color: "#b8c7de" }}>
        Son 3 dakika · PostgreSQL · milisaniye
      </div>
      {rows.length === 0 && <p>Bu aralıkta ölçüm bulunamadı.</p>}
      {[...rows]
        .sort((a, b) => b.p95 - a.p95)
        .map((r) => (
          <div key={r.operation} style={{ margin: "28px 0" }}>
            <div style={{ fontSize: 17, fontWeight: 650 }}>
              {r.operation === "register" ? "Ders kaydı" : "Ders arama"}
            </div>
            {(["p95", "median_ms"] as const)
              .filter((k) => showMedian || k === "p95")
              .map((k) => (
                <div
                  key={k}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "65px 1fr 70px",
                    alignItems: "center",
                    gap: 12,
                    margin: "10px 0",
                  }}
                >
                  <span style={{ color: "#c2cfe5" }}>
                    {k === "p95" ? "p95" : "Ortanca"}
                  </span>
                  <div
                    style={{
                      background: "#233248",
                      height: 14,
                      borderRadius: 4,
                    }}
                  >
                    <div
                      style={{
                        height: 14,
                        borderRadius: 4,
                        background: k === "p95" ? "#53dfbb" : "#8da8ff",
                        width: (100 * r[k]) / max + "%",
                      }}
                    />
                  </div>
                  <strong>{Math.round(r[k])} ms</strong>
                </div>
              ))}
            <div style={{ color: "#a1b6ce", fontSize: 12 }}>
              {r.requests} istek · %{Number(r.error_rate).toFixed(1)} hata
            </div>
          </div>
        ))}
      <div
        style={{
          borderTop: "1px solid #324059",
          paddingTop: 14,
          color: "#bdcce1",
        }}
      >
        Developed by <b>Arif Mert Şengel</b>
      </div>
    </section>
  );
}
