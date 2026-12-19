import React from "react";
import { Select } from "../Select/Select";
import { Tooltip } from "../Tooltip/Tooltip";
import { AgentSelectionIcon } from "../icons";

function AgentPathPrefix({ multiple }) {
  return (
    <span className="eve-lens-agent-path-prefix">
      eve-workspace /
      {multiple && <span className="eve-lens-agent-path-directory"> agents /</span>}
    </span>
  );
}

export function AgentSelector({
  agents,
  value,
  onValueChange,
  disabled = false,
  readOnly = false,
  appearance = "path",
}) {
  const selected = agents.find((agent) => agent.id === value);
  const known = !!selected;
  const path = appearance === "path";
  if (appearance === "compact" && known && agents.length === 1)
    return (
      <div className="eve-lens-agent-path" data-selected={known || undefined}>
        <span className="eve-lens-agent-path-name">
          {selected.name ?? selected.id}
        </span>
      </div>
    );
  if (path && readOnly)
    return (
      <div className="eve-lens-agent-path" data-readonly={readOnly || undefined}>
        {known ? (
          <>
            <AgentPathPrefix multiple={agents.length > 1} />
            {agents.length > 1 ? (
              <Tooltip>
                <Tooltip.Trigger
                  render={<span className="eve-lens-agent-path-name" />}
                >
                  {value}
                </Tooltip.Trigger>
                <Tooltip.Content>{value}</Tooltip.Content>
              </Tooltip>
            ) : (
              <span className="eve-lens-agent-path-name">agent</span>
            )}
          </>
        ) : (
          <span>Agent unavailable</span>
        )}
      </div>
    );
  const control = (
    <Select
      label="Agent"
      hideLabel
      className="eve-lens-agent-path-trigger"
      indicator={<AgentSelectionIcon />}
      alignItemWithTrigger={false}
      value={known ? value : null}
      placeholder={agents.length ? "Select an agent" : "No agents available"}
      groupLabel="Select an agent"
      onValueChange={onValueChange}
      disabled={disabled || !agents.length}
      options={agents.map((agent) => ({
        value: agent.id,
        label: path && agents.length === 1 ? "agent" : agent.id,
      }))}
    />
  );
  return (
    <div className="eve-lens-agent-path" data-selected={known || undefined}>
      {path && <AgentPathPrefix multiple={agents.length !== 1} />}
      {control}
    </div>
  );
}
