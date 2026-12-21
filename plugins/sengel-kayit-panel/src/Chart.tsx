import React, { useId, useState } from "react";
import { clock, fmt, Point } from "./model";

interface Props {
  points: Point[];
  limit: number;
  step: number;
  selected?: number;
  pin: (time?: number) => void;
  width: number;
  height: number;
}
export function Chart({
  points,
  limit,
  step,
  selected,
  pin,
  width,
  height,
}: Props) {
  const id = "pulse" + useId().replace(/[^a-z0-9]/gi, "");
  const [hover, setHover] = useState<number>();
  const start = points[0].time,
    end = points[points.length - 1].time;
  const left = 38,
    right = width - 17,
    top = 12,
    bottom = height - 27;
  const span = Math.max(step, end - start);
  const x = (time: number) => left + ((right - left) * (time - start)) / span;
  const max = Math.max(limit, ...points.map((p) => p.p95));
  const unit = max > 1500 ? 250 : max > 600 ? 100 : max > 300 ? 50 : 25;
  const ceiling = Math.ceil((max * 1.06) / (unit * 4)) * unit * 4;
  const y = (value: number) => bottom - ((bottom - top) * value) / ceiling;
  const active = points.find((p) => p.time === (hover ?? selected));
  const last = points[points.length - 1];
  const segments: Point[][] = [];
  points.forEach((p, i) => {
    if (!i || p.time - points[i - 1].time > step * 1.5) segments.push([]);
    segments[segments.length - 1].push(p);
  });
  const line = (rows: Point[], key: "p95" | "median") =>
    rows.map((p, i) => (i ? "L" : "M") + x(p.time) + "," + y(p[key])).join(" ");
  const nearest = (
    e: React.PointerEvent<SVGSVGElement> | React.MouseEvent<SVGSVGElement>,
  ) => {
    const pos = e.clientX - e.currentTarget.getBoundingClientRect().left;
    return points.reduce((a, b) =>
      Math.abs(x(a.time) - pos) < Math.abs(x(b.time) - pos) ? a : b,
    );
  };
  const ticks = Math.min(
    points.length,
    Math.max(2, Math.floor((width - 40) / 110) + 1),
  );
  const title = active ?? last;
  const short = height < 170;
  return (
    <div className="kn-chart" style={{ width, height }}>
      <svg
        width={width}
        height={height}
        role="slider"
        aria-label="Zaman çizgisi"
        tabIndex={0}
        aria-valuemin={1}
        aria-valuemax={points.length}
        aria-valuenow={points.indexOf(title) + 1}
        aria-valuetext={
          clock(title.time) + ", p95 " + fmt(title.p95) + " milisaniye"
        }
        onPointerMove={(e) => setHover(nearest(e).time)}
        onPointerLeave={() => setHover(undefined)}
        onClick={(e) => {
          const t = nearest(e).time;
          pin(t === selected ? undefined : t);
        }}
        onKeyDown={(e) => {
          if (
            !["ArrowRight", "ArrowLeft", "Home", "End", "Escape"].includes(
              e.key,
            )
          )
            return;
          e.preventDefault();
          setHover(undefined);
          if (e.key === "Escape") return pin();
          const index =
            e.key === "Home"
              ? 0
              : e.key === "End"
                ? points.length - 1
                : points.indexOf(title) + (e.key === "ArrowLeft" ? -1 : 1);
          pin(points[Math.max(0, Math.min(index, points.length - 1))].time);
        }}
      >
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="var(--mint)" stopOpacity=".30" />
            <stop offset="1" stopColor="var(--mint)" stopOpacity=".015" />
          </linearGradient>
        </defs>
        {(short ? [0, 2, 4] : [0, 1, 2, 3, 4]).map((i) => (
          <g key={i}>
            <line
              x1={left}
              x2={right}
              y1={y((i * ceiling) / 4)}
              y2={y((i * ceiling) / 4)}
              stroke="var(--line)"
            />
            <text x={left - 9} y={y((i * ceiling) / 4) + 4} textAnchor="end">
              {(i * ceiling) / 4}
            </text>
          </g>
        ))}
        {Array.from({ length: ticks }, (_, i) => {
          const time =
            points[
              Math.round((i * (points.length - 1)) / Math.max(1, ticks - 1))
            ].time;
          return (
            <text
              key={time}
              x={x(time)}
              y={bottom + 20}
              textAnchor={
                i === 0 ? "start" : i === ticks - 1 ? "end" : "middle"
              }
            >
              {clock(time)}
            </text>
          );
        })}
        {segments.map((rows) => (
          <g key={rows[0].time}>
            <path
              d={
                line(rows, "p95") +
                " L" +
                x(rows[rows.length - 1].time) +
                "," +
                bottom +
                " L" +
                x(rows[0].time) +
                "," +
                bottom +
                " Z"
              }
              fill={"url(#" + id + ")"}
            />
            <path
              d={line(rows, "median")}
              stroke="var(--blue)"
              fill="none"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d={line(rows, "p95")}
              stroke="var(--mint)"
              fill="none"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
          </g>
        ))}
        <line
          x1={left}
          x2={right}
          y1={y(limit)}
          y2={y(limit)}
          stroke="var(--amber)"
          strokeWidth="1.4"
          strokeDasharray="6 5"
        />
        {points.map((p) =>
          p.p95 > limit || p === last || p === active || points.length < 3 ? (
            <circle
              key={p.time}
              cx={x(p.time)}
              cy={y(p.p95)}
              r={p === active ? 5 : 3.7}
              fill={p.p95 > limit ? "var(--amber)" : "var(--mint)"}
              stroke="var(--base)"
              strokeWidth="1.3"
            />
          ) : null,
        )}
        {active && (
          <line
            x1={x(active.time)}
            x2={x(active.time)}
            y1={top}
            y2={bottom}
            stroke="var(--ink)"
            strokeDasharray="3 4"
          />
        )}
      </svg>
      {active && height >= 100 && (
        <div
          className="kn-pop"
          style={{
            left: Math.max(
              0,
              Math.min(
                width - 155,
                x(active.time) + (x(active.time) > width * 0.55 ? -155 : 10),
              ),
            ),
            top: short ? 0 : 10,
          }}
        >
          <strong>{clock(active.time)}</strong>
          <div>
            p95 <b>{fmt(active.p95)} ms</b>
          </div>
          <div>
            Ortanca <b>{fmt(active.median)} ms</b>
          </div>
          {!short && (
            <div>
              Hata{" "}
              <b>
                {active.errors} / {active.requests}
              </b>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
