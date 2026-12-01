import React from "react";
import { Tooltip } from "../Tooltip/Tooltip";
import { relativeTime } from "./relativeTime";

export function Timestamp({
  value,
  timeZone,
  locale,
  emphasis = "uniform",
  format = "full",
  now = Date.now(),
  interactive = true,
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
  const displayFormatter = new Intl.DateTimeFormat(locale, {
    ...(format === "compact"
      ? { month: "short", day: "numeric" }
      : { dateStyle: "medium", timeStyle: "medium" }),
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
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
              hourCycle: "h23",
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
  if (!interactive)
    return (
      <time className="even-timestamp" dateTime={date.toISOString()}>
        {display}
      </time>
    );
  return (
    <Tooltip>
      <Tooltip.Trigger
        render={(props) => (
          <time
            {...props}
            className="even-timestamp"
            data-emphasis={emphasis}
            dateTime={date.toISOString()}
            tabIndex={0}
            aria-label={`${format === "relative" ? `${display}; ` : ""}${label}: ${local}; UTC: ${utc}`}
          />
        )}
      >
        {emphasis === "time"
          ? displayParts.map(({ type, value }, index) => (
              <span
                key={index}
                className={
                  ["hour", "minute", "second", "dayPeriod"].includes(type)
                    ? "even-timestamp-clock"
                    : "even-timestamp-context"
                }
              >
                {value}
              </span>
            ))
          : display}
      </Tooltip.Trigger>
      <Tooltip.Content>
        <dl className="even-timestamp-details">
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
