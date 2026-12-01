export function relativeTime(date, now, locale) {
  const seconds = (date.getTime() - new Date(now).getTime()) / 1000;
  if (!Number.isFinite(seconds)) return undefined;
  const units = [
    [31536000, "year"],
    [2592000, "month"],
    [604800, "week"],
    [86400, "day"],
    [3600, "hour"],
    [60, "minute"],
  ];
  const [scale, unit] = units.find(([size]) => Math.abs(seconds) >= size) ?? [
    1,
    "second",
  ];
  const value = unit === "second" ? 0 : Math.trunc(seconds / scale);
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
    value,
    unit,
  );
}
