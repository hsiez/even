import React, { useState } from "react";
import { Activity } from "./Activity";
import { PayloadViewer } from "../PayloadViewer/PayloadViewer";
import { ToolIcon, SkillIcon, AgentIcon } from "../icons";

export default {
  title: "Primitives/Activity",
  component: Activity,
  parameters: {
    docs: {
      description: {
        component:
          "Compact activity composition adapted from shadcn/ui Trace. Base UI Collapsible owns disclosure behavior; Eve Lens decisions supply presentation. Synthetic data only.",
      },
    },
  },
};

export const Default = {
  render: () => (
    <Activity>
      <Activity.Item>
        <Activity.Trigger>
          <Activity.Line>
            <Activity.Icon>
              <ToolIcon />
            </Activity.Icon>
            <Activity.Title>Read deployment logs</Activity.Title>
            <Activity.Description>Completed</Activity.Description>
          </Activity.Line>
        </Activity.Trigger>
        <Activity.Panel>
          <PayloadViewer
            label="Fixture output"
            value={{ message: "The deployment account needs project access." }}
          />
        </Activity.Panel>
      </Activity.Item>
      <Activity.Line status="running">
        <Activity.Icon>
          <AgentIcon />
        </Activity.Icon>
        <Activity.Title>Check project permissions</Activity.Title>
      </Activity.Line>
    </Activity>
  ),
};

export const States = {
  render: () => (
    <Activity>
      {[
        ["pending", "Read deployment logs", "Needs approval"],
        ["running", "Check project permissions", undefined],
        ["error", "Read account settings", "Failed"],
        [undefined, "Load deployment skill", "Completed"],
        [undefined, "Check old deployment", "Cancelled"],
        [undefined, "Write project settings", "Rejected"],
      ].map(([status, title, description]) => (
        <Activity.Line key={title} status={status}>
          <Activity.Icon>
            <ToolIcon />
          </Activity.Icon>
          <Activity.Title>{title}</Activity.Title>
          {description && (
            <Activity.Description>{description}</Activity.Description>
          )}
        </Activity.Line>
      ))}
    </Activity>
  ),
};

export const Controlled = {
  render: function Example() {
    const [open, setOpen] = useState(false);
    return (
      <Activity>
        <Activity.Item open={open} onOpenChange={setOpen}>
          <Activity.Trigger>
            <Activity.Line>
              <Activity.Icon>
                <SkillIcon />
              </Activity.Icon>
              <Activity.Title>Load deployment skill</Activity.Title>
            </Activity.Line>
          </Activity.Trigger>
          <Activity.Panel>Fixture skill instructions.</Activity.Panel>
        </Activity.Item>
      </Activity>
    );
  },
};

export const LongTitle = {
  render: () => (
    <Activity.Item>
      <Activity.Trigger>
        <Activity.Line>
          <Activity.Icon>
            <ToolIcon />
          </Activity.Icon>
          <Activity.Title>
            {"Inspect a deeply nested project identifier ".repeat(8)}
          </Activity.Title>
          <Activity.Description>Waiting</Activity.Description>
        </Activity.Line>
      </Activity.Trigger>
      <Activity.Panel>
        The title remains available at narrow widths.
      </Activity.Panel>
    </Activity.Item>
  ),
};

export const Disabled = {
  render: () => (
    <Activity.Item disabled>
      <Activity.Trigger>
        <Activity.Line>
          <Activity.Title>Unavailable fixture details</Activity.Title>
        </Activity.Line>
      </Activity.Trigger>
      <Activity.Panel>Hidden details</Activity.Panel>
    </Activity.Item>
  ),
};
