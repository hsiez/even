import React from "react";
import { Tooltip } from "../Tooltip/Tooltip";

export function Timestamp({ value, timeZone, locale }) {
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
  const display = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone,
  }).format(date);
  const label = timeZone ? zone : `Local (${zone})`;
  return (
    <Tooltip>
      <Tooltip.Trigger
        render={(props) => (
          <time
            {...props}
            className="even-timestamp"
            dateTime={date.toISOString()}
            tabIndex={0}
            aria-label={`${label}: ${local}; UTC: ${utc}`}
          />
        )}
      >
        {display}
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
