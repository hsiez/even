import React from "react";
import { test, expect, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { InteractionRequest } from "./InteractionRequest";
import { fixtureInteraction } from "../Playground/fixtures";

test("submits native IDs, prevents duplicate pending commands, and waits for Eve settlement", async () => {
  const user = userEvent.setup();
  let accept;
  const respond = vi.fn(
    () =>
      new Promise((resolve) => {
        accept = resolve;
      }),
  );
  const { rerender } = render(
    <InteractionRequest interaction={fixtureInteraction} onRespond={respond} />,
  );
  await user.dblClick(screen.getByRole("button", { name: "Allow" }));
  expect(respond).toHaveBeenCalledTimes(1);
  expect(respond).toHaveBeenCalledWith([
    { interactionId: "fixture-approval", optionId: "approve" },
  ]);
  expect(screen.getByRole("button", { name: "Decline" })).toBeDisabled();
  await act(async () => accept());
  expect(screen.queryByText("Request closed")).toBeNull();
  rerender(
    <InteractionRequest
      interaction={{ ...fixtureInteraction, answer: { optionId: "approve" } }}
      onRespond={respond}
    />,
  );
  expect(screen.queryByRole("button", { name: "Allow" })).toBeNull();
  expect(
    screen.getByText("Response submitted; waiting for the agent."),
  ).toBeVisible();
  rerender(
    <InteractionRequest
      interaction={{
        ...fixtureInteraction,
        status: "settled",
        outcome: "accepted",
        answer: { optionId: "approve" },
      }}
      onRespond={respond}
    />,
  );
  expect(screen.getByText("Request closed")).toBeVisible();
  expect(screen.getByText("accepted")).toBeVisible();
});

test("retains an answer on transport failure and lets the person retry without affecting another request", async () => {
  const user = userEvent.setup();
  const respond = vi
    .fn()
    .mockRejectedValueOnce(new Error("Connection interrupted"))
    .mockResolvedValue({});
  render(
    <>
      <InteractionRequest
        interaction={{
          ...fixtureInteraction,
          request: {
            kind: "question",
            prompt: "Which region?",
            display: "text",
          },
        }}
        onRespond={respond}
      />
      <InteractionRequest
        interaction={{ ...fixtureInteraction, interactionId: "second" }}
        onRespond={respond}
      />
    </>,
  );
  await user.type(
    screen.getByRole("textbox", { name: "Your response" }),
    "West",
  );
  await user.click(screen.getByRole("button", { name: "Submit response" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Connection interrupted",
  );
  expect(screen.getByRole("textbox")).toHaveValue("West");
  expect(screen.getByRole("button", { name: "Allow" })).toBeEnabled();
  await user.click(screen.getByRole("button", { name: "Submit response" }));
  expect(respond).toHaveBeenLastCalledWith([
    { interactionId: "fixture-approval", text: "West" },
  ]);
  expect(screen.queryByRole("alert")).toBeNull();
});

test("uses safe sign-in links and Eve’s sign-in outcome labels without submitting answers", () => {
  const respond = vi.fn();
  const interaction = {
    ...fixtureInteraction,
    request: {
      kind: "sign-in",
      prompt: "Connect account",
      signIn: {
        name: "Deployment",
        url: "https://example.com/connect",
        userCode: "CODE",
      },
    },
  };
  const { rerender } = render(
    <InteractionRequest interaction={interaction} onRespond={respond} />,
  );
  expect(
    screen.getByRole("link", { name: "Connect Deployment" }),
  ).toHaveAttribute("rel", "noreferrer");
  expect(screen.queryByRole("button")).toBeNull();
  rerender(
    <InteractionRequest
      interaction={{
        ...interaction,
        request: {
          ...interaction.request,
          signIn: { ...interaction.request.signIn, url: "javascript:alert(1)" },
        },
      }}
      onRespond={respond}
    />,
  );
  expect(screen.queryByRole("link")).toBeNull();
  rerender(
    <InteractionRequest
      interaction={{ ...interaction, status: "settled", outcome: "expired" }}
      onRespond={respond}
    />,
  );
  expect(screen.getByText("timed out")).toBeVisible();
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.queryByText("CODE")).toBeNull();
  expect(respond).not.toHaveBeenCalled();
});

test("unknown request kinds keep their supplied options and disconnected requests offer no commands", async () => {
  const user = userEvent.setup();
  const respond = vi.fn().mockResolvedValue({});
  const interaction = {
    ...fixtureInteraction,
    request: {
      kind: "future-request",
      prompt: "A future request",
      options: [{ id: "custom", label: "Choose custom" }],
    },
  };
  const { rerender } = render(
    <InteractionRequest interaction={interaction} onRespond={respond} />,
  );
  await user.click(screen.getByRole("button", { name: "Choose custom" }));
  expect(respond).toHaveBeenCalledWith([
    { interactionId: "fixture-approval", optionId: "custom" },
  ]);
  rerender(<InteractionRequest interaction={interaction} />);
  expect(screen.queryByRole("button")).toBeNull();
  expect(
    screen.getByRole("region", { name: "A future request" }),
  ).toBeVisible();
});
