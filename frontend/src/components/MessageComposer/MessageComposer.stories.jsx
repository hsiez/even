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
          padding: "var(--eve-lens-space-inset-default)",
        }}
      >
        <Story />
      </div>
    ),
  ],
  args: { allowAttachments: true, onSend: async () => {} },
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
          <IconButton
            label="Dictation (preview only)"
            tooltip="Dictate"
            variant="ghost"
            disabled
          >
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
    allowAttachments: true,
    onSend: async () => {
      throw new Error("File rejected. Remove it or choose another.");
    },
  },
};

export const AttachmentPreflight = {
  render: function Example() {
    const [sent, setSent] = useState("");
    return (
      <>
        <p>Accepts .txt files up to 1 KiB.</p>
        <MessageComposer
          allowAttachments
          onValidateAttachments={async ({ files }) => {
            if (
              files.some(
                (file) => file.size > 1024 || file.mediaType !== "text/plain",
              )
            )
              throw new Error(
                "Unsupported file. Choose a .txt file up to 1 KiB.",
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
