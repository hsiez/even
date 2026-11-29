export const traceColumns = [
  {
    id: "startedAt",
    label: "Time",
    preferredRem: 18,
    minRem: 10,
    sortable: true,
  },
  {
    id: "durationMs",
    label: "Duration",
    preferredRem: 8,
    minRem: 7,
    sortable: true,
  },
  { id: "agent", label: "Agent", preferredRem: 10, minRem: 6 },
  { id: "operation", label: "Operation", preferredRem: 14, minRem: 8 },
  { id: "session", label: "Session", preferredRem: 12, minRem: 8 },
  { id: "inputTokens", label: "In tok", preferredRem: 7, minRem: 5 },
  { id: "outputTokens", label: "Out tok", preferredRem: 7, minRem: 5 },
  { id: "costUsd", label: "Cost", preferredRem: 8, minRem: 6 },
  { id: "stepCount", label: "Steps", preferredRem: 7, minRem: 6 },
  { id: "status", label: "Status", minRem: 8 },
];

export function rootFontSize() {
  return typeof document === "undefined"
    ? 16
    : parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
}

export function columnLimits(column) {
  const root = rootFontSize();
  return { min: column.minRem * root, max: 96 * root };
}

export function normalizeColumnWidths(widths) {
  return Object.fromEntries(
    traceColumns
      .filter((column) => column.preferredRem !== undefined)
      .flatMap((column) => {
        const width = widths?.[column.id];
        if (typeof width !== "number" || !Number.isFinite(width)) return [];
        const { min, max } = columnLimits(column);
        return [[column.id, Math.min(max, Math.max(min, width))]];
      }),
  );
}
