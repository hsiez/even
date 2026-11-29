const countFormat = new Intl.NumberFormat();
const costFormat = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 6,
});
const labels = {
  inputTokens: "Input tokens",
  outputTokens: "Output tokens",
  costUsd: "Cost",
  stepCount: "Recorded steps",
};

export function metricValue(trace, field) {
  const value = trace[field];
  const recorded = trace.usageCoverage?.[field];
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    recorded === 0
  )
    return { text: "—", label: `${labels[field]} not recorded` };
  const partial = recorded !== undefined && recorded < trace.stepCount;
  const text =
    field === "costUsd"
      ? value > 0 && value < 0.000001
        ? "<$0.000001"
        : costFormat.format(value)
      : countFormat.format(value);
  return {
    text: `${text}${partial ? "+" : ""}`,
    label: `${labels[field]}: ${text}${partial ? `, partial total from ${recorded} of ${trace.stepCount} recorded steps` : ""}`,
  };
}
