import React from "react";
import { TraceStatus } from "./TraceStatus";
import { Notice } from "../Notice/Notice";

export default { title: "Primitives/TraceStatus", component: TraceStatus };

export const Unknown = {
  render: function Example() {
    return <TraceStatus />;
  },
};
export const RecordedErrors = {
  render: () => (
    <div
      style={{
        display: "grid",
        gap: "var(--even-space-gap-related)",
        justifyItems: "start",
      }}
    >
      <TraceStatus mode="errors" errorCount={0} />
      <TraceStatus mode="errors" errorCount={2} />
      <TraceStatus mode="errors" />
    </div>
  ),
};

export const Error = {
  render: function Example() {
    return <TraceStatus errorCount={1} />;
  },
};

export const Complete = {
  render: function Example() {
    return <TraceStatus complete errorCount={0} />;
  },
};

export const Constrained = {
  parameters: {
    docs: {
      description: {
        story:
          "Status labels own their ellipsis inside the tinted fill when their parent is narrow. Full status text remains in the document.",
      },
    },
  },
  render: () => (
    <div
      style={{
        maxWidth: "calc(var(--even-size-panel-preferred) / 2)",
        fontFamily: "var(--even-font-data)",
        display: "grid",
        justifyItems: "start",
        gap: "var(--even-space-gap-related)",
      }}
    >
      <TraceStatus errorCount={1} />
      <TraceStatus complete />
      <TraceStatus />
    </div>
  ),
};

export const SurfaceHierarchy = {
  parameters: {
    docs: {
      description: {
        story:
          "Compact status labels use a stronger tint than larger notices. Both keep their semantic text colors. Switch themes to compare the hierarchy.",
      },
    },
  },
  render: () => (
    <div style={{ display: "grid", gap: "var(--even-space-gap-group)" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "var(--even-space-gap-related)",
        }}
      >
        <TraceStatus errorCount={1} />
        <TraceStatus complete />
        <TraceStatus />
      </div>
      <Notice>Only recorded operations are shown.</Notice>
      <Notice urgent>Could not read the trace store.</Notice>
    </div>
  ),
};
