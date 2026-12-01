import React from "react";
import { test, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  createSimulation,
  simulationReducer,
  simulationSnapshot,
} from "./simulation";
import { FlowSimulator } from "./Playground.stories";

const seek = (state, value) =>
  simulationReducer(state, { type: "seek", value });

test.each(["workflow", "parallel", "failure"])(
  "the %s scenario advances through its snapshots and reaches an immutable terminal state",
  (scenario) => {
    let state = createSimulation(scenario);
    for (let index = 0; index < 25; index++) {
      const snapshot = simulationSnapshot(state);
      if (snapshot.phase === "approval")
        state = simulationReducer(state, {
          type: "answer",
          answers: [
            {
              interactionId: `simulation-${state.run}-approval`,
              optionId: "approve",
            },
          ],
        });
      else if (!snapshot.canAdvance) break;
      else state = simulationReducer(state, { type: "next" });
    }
    const snapshot = simulationSnapshot(state);
    expect(snapshot.phase).toBe(scenario === "failure" ? "failed" : "complete");
    expect(snapshot.canCancel).toBe(false);
    expect(snapshot.turns[0].status).toBe("settled");
    expect(snapshot.activeTitles).toEqual([]);
    expect(simulationReducer(state, { type: "next" })).toBe(state);
  },
);

test("parallel work settles independently without replacing message or call identities", () => {
  const start = createSimulation("parallel");
  const both = simulationSnapshot(seek(start, "parallel"));
  const one = simulationSnapshot(seek(start, "partial"));
  expect(both.activeTitles).toEqual([
    "Read deployment logs",
    "Search deployment guidance",
  ]);
  expect(one.activeTitles).toEqual(["Search deployment guidance"]);
  expect(one.messages[1].id).toBe(both.messages[1].id);
  const read = (snapshot) =>
    snapshot.messages[1].parts.find((part) => part.name === "read_file");
  expect(read(one).callId).toBe(read(both).callId);
  expect(read(one).state).toBe("completed");
});

test("approval submission and native settlement are separate checkpoints, including rejection", () => {
  const approval = seek(createSimulation(), "approval");
  expect(simulationSnapshot(approval).status).toBe("idle");
  expect(simulationSnapshot(approval).canCancel).toBe(true);
  expect(simulationSnapshot(approval).activeTitles).toEqual([]);
  expect(simulationReducer(approval, { type: "next" })).toBe(approval);
  expect(
    simulationReducer(approval, {
      type: "answer",
      answers: [{ interactionId: "another-run", optionId: "approve" }],
    }),
  ).toBe(approval);
  const answer = simulationReducer(approval, {
    type: "answer",
    answers: [{ interactionId: "simulation-0-approval", optionId: "deny" }],
  });
  const submitted = simulationSnapshot(answer).messages[1].parts.find(
    (part) => part.interaction,
  );
  expect(submitted.interaction.status).toBe("open");
  expect(submitted.interaction.answer).toEqual({ optionId: "deny" });
  const declined = simulationSnapshot(
    simulationReducer(answer, { type: "next" }),
  );
  expect(declined.phase).toBe("declined");
  expect(declined.canCancel).toBe(false);
  expect(
    declined.messages[1].parts.find((part) => part.name === "retry_deployment")
      .state,
  ).toBe("rejected");
  expect(
    declined.messages[1].parts.find((part) => part.name === "retry_deployment")
      .output,
  ).toBeUndefined();
});

test("cancelling at any active workflow checkpoint ends every active row and closes pending requests", () => {
  const initial = createSimulation();
  for (const checkpoint of simulationSnapshot(initial).checkpoints.filter(
    ({ value }) => !["ready", "complete"].includes(value),
  )) {
    const cancelled = simulationSnapshot(
      simulationReducer(seek(initial, checkpoint.value), { type: "cancel" }),
    );
    expect(cancelled.turns[0].outcome).toBe("cancelled");
    expect(cancelled.activeTitles).toEqual([]);
    expect(cancelled.canCancel).toBe(false);
    for (const part of cancelled.messages[1].parts) {
      expect(part.state).not.toBe("streaming");
      if (part.interaction) expect(part.interaction.status).toBe("settled");
    }
  }
});

test("new prompts and resets start independent runs without retaining attachment buffers", () => {
  const initial = createSimulation();
  const sent = simulationReducer(initial, {
    type: "send",
    content: [
      { type: "text", text: "My prompt" },
      {
        type: "file",
        filename: "fixture.txt",
        mediaType: "text/plain",
        data: new ArrayBuffer(16),
      },
    ],
  });
  const user = simulationSnapshot(sent).messages[0];
  expect(user.parts[0].text).toBe("My prompt");
  expect(user.parts[1]).toEqual({
    type: "file",
    filename: "fixture.txt",
    mediaType: "text/plain",
  });
  const reset = simulationReducer(sent, { type: "reset" });
  expect(reset.run).not.toBe(sent.run);
  expect(simulationSnapshot(reset).messages).toEqual([]);
});

