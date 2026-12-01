import React, { useState } from "react";
import { Conversation } from "./Conversation";
import { ViewExecutionAction } from "../ViewExecutionAction/ViewExecutionAction";
import { Button } from "../Button/Button";
import { Disclosure } from "../Disclosure/Disclosure";
import { Activity } from "../Activity/Activity";

export default { title: "Workbench/Conversation", component: Conversation };

export const Default = {
  render: function Example() {
    return (
      <Conversation
        messages={[
          { id: "1", role: "user", content: "Why did deployment fail?" },
          {
            id: "2",
            role: "agent",
            content: "The logs indicate a permissions error.",
          },
        ]}
      />
    );
  },
};

export const Empty = {
  render: function Example() {
    return <Conversation />;
  },
};

export const Chat = {
  args: {
    appearance: "chat",
    messages: [
      {
        id: "fixture-user",
        role: "user",
        content: "What happened in the last run?",
      },
      {
        id: "fixture-reply",
        role: "assistant",
        content:
          "The agent read the deployment logs and found a permissions error.",
      },
      {
        id: "fixture-follow-up",
        role: "user",
        content:
          "Can you explain what needs to change?\nI’d like to understand the next step.",
      },
    ],
  },
};

export const CustomMessageBody = {
  render: () => (
    <Conversation
      messages={[
        {
          id: "fixture-parts",
          role: "assistant",
          parts: [
            {
              id: "fixture-text",
              text: "Fixture body rendered from message parts.",
            },
          ],
        },
      ]}
      renderMessage={(message) => (
        <div>
          {message.parts.map((part) => (
            <p key={part.id}>{part.text}</p>
          ))}
        </div>
      )}
    />
  ),
};

export const UpdatedMessage = {
  render: function Example() {
    return (
      <Conversation
        messages={[
          { id: "1", role: "agent", content: "Checking" },
          { id: "1", role: "agent", content: "Checking deployment logs…" },
        ]}
      />
    );
  },
};

export const LateExecutionLinks = {
  render: function Example() {
    const [ready, setReady] = useState(false);
    return (
      <div
        style={{ width: "min(100%, var(--even-size-navigation-preferred))" }}
      >
        <Button onClick={() => setReady((previous) => !previous)}>
          {ready ? "Reset execution links" : "Resolve execution links"}
        </Button>
        <Conversation
          messages={Array.from({ length: 15 }, (_, index) => ({
            id: `fixture-${index}`,
            role: "agent",
            content: `Fixture message ${index + 1}`,
            executionAction:
              index === 14 ? (
                <ViewExecutionAction
                  pending={!ready}
                  traces={
                    ready
                      ? ["one", "two", "three"].map((traceId) => ({ traceId }))
                      : []
                  }
                  hrefForTrace={(id) => `#fixture-${id}`}
                />
              ) : undefined,
          }))}
        />
      </div>
    );
  },
};

function DisclosureReadingFixture({ initiallyOpen = false }) {
  const [incoming, setIncoming] = useState(0);
  return (
    <>
      <Button onClick={() => setIncoming((count) => count + 1)}>
        Add incoming fixture message
      </Button>
      <Conversation
        appearance="chat"
        messages={[
          ...Array.from({ length: 14 }, (_, index) => ({
            id: `history-${index}`,
            role: "assistant",
            content: `Earlier fixture message ${index + 1}`,
          })),
          { id: "details", role: "assistant", details: true },
          ...Array.from({ length: incoming }, (_, index) => ({
            id: `incoming-${index}`,
            role: "assistant",
            content: `Incoming fixture message ${index + 1}`,
          })),
        ]}
        renderMessage={(message) =>
          message.details ? (
            <Disclosure defaultOpen={initiallyOpen}>
              <Disclosure.Trigger>Read activity details</Disclosure.Trigger>
              <Disclosure.Panel>
                <Activity.Item>
                  <Activity.Trigger>
                    <Activity.Line>
                      <Activity.Title>Nested tool details</Activity.Title>
                    </Activity.Line>
                  </Activity.Trigger>
                  <Activity.Panel>
                    {Array.from({ length: 12 }, (_, index) => (
                      <p key={index}>
                        Nested output {index + 1}: the fixture inspected the
                        project configuration and recorded the result.
                      </p>
                    ))}
                  </Activity.Panel>
                </Activity.Item>
                {Array.from({ length: 12 }, (_, index) => (
                  <p key={index}>
                    Detail {index + 1}: this fixture demonstrates content
                    opening below its trigger while the conversation scrolls
                    independently.
                  </p>
                ))}
              </Disclosure.Panel>
            </Disclosure>
          ) : (
            <p>{message.content}</p>
          )
        }
      />
    </>
  );
}

export const DisclosureReading = {
  render: () => <DisclosureReadingFixture />,
};

export const ExpandedDisclosureReading = {
  render: () => <DisclosureReadingFixture initiallyOpen />,
};
