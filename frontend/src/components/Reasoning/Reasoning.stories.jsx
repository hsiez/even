import React, { useState } from "react";
import { Reasoning } from "./Reasoning";
import { Button } from "../Button/Button";

export default {
  title: "Workbench/Reasoning",
  component: Reasoning,
  parameters: {
    docs: {
      description: {
        component:
          "Native Eve reasoning parts. Streaming controls the initial open state; a reader’s explicit choice wins. The fixture controls simulate snapshots without timers or agent calls.",
      },
    },
  },
};
export const Default = {
  args: {
    part: {
      type: "reasoning",
      state: "done",
      text: "I’ll inspect the **deployment logs**, then check the account’s permissions.",
    },
  },
};
export const Streaming = {
  args: {
    part: {
      type: "reasoning",
      state: "streaming",
      text: "I’ll inspect the **deployment logs** first.\n\n- Find the failed request\n- Check the account",
    },
  },
};
export const Empty = {
  args: { part: { type: "reasoning", state: "done", text: "" } },
};
export const StreamLifecycle = {
  render: function Example() {
    const [done, setDone] = useState(false);
    return (
      <>
        <Button onClick={() => setDone((value) => !value)}>
          {done ? "Show streaming snapshot" : "Show completed snapshot"}
        </Button>
        <Reasoning
          part={{
            type: "reasoning",
            state: done ? "done" : "streaming",
            text: done
              ? "The deployment account is missing project access."
              : "Checking the deployment account’s **project access**…",
          }}
        />
      </>
    );
  },
};
