"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const KOK = "#2b7b84";
const JET = "#2b2b2b";
const MONTHS = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const fmt = (iso: string) => {
  const d = new Date(iso);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
};

const tooltipStyle = {
  contentStyle: { border: `1px solid ${JET}`, borderRadius: 0, background: "#f9f6ee", fontFamily: "Helvetica, Arial, sans-serif", fontSize: 12 },
  cursor: { fill: "rgba(43,123,132,0.12)" },
};

/** Zaman içinde görüntülenme / tekil ziyaretçi — köşeli çubuklar. */
export function TrafficChart({ points, bucket }: { points: { date: string; views: number; visitors: number }[]; bucket: string }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        <BarChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -16 }} barGap={1}>
          <CartesianGrid stroke={JET} strokeOpacity={0.1} vertical={false} />
          <XAxis dataKey="date" tickFormatter={fmt} tick={{ fontSize: 11, fill: JET }} axisLine={{ stroke: JET, strokeWidth: 1 }} tickLine={false} minTickGap={16} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: JET }} axisLine={false} tickLine={false} />
          <Tooltip {...tooltipStyle} labelFormatter={(l) => (bucket === "week" ? `${fmt(String(l))} haftası` : fmt(String(l)))} />
          <Legend iconType="square" wrapperStyle={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.1em" }} />
          <Bar dataKey="views" name="Görüntülenme" fill={JET} radius={0} />
          <Bar dataKey="visitors" name="Tekil ziyaretçi" fill={KOK} radius={0} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Basit yatay çubuk listesi (yazar, sayı, kaynak dağılımları). */
export function HBars({ rows, empty = "Veri yok" }: { rows: { label: string; views: number; sub?: string }[]; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.views));
  if (!rows.length) return <p className="py-4 text-sm text-jet/50">{empty}</p>;
  return (
    <ul className="grid gap-2">
      {rows.map((r) => (
        <li key={r.label} className="grid gap-1">
          <div className="flex justify-between gap-3 text-sm">
            <span className="truncate">
              {r.label}
              {r.sub ? <span className="ml-2 text-jet/50">{r.sub}</span> : null}
            </span>
            <span className="tabular-nums font-bold">{r.views.toLocaleString("tr-TR")}</span>
          </div>
          <div className="h-2.5 bg-jet/10">
            <div className="h-full bg-kok" style={{ width: `${(r.views / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