test("the simulator controls drive the real chat UI and cancellation without running an agent", async () => {
  const user = userEvent.setup();
  const Example = FlowSimulator.render;
  render(<Example />);
  const controls = screen.getByRole("region", {
    name: "Chat simulation controls",
  });
  expect(screen.getByText(/No agent runs or network calls/)).toBeVisible();
  await user.click(
    within(controls).getByRole("button", { name: "Start scenario" }),
  );
  expect(screen.getByRole("button", { name: "Reasoning" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  expect(
    screen
      .getByRole("button", { name: "Reasoning" })
      .querySelector('[aria-busy="true"]'),
  ).not.toBeNull();
  await user.click(
    within(controls).getByRole("button", { name: "Next checkpoint" }),
  );
  expect(
    screen.getByText(/I’ll inspect the deployment logs, compare/),
  ).toBeVisible();
  await user.click(
    within(controls).getByRole("button", { name: "Reduced motion" }),
  );
  expect(
    within(controls).getByRole("button", { name: "Reduced motion" }),
  ).toHaveAttribute("aria-pressed", "true");
  await user.click(screen.getByRole("button", { name: "Stop", exact: true }));
  expect(
    screen.getByRole("button", { name: "Worked for 24s Cancelled" }),
  ).toHaveAttribute("aria-expanded", "false");
  expect(
    screen.queryByRole("button", { name: "Stop", exact: true }),
  ).toBeNull();
  await user.click(within(controls).getByRole("button", { name: "Reset" }));
  expect(
    screen.queryByRole("article", { name: "assistant message" }),
  ).toBeNull();
});

test.each(["complete", "failed", "cancelled", "declined"])(
  "sending after %s preserves previous turns and resets only the new turn",
  (outcome) => {
    let state = createSimulation(outcome === "failed" ? "failure" : "workflow");
    state = seek(
      state,
      outcome === "failed"
        ? "failed"
        : outcome === "complete"
          ? "complete"
          : "approval",
    );
    if (outcome === "cancelled")
      state = simulationReducer(state, { type: "cancel" });
    if (outcome === "declined") {
      state = simulationReducer(state, {
        type: "answer",
        answers: [{ interactionId: "simulation-0-approval", optionId: "deny" }],
      });
      state = simulationReducer(state, { type: "next" });
    }
    const before = simulationSnapshot(state);
    const next = simulationReducer(state, {
      type: "send",
      content: "A second question",
    });
    const after = simulationSnapshot(next);
    expect(next.generation).toBe(state.generation);
    expect(after.messages).toHaveLength(4);
    expect(after.messages.slice(0, 2)).toEqual(before.messages);
    expect(after.turns[0]).toEqual(before.turns[0]);
    expect(after.turns[1].status).toBe("running");
    expect(new Set(after.messages.map((message) => message.id)).size).toBe(4);
    expect(
      simulationSnapshot(simulationReducer(next, { type: "previous" }))
        .messages,
    ).toEqual(before.messages);
    const reset = simulationReducer(next, { type: "reset" });
    expect(reset.generation).not.toBe(next.generation);
    expect(simulationSnapshot(reset).messages).toEqual([]);
    expect(simulationSnapshot(reset).turns).toEqual([]);
  },
);

test("a second turn keeps earlier disclosure choices and reset clears the whole conversation", async () => {
  const user = userEvent.setup();
  const Example = FlowSimulator.render;
  render(<Example />);
  await user.click(
    screen.getByRole("combobox", { name: "Checkpoint", exact: true }),
  );
  await user.click(
    await screen.findByRole("option", { name: "Turn completes", exact: true }),
  );
  const history = screen.getByRole("button", {
    name: "Worked for 24s",
    exact: true,
  });
  await user.click(history);
  expect(history).toHaveAttribute("aria-expanded", "true");
  await user.type(
    screen.getByRole("textbox", { name: "Message", exact: true }),
    "A second question{Enter}",
  );
  expect(screen.getAllByRole("article")).toHaveLength(4);
  expect(
    screen.getByRole("button", { name: "Worked for 24s", exact: true }),
  ).toBe(history);
  expect(history).toHaveAttribute("aria-expanded", "true");
  expect(
    screen.getByRole("button", { name: "Working…", exact: true }),
  ).toHaveAttribute("aria-expanded", "true");
  await user.click(screen.getByRole("button", { name: "Reset", exact: true }));
  expect(screen.queryByRole("article")).toBeNull();
});
