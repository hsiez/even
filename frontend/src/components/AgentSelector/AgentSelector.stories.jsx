import React, { useState } from "react";
import { AgentSelector } from "./AgentSelector";
import { agents } from "../../test/fixtures";

export default { title: "Workbench/AgentSelector", component: AgentSelector };

export const Default = {
  render: function Example() {
    const [value, setValue] = useState("");
    return (
      <AgentSelector
        agents={agents}
        value={value || "support"}
        onValueChange={setValue}
      />
    );
  },
};

export const Empty = {
  render: function Example() {
    return <AgentSelector agents={[]} />;
  },
};

export const UnknownSelection = {
  render: function Example() {
    return <AgentSelector agents={agents} value="removed" />;
  },
};

export const WorkspacePath = {
  render: function Example() {
    const [value, setValue] = useState("support");
    return (
      <AgentSelector
        appearance="path"
        agents={agents}
        value={value}
        onValueChange={setValue}
      />
    );
  },
};

export const WorkspacePathLocked = {
  render: () => (
    <AgentSelector appearance="path" agents={agents} value="support" disabled />
  ),
};

export const WorkspacePathEmpty = {
  render: () => <AgentSelector appearance="path" agents={[]} />,
};

export const WorkspacePathUnknown = {
  render: () => (
    <AgentSelector appearance="path" agents={agents} value="removed" />
  ),
};

export const WorkspacePathLongName = {
  render: function Example() {
    const inventory = [
      {
        id: "customer-support-and-deployment-investigation",
      },
      { id: "root" },
    ];
    const [value, setValue] = useState(inventory[0].id);
    return (
      <AgentSelector
        appearance="path"
        agents={inventory}
        value={value}
        onValueChange={setValue}
      />
    );
  },
};

export const RootAgentPath = {
  render: () => (
    <AgentSelector
      appearance="path"
      agents={[{ id: "root", name: "Root agent" }]}
      value="root"
    />
  ),
};

export const SingleAgent = {
  render: () => (
    <AgentSelector appearance="path" agents={[{ id: "root" }]} value="root" />
  ),
};

export const Compact = {
  render: function Example() {
    const [value, setValue] = useState("support");
    return (
      <AgentSelector
        appearance="compact"
        agents={agents}
        value={value}
        onValueChange={setValue}
      />
    );
  },
};

export const ConversationPath = {
  render: () => (
    <AgentSelector appearance="path" agents={agents} value="support" readOnly />
  ),
};

export const DefaultAgent = {
  render: () => (
    <AgentSelector
      appearance="compact"
      agents={[{ id: "root", name: "Root agent" }]}
      value="root"
    />
  ),
};
