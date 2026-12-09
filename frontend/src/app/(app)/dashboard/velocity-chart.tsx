"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";
import type { VelocityPoint } from "@/lib/dashboard";

// Palette de référence, slot catégoriel 1 (validé : bande de luminance, chroma, contraste 3:1 sur blanc).
const SERIES_1 = "#257de0";
const TEXT_SECONDARY = "#666666";
const GRID = "#e5e5e5";

function VelocityTooltip({ active, payload }: TooltipContentProps<ValueType, NameType>) {
  const point = payload?.[0]?.payload as VelocityPoint | undefined;
  if (!active || !point) return null;
  return (
    <div className="rounded border border-slate-200 bg-white px-3 py-2 text-sm shadow">
      <p className="font-medium text-slate-900">{point.name}</p>
      <p className="text-slate-600">
        {point.done} stor{point.done > 1 ? "ies terminées" : "y terminée"} sur {point.total}
      </p>
    </div>
  );
}

export function VelocityChart({ data }: { data: VelocityPoint[] }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="h-64 w-full" role="img" aria-label="Vélocité : user stories terminées par sprint">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: GRID }} tick={{ fill: TEXT_SECONDARY, fontSize: 12 }} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: TEXT_SECONDARY, fontSize: 12 }} />
            <Tooltip content={VelocityTooltip} cursor={{ fill: "rgba(0,0,0,0.04)" }} />
            <Bar dataKey="done" name="Stories terminées" fill={SERIES_1} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-slate-600">Voir les données</summary>
        <table className="mt-2 w-full max-w-md text-left" data-testid="velocity-table">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-1 font-medium">Sprint</th>
              <th className="py-1 text-right font-medium">Terminées</th>
              <th className="py-1 text-right font-medium">Stories du sprint</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.sprintId} className="border-b border-slate-100">
                <td className="py-1">{d.name}</td>
                <td className="py-1 text-right tabular-nums">{d.done}</td>
                <td className="py-1 text-right tabular-nums">{d.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
