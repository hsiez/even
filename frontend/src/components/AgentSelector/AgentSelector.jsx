import React from "react";
import { Select } from "../Select/Select";
import { AgentSelectionIcon } from "../icons";
export function AgentSelector({
  agents,
  value,
  onValueChange,
  disabled = false,
  readOnly = false,
  appearance = "default",
}) {
  const selected = agents.find((agent) => agent.id === value);
  const known = !!selected;
  const path = appearance === "path";
  const compact = path || appearance === "compact";
  if (appearance === "compact" && known && agents.length === 1)
    return (
      <div className="even-agent-path" data-selected={known || undefined}>
        <span className="even-agent-path-name">
          {selected.name ?? selected.id}
        </span>
      </div>
    );
  if (path && readOnly)
    return (
      <div className="even-agent-path" data-readonly={readOnly || undefined}>
        {known ? (
          <>
            <span className="even-agent-path-prefix">
              {agents.length > 1
                ? "eve-workspace / agents /"
                : "eve-workspace /"}
            </span>
            <span
              className="even-agent-path-name"
              title={agents.length > 1 ? value : undefined}
            >
              {agents.length > 1 ? value : "agent"}
            </span>
          </>
        ) : (
          <span>Agent unavailable</span>
        )}
      </div>
    );
  const control = (
    <Select
      label="Agent"
      hideLabel={compact}
      className={compact ? "even-agent-path-trigger" : undefined}
      indicator={compact ? <AgentSelectionIcon /> : undefined}
      alignItemWithTrigger={!compact}
      value={known ? value : ""}
      onValueChange={onValueChange}
      disabled={disabled || !agents.length}
      options={[
        {
          value: "",
          label: agents.length ? "Select an agent" : "No agents available",
          disabled: true,
        },
        ...agents.map((agent) => ({
          value: agent.id,
          label:
            path && agents.length === 1
              ? "agent"
              : compact
                ? agent.id
                : (agent.name ?? agent.id),
        })),
      ]}
    />
  );
  return compact ? (
    <div className="even-agent-path" data-selected={known || undefined}>
      {path && (
        <span className="even-agent-path-prefix">
          {agents.length === 1 ? "eve-workspace /" : "eve-workspace / agents /"}
        </span>
      )}
      {control}
    </div>
  ) : (
    control
  );
}
