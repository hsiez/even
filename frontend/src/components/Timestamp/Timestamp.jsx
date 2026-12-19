import React from "react";
import { Tooltip } from "../Tooltip/Tooltip";
import { relativeTime } from "./relativeTime";

const clockFormat = {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
};

export function Timestamp({
  value,
  timeZone,
  locale,
  emphasis = "uniform",
  format = "full",
  now = Date.now(),
  interactive = true,
  tooltipDetail,
}) {
  const date = value == null ? null : new Date(value);
  if (!date || !Number.isFinite(date.getTime()))
    return <span>Unknown time</span>;
  const formatter = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "long",
    timeZone,
  });
  const zone = formatter.resolvedOptions().timeZone;
  const local = formatter.format(date);
  const utc = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "long",
    timeZone: "UTC",
  }).format(date);
  const displayOptions = {
    compact: { month: "short", day: "numeric" },
    time: { timeStyle: "medium" },
  };
  const displayFormatter = new Intl.DateTimeFormat(locale, {
    ...(displayOptions[format] ?? { dateStyle: "medium", timeStyle: "medium" }),
    timeZone,
  });
  const displayParts =
    format === "compact"
      ? [
          { type: "date", value: displayFormatter.format(date) },
          { type: "literal", value: " " },
          {
            type: "hour",
            value: new Intl.DateTimeFormat(locale, {
              ...clockFormat,
              timeZone,
            }).format(date),
          },
        ]
      : emphasis === "time"
        ? displayFormatter.formatToParts(date)
        : [];
  const display =
    (format === "relative" ? relativeTime(date, now, locale) : undefined) ??
    (format === "compact"
      ? displayParts.map(({ value }) => value).join("")
      : displayFormatter.format(date));
  const label = timeZone ? zone : `Local (${zone})`;
  const accessibleLabel = [
    tooltipDetail && `${tooltipDetail.label}: ${tooltipDetail.value}`,
    format === "relative" && display,
    `${label}: ${local}`,
    `UTC: ${utc}`,
  ]
    .filter(Boolean)
    .join("; ");
  if (!interactive)
    return (
      <time className="eve-lens-timestamp" dateTime={date.toISOString()}>
        {display}
      </time>
    );
  return (
    <Tooltip>
      <Tooltip.Trigger
        render={(props) => (
          <time
            {...props}
            className="eve-lens-timestamp"
            data-emphasis={emphasis}
            dateTime={date.toISOString()}
            tabIndex={0}
            aria-label={accessibleLabel}
          />
        )}
      >
        {emphasis === "time"
          ? displayParts.map(({ type, value }, index) => (
              <span
                key={index}
                className={
                  ["hour", "minute", "second", "dayPeriod"].includes(type)
                    ? "eve-lens-timestamp-clock"
                    : "eve-lens-timestamp-context"
                }
              >
                {value}
              </span>
            ))
          : display}
      </Tooltip.Trigger>
      <Tooltip.Content className="eve-lens-timestamp-tooltip">
        <dl className="eve-lens-timestamp-details">
          {tooltipDetail && (
            <div>
              <dt>{tooltipDetail.label}</dt>
              <dd>{tooltipDetail.value}</dd>
            </div>
          )}
          <div>
            <dt>{label}</dt>
            <dd>{local}</dd>
          </div>
          <div>
            <dt>UTC</dt>
            <dd>{utc}</dd>
          </div>
        </dl>
      </Tooltip.Content>
    </Tooltip>
  );
}
