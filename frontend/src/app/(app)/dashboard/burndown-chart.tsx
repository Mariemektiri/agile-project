"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";
import { burndownRows, burndownUnit, type Burndown, type BurndownRow, type BurndownUnit } from "@/lib/dashboard";

// Même palette que la vélocité : slot catégoriel 1 pour la donnée réelle,
// gris secondaire en pointillés pour la référence (ligne idéale).
const SERIES_1 = "#257de0";
const REFERENCE = "#666666";
const TEXT_SECONDARY = "#666666";
const GRID = "#e5e5e5";

const formatNumber = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });

function makeTooltip(unit: BurndownUnit) {
  return function BurndownTooltip({ active, payload }: TooltipContentProps<ValueType, NameType>) {
    const row = payload?.[0]?.payload as BurndownRow | undefined;
    if (!active || !row) return null;
    return (
      <div className="rounded border border-slate-200 bg-white px-3 py-2 text-sm shadow">
        <p className="font-medium text-slate-900">{row.label}</p>
        <p className="text-slate-600">
          Restant :{" "}
          {row.remaining === null ? "à venir" : `${formatNumber(row.remaining)} ${burndownUnit(unit, row.remaining)}`}
        </p>
        <p className="text-slate-600">Idéal : {formatNumber(row.ideal)} {burndownUnit(unit, row.ideal)}</p>
      </div>
    );
  };
}

function LegendItem({ color, dashed, children }: { color: string; dashed?: boolean; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-2">
      <svg width="20" height="8" aria-hidden="true">
        <line x1="0" y1="4" x2="20" y2="4" stroke={color} strokeWidth="2" strokeDasharray={dashed ? "4 3" : undefined} />
      </svg>
      {children}
    </span>
  );
}

export function BurndownChart({ burndown }: { burndown: Burndown }) {
  const rows = burndownRows(burndown);
  const unitTitle = burndown.unit === "STORY_POINTS" ? "story points" : "stories";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-4 text-sm text-slate-600" data-testid="burndown-legend">
        <LegendItem color={SERIES_1}>Restant réel</LegendItem>
        <LegendItem color={REFERENCE} dashed>Idéal</LegendItem>
      </div>
      <div className="h-64 w-full" role="img" aria-label={`Burndown en ${unitTitle} : travail restant réel et ligne idéale par jour`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: GRID }} tick={{ fill: TEXT_SECONDARY, fontSize: 12 }} minTickGap={12} />
            <YAxis allowDecimals={false} domain={[0, (max: number) => Math.max(1, Math.ceil(max))]} tickLine={false} axisLine={false} tick={{ fill: TEXT_SECONDARY, fontSize: 12 }} />
            <Tooltip content={makeTooltip(burndown.unit)} cursor={{ stroke: GRID, strokeWidth: 1 }} />
            <Line dataKey="ideal" name="Idéal" stroke={REFERENCE} strokeWidth={2} strokeDasharray="4 3" dot={false} activeDot={false} isAnimationActive={false} />
            <Line dataKey="remaining" name="Restant réel" stroke={SERIES_1} strokeWidth={2} dot={{ r: 4, fill: SERIES_1, stroke: "#ffffff", strokeWidth: 2 }} activeDot={{ r: 5 }} connectNulls={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-slate-600">Voir les données</summary>
        <table className="mt-2 w-full max-w-md text-left" data-testid="burndown-table">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-1 font-medium">Jour</th>
              <th className="py-1 text-right font-medium">Restant ({unitTitle})</th>
              <th className="py-1 text-right font-medium">Idéal</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.date} className="border-b border-slate-100">
                <td className="py-1">{r.date}</td>
                <td className="py-1 text-right tabular-nums">{r.remaining === null ? "—" : formatNumber(r.remaining)}</td>
                <td className="py-1 text-right tabular-nums">{formatNumber(r.ideal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
