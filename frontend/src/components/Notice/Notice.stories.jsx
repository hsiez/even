import React from "react";
import { Notice } from "./Notice";

export default { title: "Primitives/Notice", component: Notice };

export const Default = {
  render: function Example() {
    return <Notice>Only recorded operations are shown.</Notice>;
  },
};

export const Urgent = {
  render: function Example() {
    return (
      <Notice urgent variant="issue">
        Could not read the trace store.
      </Notice>
    );
  },
};

export const Warning = {
  args: {
    variant: "warning",
    children: "Refresh failed. Showing previously loaded traces.",
  },
};

export const Blocked = {
  args: {
    variant: "blocked",
    severity: "neutral",
    urgent: true,
    children: "Trace no longer available",
  },
};

export const Inline = {
  args: {
    variant: "inline",
    children: "Invalid duration. Try duration:>3s",
  },
};

export const SeverityScale = {
  render: () => (
    <div style={{ display: "grid", gap: "var(--eve-lens-space-gap-related)" }}>
      <Notice>Only recorded operations are shown.</Notice>
      <Notice variant="warning">Refresh failed. Showing saved traces.</Notice>
      <Notice variant="issue">Could not load trace. Try again.</Notice>
    </div>
  ),
};

export const Banner = {
  render: () => (
    <Notice.Banner variant="warning">
      Some traces have no captured content.
    </Notice.Banner>
  ),
};
