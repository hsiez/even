import React, { useState } from "react";
import { InteractionRequest } from "./InteractionRequest";
import { Button } from "../Button/Button";
import { fixtureInteraction } from "../Playground/fixtures";

export default {
  title: "Workbench/InteractionRequest",
  component: InteractionRequest,
  parameters: {
    docs: {
      description: {
        component:
          "Native Eve requests and answers. Fixture controls simulate accepted responses and later server settlement independently; no agent or authentication flow is executed.",
      },
    },
  },
};

export const Approval = {
  render: function Example() {
    const [interaction, setInteraction] = useState(fixtureInteraction);
    return (
      <>
        <InteractionRequest
          interaction={interaction}
          onRespond={async ([answer]) =>
            setInteraction((current) => ({ ...current, answer }))
          }
        />
        {interaction.answer && interaction.status === "open" && (
          <Button
            onClick={() =>
              setInteraction((current) => ({
                ...current,
                status: "settled",
                outcome:
                  current.answer.optionId === "approve"
                    ? "accepted"
                    : "declined",
              }))
            }
          >
            Receive fixture settlement
          </Button>
        )}
      </>
    );
  },
};
export const Question = {
  render: function Example() {
    const [answer, setAnswer] = useState();
    return (
      <InteractionRequest
        interaction={{
          ...fixtureInteraction,
          answer,
          request: {
            kind: "question",
            title: "Choose a deployment region",
            prompt: "Which region should the agent inspect?",
            options: [
              { id: "west", label: "West" },
              { id: "east", label: "East" },
            ],
            allowFreeform: true,
          },
        }}
        onRespond={async ([value]) => setAnswer(value)}
      />
    );
  },
};
export const SignIn = {
  args: {
    interaction: {
      ...fixtureInteraction,
      request: {
        kind: "sign-in",
        title: "Connect the deployment account",
        prompt: "Project access requires a connected account.",
        signIn: {
          name: "Deployment",
          url: "https://example.com/sign-in",
          userCode: "FIXTURE",
          instructions: "This is a nonfunctional fixture link.",
        },
      },
    },
  },
};
export const Submitted = {
  args: {
    interaction: { ...fixtureInteraction, answer: { optionId: "approve" } },
  },
};
export const Settled = {
  args: {
    interaction: {
      ...fixtureInteraction,
      status: "settled",
      outcome: "declined",
      answer: { optionId: "deny" },
    },
  },
};
export const Reconnecting = { args: { interaction: fixtureInteraction } };
export const Error = {
  args: {
    interaction: fixtureInteraction,
    onRespond: async () => {
      throw new Error("The fixture connection was interrupted. Try again.");
    },
  },
};
export const Budget = {
  args: {
    interaction: {
      ...fixtureInteraction,
      request: {
        kind: "budget",
        title: "Continue the run?",
        prompt: "The run reached its configured budget.",
        options: [
          { id: "continue", label: "Continue" },
          { id: "stop", label: "Stop" },
        ],
      },
    },
    onRespond: async () => {},
  },
};
