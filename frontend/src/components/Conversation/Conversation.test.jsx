import React from "react";
import { test, expect } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { Conversation } from "./Conversation";
import userEvent from "@testing-library/user-event";
import { Disclosure } from "../Disclosure/Disclosure";
import { ViewExecutionAction } from "../ViewExecutionAction/ViewExecutionAction";

test("chat appearance keeps each author accessible without displaying raw role labels", () => {
  render(
    <Conversation
      appearance="chat"
      messages={[
        { id: "user", role: "user", content: "Hello" },
        { id: "agent", role: "assistant", content: "How can I help?" },
      ]}
    />,
  );
  expect(screen.getByRole("heading", { name: "You" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Agent" })).toBeInTheDocument();
  expect(
    screen.getByRole("article", { name: "user message" }),
  ).toHaveTextContent("Hello");
  expect(
    screen.getByRole("article", { name: "assistant message" }),
  ).toHaveTextContent("How can I help?");
});

test("custom message bodies retain the same article while native message parts change", () => {
  const renderMessage = (message) => (
    <div>
      {message.parts.map((part) => (
        <p key={part.id}>{part.text}</p>
      ))}
    </div>
  );
  const { rerender } = render(
    <Conversation
      messages={[
        {
          id: "native",
          role: "assistant",
          parts: [{ id: "text", text: "Checking" }],
        },
      ]}
      renderMessage={renderMessage}
    />,
  );
  const article = screen.getByRole("article");
  rerender(
    <Conversation
      messages={[
        {
          id: "native",
          role: "assistant",
          parts: [{ id: "text", text: "Checking logs" }],
        },
      ]}
      renderMessage={renderMessage}
    />,
  );
  expect(screen.getByRole("article")).toBe(article);
  expect(article).toHaveTextContent("Checking logs");
});

test("updates repeated message IDs without duplicate messages or executable markup", () => {
  const { rerender } = render(
    <Conversation
      messages={[{ id: "1", role: "agent", content: "Working" }]}
    />,
  );
  rerender(
    <Conversation
      messages={[
        { id: "1", role: "agent", content: "Working" },
        { id: "1", role: "agent", content: "<b>Done</b>" },
      ]}
    />,
  );
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(screen.getByText("<b>Done</b>")).toBeVisible();
});
test("preserves reading position without a follow button and resumes following after scrolling to the bottom", async () => {
  const { rerender } = render(
    <Conversation messages={[{ id: "1", role: "user", content: "Hello" }]} />,
  );
  const log = screen.getByRole("log");
  Object.defineProperties(log, {
    scrollHeight: { value: 1000, configurable: true },
    clientHeight: { value: 100, configurable: true },
  });
  log.scrollTop = 200;
  fireEvent.scroll(log);
  await act(async () =>
    rerender(
      <Conversation
        messages={[
          { id: "1", role: "user", content: "Hello" },
          { id: "2", role: "agent", content: "Reply" },
        ]}
      />,
    ),
  );
  expect(log.scrollTop).toBe(200);
  expect(
    screen.queryByRole("button", { name: "Follow latest activity" }),
  ).toBeNull();
  log.scrollTop = 900;
  fireEvent.scroll(log);
  Object.defineProperty(log, "scrollHeight", {
    value: 1100,
    configurable: true,
  });
  await act(async () =>
    rerender(
      <Conversation
        messages={[
          { id: "1", role: "user", content: "Hello" },
          { id: "2", role: "agent", content: "Reply updated" },
        ]}
      />,
    ),
  );
  expect(log.scrollTop).toBe(1100);
});

test.each([true, false])(
  "late execution actions respect following=%s without a parent message update",
  async (isFollowing) => {
    let finish;
    function DeferredExecution() {
      const [ready, setReady] = React.useState(false);
      finish = () => setReady(true);
      return (
        <ViewExecutionAction
          pending={!ready}
          traces={ready ? [{ traceId: "trace-1" }] : []}
          hrefForTrace={(id) => `#${id}`}
        />
      );
    }
    render(
      <Conversation
        messages={[
          {
            id: "1",
            role: "agent",
            content: "Done",
            executionAction: <DeferredExecution />,
          },
        ]}
      />,
    );
    const log = screen.getByRole("log");
    Object.defineProperties(log, {
      scrollHeight: { value: 1000, configurable: true },
      clientHeight: { value: 100, configurable: true },
    });
    log.scrollTop = isFollowing ? 900 : 200;
    fireEvent.scroll(log);
    Object.defineProperty(log, "scrollHeight", {
      value: 1100,
      configurable: true,
    });
    await act(async () => finish());
    expect(
      await screen.findByRole("link", { name: "View execution" }),
    ).toHaveAttribute("href", "#trace-1");
    if (isFollowing) {
      expect(log.scrollTop).toBe(1100);
      expect(
        screen.queryByRole("button", { name: "Follow latest activity" }),
      ).toBeNull();
    } else {
      expect(log.scrollTop).toBe(200);
      expect(
        screen.queryByRole("button", { name: "Follow latest activity" }),
      ).toBeNull();
    }
  },
);

test("opening a disclosure pauses automatic following for only that conversation and scrolling to the bottom resumes it", async () => {
  const user = userEvent.setup();
  const body = () => (
    <Disclosure>
      <Disclosure.Trigger>Read details</Disclosure.Trigger>
      <Disclosure.Panel>Recorded details</Disclosure.Panel>
    </Disclosure>
  );
  const view = (text) => (
    <>
      <Conversation
        label="First conversation"
        messages={[{ id: "first", role: "assistant", content: text }]}
        renderMessage={(message) => (
          <>
            {body()}
            <p>{message.content}</p>
          </>
        )}
      />
      <Conversation
        label="Second conversation"
        messages={[{ id: "second", role: "assistant", content: text }]}
      />
    </>
  );
  const { rerender } = render(view("Initial"));
  const [first, second] = screen.getAllByRole("log");
  for (const log of [first, second]) {
    Object.defineProperties(log, {
      scrollHeight: { value: 1000, configurable: true },
      clientHeight: { value: 100, configurable: true },
    });
    log.scrollTop = 900;
    fireEvent.scroll(log);
  }
  await user.click(screen.getByRole("button", { name: "Read details" }));
  expect(screen.getByText("Recorded details")).toBeVisible();
  Object.defineProperty(first, "scrollHeight", {
    value: 1400,
    configurable: true,
  });
  Object.defineProperty(second, "scrollHeight", {
    value: 1400,
    configurable: true,
  });
  await act(async () => rerender(view("Incoming content")));
  expect(first.scrollTop).toBe(900);
  expect(second.scrollTop).toBe(1400);
  first.scrollTop = 1300;
  fireEvent.scroll(first);
  Object.defineProperty(first, "scrollHeight", {
    value: 1600,
    configurable: true,
  });
  await act(async () => rerender(view("Another incoming message")));
  expect(first.scrollTop).toBe(1600);
});
