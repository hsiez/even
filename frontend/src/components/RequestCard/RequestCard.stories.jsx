import React from "react";
import { RequestCard } from "./RequestCard";
import { ApprovalIcon, SignInIcon } from "../icons";
import { Button } from "../Button/Button";

export default { title: "Primitives/RequestCard", component: RequestCard };
export const Paused = {
  render: () => (
    <RequestCard
      title="Read deployment logs?"
      icon={ApprovalIcon}
      status="Response paused"
    >
      <p>The agent wants to read the deployment logs.</p>
    </RequestCard>
  ),
};
export const Closed = {
  render: () => (
    <RequestCard
      icon={SignInIcon}
      title="Connect your account"
      status="Sign-in failed"
      tone="error"
    />
  ),
};
export const Narrow = {
  render: () => (
    <div style={{ maxWidth: "var(--eve-lens-size-panel-minimum)" }}>
      <RequestCard
        icon={SignInIcon}
        title="Connect your deployment account"
        status="Sign-in timed out"
        tone="warning"
      >
        <p>Start a new sign-in request to continue.</p>
        <Button size="compact">Start again</Button>
      </RequestCard>
    </div>
  ),
};
