import React, { useState } from "react";
import { userEvent, within } from "storybook/test";
import { MessageComposer } from "./MessageComposer";
import { Button } from "../Button/Button";
import { IconButton } from "../IconButton/IconButton";
import { DictationIcon } from "../icons";

export default {
  title: "Workbench/MessageComposer",
  component: MessageComposer,
};

export const Default = {
  render: function Example() {
    const [, setValue] = useState("");
    return (
      <MessageComposer
        onSend={async (message) => {
          setValue(message);
        }}
      />
    );
  },
};

export const Failure = {
  render: function Example() {
    return (
      <MessageComposer
        onSend={async () => {
          throw new Error("Channel unavailable");
        }}
      />
    );
  },
};

export const Disabled = {
  render: function Example() {
    return <MessageComposer disabled />;
  },
};

export const Pending = {
  render: function Example() {
    return <MessageComposer pending />;
  },
};

export const Chat = {
  name: "Chat Solo",
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div
        style={{
          boxSizing: "border-box",
          minBlockSize: "100dvh",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "var(--even-space-inset-default)",
        }}
      >
        <Story />
      </div>
    ),
  ],
  args: { appearance: "chat", allowAttachments: true, onSend: async () => {} },
  play: ({ canvasElement }) =>
    userEvent.upload(
      within(canvasElement).getByLabelText("Choose attachments"),
      Array.from({ length: 32 }, (_, index) => {
        const number = String(index + 1).padStart(2, "0");
        return new File(
          ["Fixture attachment"],
          `${number}-release-review-notes.txt`,
          { type: "text/plain" },
        );
      }),
    ),
};

export const ChatRunning = {
  render: function Example() {
    const [active, setActive] = useState(true);
    return (
      <MessageComposer
        appearance="chat"
        allowAttachments
        turnActive={active}
        onSend={async () => setActive(true)}
        onCancel={() => setActive(false)}
      />
    );
  },
};

export const ChatStopping = {
  args: {
    appearance: "chat",
    turnActive: true,
    cancelPending: true,
    onSend: async () => {},
    onCancel: () => {},
  },
};

export const ControlsPreview = {
  parameters: {
    docs: {
      description: {
        story:
          "Local attachment selection works; Send uses a local fixture callback. Model selection and dictation remain preview-only controls.",
      },
    },
  },
  render: () => (
    <>
      <p>
        Attachment selection is functional. Model selection and dictation are
        preview-only. Send uses a local fixture.
      </p>
      <MessageComposer
        appearance="chat"
        allowAttachments
        onSend={async () => {}}
        tools={
          <>
            <Button
              variant="ghost"
              size="compact"
              disabled
              aria-label="Agent model (preview only)"
            >
              Agent model
            </Button>
          </>
        }
        actions={
          <IconButton label="Dictation (preview only)" variant="ghost" disabled>
            <DictationIcon />
          </IconButton>
        }
      />
    </>
  ),
};

export const Attachments = {
  render: function Example() {
    const [sent, setSent] = useState("");
    return (
      <>
        <p>
          Local fixture: file bytes are prepared but never sent to an agent.
        </p>
        <MessageComposer
          appearance="chat"
          allowAttachments
          onSend={async (message) =>
            setSent(
              typeof message === "string"
                ? message
                : message
                    .map((part) =>
                      part.type === "file" ? part.filename : part.text,
                    )
                    .join(", "),
            )
          }
        />
        {sent && <p role="status">Sent fixture: {sent}</p>}
      </>
    );
  },
};

export const AttachmentRejection = {
  args: {
    appearance: "chat",
    allowAttachments: true,
    onSend: async () => {
      throw new Error(
        "Fixture Eve upload policy rejected the attachment. Your draft is kept.",
      );
    },
  },
};

export const AttachmentPreflight = {
  render: function Example() {
    const [sent, setSent] = useState("");
    return (
      <>
        <p>
          Local fixture: accepts plain text files up to 1 KiB. Metadata is
          checked before file bytes are read.
        </p>
        <MessageComposer
          appearance="chat"
          allowAttachments
          onValidateAttachments={async ({ files }) => {
            if (
              files.some(
                (file) => file.size > 1024 || file.mediaType !== "text/plain",
              )
            )
              throw new Error(
                "Fixture policy: choose a plain text file up to 1 KiB.",
              );
          }}
          onSend={async (parts) =>
            setSent(
              typeof parts === "string"
                ? parts
                : `Sent ${parts.filter((part) => part.type === "file").length} files.`,
            )
          }
        />
        {sent && <p role="status">{sent}</p>}
      </>
    );
  },
};
