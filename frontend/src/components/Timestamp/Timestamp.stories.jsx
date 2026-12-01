import React from "react";
import { Timestamp } from "./Timestamp";
import { trace } from "../../test/fixtures";

export default { title: "Primitives/Timestamp", component: Timestamp };

export const Default = {
  render: function Example() {
    return <Timestamp value={trace.startedAt} />;
  },
};

export const Missing = {
  render: function Example() {
    return <Timestamp />;
  },
};

export const TimeEmphasis = {
  render: () => (
    <Timestamp
      value={trace.startedAt}
      timeZone="America/Los_Angeles"
      locale="en-US"
      emphasis="time"
    />
  ),
};

export const Compact = {
  render: () => (
    <Timestamp
      value={trace.startedAt}
      timeZone="America/Los_Angeles"
      locale="en-US"
      emphasis="time"
      format="compact"
    />
  ),
};

export const ExplicitTimeZone = {
  render: () => (
    <Timestamp
      value={trace.startedAt}
      timeZone="America/Los_Angeles"
      locale="en-US"
    />
  ),
};

export const Invalid = {
  render: () => <Timestamp value="invalid" />,
};

export const Relative = {
  args: {
    value: "2026-11-30T18:00:00Z",
    now: "2026-11-30T18:08:00Z",
    format: "relative",
    locale: "en-US",
  },
};

export const EmbeddedRelative = {
  args: { ...Relative.args, interactive: false },
};
