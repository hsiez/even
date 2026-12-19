import React, { useState } from "react";
import { test, expect, vi } from "vitest";
import { render, screen, act, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MessageComposer } from "./MessageComposer";
import { IconButton } from "../IconButton/IconButton";
import { Tooltip } from "../Tooltip/Tooltip";

function localFile(name, text = "Fixture file", type = "text/plain") {
  const file = new File([text], name, { type });
  const bytes = new TextEncoder().encode(text);
  const data = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(data).set(bytes);
  Object.defineProperty(file, "arrayBuffer", {
    value: vi.fn().mockResolvedValue(data),
  });
  return file;
}

test("rejects blank input, submits once, preserves drafts on failure and allows retry", async () => {
  const user = userEvent.setup();
  let reject;
  const send = vi.fn(
    () =>
      new Promise((_, fail) => {
        reject = fail;
      }),
  );
  render(<MessageComposer onSend={send} />);
  const input = screen.getByRole("textbox", { name: "Message" }),
    button = screen.getByRole("button", { name: "Send message" });
  expect(button).toBeDisabled();
  await user.type(input, "Inspect logs{Shift>}{Enter}{/Shift}please");
  await user.click(button);
  expect(send).toHaveBeenCalledWith("Inspect logs\nplease");
  expect(button).toBeDisabled();
  await user.click(button);
  expect(send).toHaveBeenCalledOnce();
  await act(async () => reject(new Error("Offline")));
  expect(input).toHaveValue("Inspect logs\nplease");
  expect(screen.getByRole("alert")).toHaveTextContent("Offline");
  send.mockResolvedValueOnce();
  await user.click(button);
  expect(input).toHaveValue("");
});

test("chat appearance sends with Enter, keeps Shift+Enter multiline, and ignores composing input", async () => {
  const user = userEvent.setup();
  const send = vi.fn().mockResolvedValue();
  render(<MessageComposer onSend={send} />);
  const input = screen.getByRole("textbox", { name: "Message" });
  expect(input).toHaveAttribute(
    "placeholder",
    "Ask a question or give your agent a task…",
  );
  await user.type(input, "Hello{Shift>}{Enter}{/Shift}agent");
  expect(input).toHaveValue("Hello\nagent");
  expect(send).not.toHaveBeenCalled();
  fireEvent.keyDown(input, { key: "Enter", isComposing: true });
  fireEvent.keyDown(input, { key: "Enter", keyCode: 229 });
  expect(send).not.toHaveBeenCalled();
  await user.keyboard("{Enter}");
  expect(send).toHaveBeenCalledExactlyOnceWith("Hello\nagent");
  expect(input).toHaveValue("");
  expect(
    screen.getByRole("button", { name: "Send message" }),
  ).toHaveTextContent("");
});

test("chat appearance retains its draft after a rejected keyboard submission", async () => {
  const user = userEvent.setup();
  render(
    <MessageComposer
      onSend={async () => {
        throw new Error("Offline");
      }}
    />,
  );
  const input = screen.getByRole("textbox", { name: "Message" });
  await user.type(input, "Keep this{Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent("Offline");
  expect(input).toHaveValue("Keep this");
});

test("the same chat button changes from send to interrupt and preserves the draft until the supplied turn ends", async () => {
  const user = userEvent.setup();
  const send = vi.fn().mockResolvedValue();
  const cancel = vi.fn();
  const view = (turnActive, cancelPending = false) => (
    <MessageComposer
      onSend={send}
      onCancel={cancel}
      turnActive={turnActive}
      cancelPending={cancelPending}
    />
  );
  const { rerender } = render(view(false));
  const action = screen.getByRole("button", { name: "Send message" });
  const input = screen.getByRole("textbox", { name: "Message" });
  await user.type(input, "Next message");
  rerender(view(true));
  expect(screen.getByRole("button", { name: "Stop" })).toBe(action);
  expect(action).toHaveAttribute("type", "button");
  fireEvent.submit(screen.getByRole("form", { name: "Message composer" }));
  await user.keyboard("{Enter}");
  expect(send).not.toHaveBeenCalled();
  expect(cancel).not.toHaveBeenCalled();
  await user.click(action);
  expect(cancel).toHaveBeenCalledOnce();
  expect(input).toHaveValue("Next message\n");
  rerender(view(true, true));
  expect(action).toBeDisabled();
  expect(action).toHaveAttribute("aria-busy", "true");
  rerender(view(false));
  expect(screen.getByRole("button", { name: "Send message" })).toBe(action);
  expect(action).toHaveAttribute("type", "submit");
  await user.click(action);
  expect(send).toHaveBeenCalledWith("Next message\n");
  expect(input).toHaveValue("");
});

test("interrupt is available with an empty draft and without a send handler", async () => {
  const user = userEvent.setup();
  const cancel = vi.fn();
  render(<MessageComposer turnActive onCancel={cancel} />);
  expect(screen.getByRole("textbox", { name: "Message" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Stop" })).toBeEnabled();
  await user.click(screen.getByRole("button", { name: "Stop" }));
  expect(cancel).toHaveBeenCalledOnce();
});

test("a synchronous stop-to-send swap cannot submit the draft through the same click", async () => {
  const user = userEvent.setup();
  const send = vi.fn().mockResolvedValue();
  function Example() {
    const [active, setActive] = useState(true);
    return (
      <MessageComposer
        turnActive={active}
        onCancel={() => setActive(false)}
        onSend={send}
      />
    );
  }
  render(<Example />);
  await user.type(
    screen.getByRole("textbox", { name: "Message" }),
    "Keep this draft",
  );
  await user.click(screen.getByRole("button", { name: "Stop" }));
  expect(screen.getByRole("button", { name: "Send message" })).toBeEnabled();
  expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue(
    "Keep this draft",
  );
  expect(send).not.toHaveBeenCalled();
});

test("supports a controls row without letting tool actions submit or clear the draft", async () => {
  const user = userEvent.setup();
  const attach = vi.fn();
  const dictate = vi.fn();
  const send = vi.fn().mockResolvedValue();
  render(
    <MessageComposer
      onSend={send}
      tools={
        <IconButton label="Attach files" onClick={attach}>
          +
        </IconButton>
      }
      actions={
        <IconButton label="Dictate" onClick={dictate}>
          Mic
        </IconButton>
      }
    />,
  );
  await user.type(
    screen.getByRole("textbox", { name: "Message" }),
    "Keep this draft",
  );
  const controls = screen.getByRole("group", { name: "Message controls" });
  expect(controls).toContainElement(
    screen.getByRole("button", { name: "Send message" }),
  );
  await user.tab();
  expect(screen.getByRole("button", { name: "Attach files" })).toHaveFocus();
  await user.keyboard("{Enter}");
  await user.tab();
  expect(screen.getByRole("button", { name: "Dictate" })).toHaveFocus();
  await user.keyboard(" ");
  expect(attach).toHaveBeenCalledOnce();
  expect(dictate).toHaveBeenCalledOnce();
  expect(send).not.toHaveBeenCalled();
  expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue(
    "Keep this draft",
  );
  await user.tab();
  await user.keyboard("{Enter}");
  expect(send).toHaveBeenCalledWith("Keep this draft");
});

test("prepares local files only on Send and submits native Eve message parts without URL uploads", async () => {
  const user = userEvent.setup();
  const send = vi.fn().mockResolvedValue();
  const file = localFile("report.txt", "Recorded deployment output");
  render(<MessageComposer allowAttachments onSend={send} />);
  await user.upload(screen.getByLabelText("Choose attachments"), file);
  expect(screen.getByRole("list", { name: "Attachments" })).toHaveTextContent(
    "report.txt",
  );
  expect(file.arrayBuffer).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
  await user.type(
    screen.getByRole("textbox", { name: "Message" }),
    "Inspect this report",
  );
  await user.click(screen.getByRole("button", { name: "Send message" }));
  const message = send.mock.calls[0][0];
  expect(message[0]).toEqual({ type: "text", text: "Inspect this report" });
  expect(message[1]).toEqual({
    type: "file",
    filename: "report.txt",
    mediaType: "text/plain",
    data: expect.any(ArrayBuffer),
  });
  expect(new TextDecoder().decode(message[1].data)).toBe(
    "Recorded deployment output",
  );
  expect(screen.queryByRole("list", { name: "Attachments" })).toBeNull();
  expect(screen.getByRole("textbox")).toHaveValue("");
});

test("scrolling dismisses the filename tooltip until the shelf settles and the pointer moves again", async () => {
  const user = userEvent.setup();
  render(
    <Tooltip.Provider delay={0}>
      <MessageComposer allowAttachments onSend={vi.fn()} />
    </Tooltip.Provider>,
  );
  await user.upload(screen.getByLabelText("Choose attachments"), [
    localFile("report.txt", "Report"),
    localFile("notes.txt", "Notes"),
  ]);
  const shelf = screen
    .getByRole("list", { name: "Attachments" })
    .closest(".eve-lens-composer-attachment-shelf");
  shelf.onscrollend = null;
  const report = screen.getByText("report.txt");
  const notes = screen.getByText("notes.txt");
  const popup = { selector: ".eve-lens-tooltip-popup[data-open]" };

  await user.hover(report);
  expect(await screen.findByText("report.txt", popup)).toBeInTheDocument();
  fireEvent.scroll(shelf);
  expect(screen.queryByText("report.txt", popup)).toBeNull();

  await user.unhover(report);
  await user.hover(notes);
  expect(screen.queryByText("notes.txt", popup)).toBeNull();

  fireEvent(shelf, new Event("scrollend"));
  await user.unhover(notes);
  await user.hover(notes);
  expect(screen.queryByText("notes.txt", popup)).toBeNull();

  await user.pointer({ target: notes, coords: { clientX: 32, clientY: 8 } });
  await user.unhover(notes);
  await user.hover(notes);
  expect(await screen.findByText("notes.txt", popup)).toBeInTheDocument();
});

test("supports removal, keyboard focus, reselecting the same file and file-only sends", async () => {
  const user = userEvent.setup();
  const send = vi.fn().mockResolvedValue();
  const file = localFile("record.bin", "Binary fixture", "");
  render(<MessageComposer allowAttachments onSend={send} />);
  const chooser = screen.getByLabelText("Choose attachments");
  await user.upload(chooser, file);
  await user.click(screen.getByRole("button", { name: "Remove record.bin" }));
  expect(screen.getByRole("button", { name: "Attach files" })).toHaveFocus();
  expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
  await user.upload(chooser, file);
  await user.click(screen.getByRole("button", { name: "Send message" }));
  expect(send).toHaveBeenCalledWith([
    {
      type: "file",
      filename: "record.bin",
      mediaType: "application/octet-stream",
      data: expect.any(ArrayBuffer),
    },
  ]);
});

test("Eve rejection preserves files and text for retry; a successful send preserves newly edited text", async () => {
  const user = userEvent.setup();
  let accept;
  const send = vi
    .fn()
    .mockRejectedValueOnce(
      new Error("report.txt exceeds this agent’s upload limit."),
    )
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          accept = resolve;
        }),
    );
  render(<MessageComposer allowAttachments onSend={send} />);
  await user.upload(
    screen.getByLabelText("Choose attachments"),
    localFile("report.txt"),
  );
  await user.type(screen.getByRole("textbox"), "Inspect this");
  await user.click(screen.getByRole("button", { name: "Send message" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "report.txt exceeds this agent’s upload limit.",
  );
  expect(
    screen.getByRole("button", { name: "Remove report.txt" }),
  ).toBeEnabled();
  expect(screen.getByRole("textbox")).toHaveValue("Inspect this");
  await user.click(screen.getByRole("button", { name: "Send message" }));
  expect(screen.getByRole("button", { name: "Attach files" })).toBeDisabled();
  await user.type(screen.getByRole("textbox"), " later");
  await act(async () => accept());
  expect(screen.getByRole("textbox")).toHaveValue("Inspect this later");
  expect(screen.queryByRole("list", { name: "Attachments" })).toBeNull();
});

test("an unreadable file stays selected and never reaches the send command", async () => {
  const user = userEvent.setup();
  const send = vi.fn();
  const file = localFile("unreadable.txt");
  file.arrayBuffer.mockRejectedValue(new Error("The file could not be read."));
  render(<MessageComposer allowAttachments onSend={send} />);
  await user.upload(screen.getByLabelText("Choose attachments"), file);
  await user.click(screen.getByRole("button", { name: "Send message" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The file could not be read.",
  );
  expect(
    screen.getByRole("button", { name: "Remove unreadable.txt" }),
  ).toBeEnabled();
  expect(send).not.toHaveBeenCalled();
});

test("preflights every file before reading any bytes and preserves the draft on policy rejection", async () => {
  const user = userEvent.setup();
  const file = localFile("large.txt");
  const send = vi.fn();
  let reject;
  const validate = vi.fn(
    () =>
      new Promise((_, fail) => {
        reject = fail;
      }),
  );
  render(
    <MessageComposer
      allowAttachments
      onSend={send}
      onValidateAttachments={validate}
    />,
  );
  await user.upload(screen.getByLabelText("Choose attachments"), file);
  await user.type(
    screen.getByRole("textbox", { name: "Message" }),
    "Keep this draft",
  );
  await user.click(screen.getByRole("button", { name: "Send message" }));
  expect(validate).toHaveBeenCalledWith(
    {
      files: [
        { filename: "large.txt", mediaType: "text/plain", size: file.size },
      ],
      textParts: 1,
    },
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  );
  expect(file.arrayBuffer).not.toHaveBeenCalled();
  await act(async () => reject(new Error("Eve rejected this file.")));
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Eve rejected this file.",
  );
  expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue(
    "Keep this draft",
  );
  expect(
    screen.getByRole("button", { name: "Remove large.txt" }),
  ).toBeEnabled();
  expect(file.arrayBuffer).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
});

test("reads files sequentially after preflight and sends Eve's native parts together", async () => {
  const user = userEvent.setup();
  const first = localFile("first.txt"),
    second = localFile("second.txt");
  let finish;
  first.arrayBuffer.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const send = vi.fn().mockResolvedValue();
  render(
    <MessageComposer
      allowAttachments
      onSend={send}
      onValidateAttachments={vi.fn().mockResolvedValue()}
    />,
  );
  await user.upload(screen.getByLabelText("Choose attachments"), [
    first,
    second,
  ]);
  await user.click(screen.getByRole("button", { name: "Send message" }));
  expect(first.arrayBuffer).toHaveBeenCalledOnce();
  expect(second.arrayBuffer).not.toHaveBeenCalled();
  await act(async () => finish(new ArrayBuffer(2)));
  expect(second.arrayBuffer).toHaveBeenCalledOnce();
  expect(send).toHaveBeenCalledWith([
    {
      type: "file",
      filename: "first.txt",
      mediaType: "text/plain",
      data: expect.any(ArrayBuffer),
    },
    {
      type: "file",
      filename: "second.txt",
      mediaType: "text/plain",
      data: expect.any(ArrayBuffer),
    },
  ]);
});

test("closing the composer cancels preflight and never sends an abandoned file", async () => {
  const user = userEvent.setup();
  const file = localFile("abandoned.txt");
  let finish, signal;
  const validate = vi.fn((_, options) => {
    signal = options.signal;
    return new Promise((resolve) => {
      finish = resolve;
    });
  });
  const send = vi.fn();
  const { unmount } = render(
    <MessageComposer
      allowAttachments
      onSend={send}
      onValidateAttachments={validate}
    />,
  );
  await user.upload(screen.getByLabelText("Choose attachments"), file);
  await user.click(screen.getByRole("button", { name: "Send message" }));
  unmount();
  expect(signal.aborted).toBe(true);
  await act(async () => finish());
  expect(file.arrayBuffer).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
});

test("scrolling pauses the attachment action hint without losing keyboard focus", async () => {
  const user = userEvent.setup();
  render(<MessageComposer allowAttachments onSend={vi.fn()} />);
  await user.upload(
    screen.getByLabelText("Choose attachments"),
    localFile("report.txt"),
  );
  const remove = screen.getByRole("button", { name: "Remove report.txt" });
  act(() => remove.focus());
  expect(await screen.findByText("Remove attachment")).toBeVisible();
  fireEvent.scroll(
    screen
      .getByRole("list", { name: "Attachments" })
      .closest(".eve-lens-composer-attachment-shelf"),
  );
  expect(remove).toHaveFocus();
  expect(screen.queryByText("Remove attachment")).toBeNull();
  await user.keyboard("{Enter}");
  expect(screen.getByRole("button", { name: "Attach files" })).toHaveFocus();
});

test.each([
  [413, "Upload too large. Choose a smaller file."],
  [415, "File type unsupported. Remove or replace the file."],
  [503, "Message not sent. Try again."],
])(
  "shows a short fix for upload failure %s and keeps the file",
  async (status, correction) => {
    const user = userEvent.setup();
    const failure = Object.assign(
      new Error("Internal upload diagnostics".repeat(10)),
      { status },
    );
    render(
      <MessageComposer
        allowAttachments
        onSend={vi.fn()}
        onValidateAttachments={vi.fn().mockRejectedValue(failure)}
      />,
    );
    await user.upload(
      screen.getByLabelText("Choose attachments"),
      localFile("report.txt"),
    );
    await user.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(correction);
    expect(
      screen.getByRole("button", { name: "Remove report.txt" }),
    ).toBeEnabled();
  },
);

test("a failed file delivery restores the original file rather than sending its summary as text", async () => {
  const user = userEvent.setup();
  const send = vi.fn().mockResolvedValue({ deliveryId: "unsent" });
  const view = (failedMessage) => (
    <MessageComposer
      allowAttachments
      onSend={send}
      failedMessage={failedMessage}
    />
  );
  const { rerender } = render(view());
  await user.upload(
    screen.getByLabelText("Choose attachments"),
    localFile("report.txt"),
  );
  await user.type(screen.getByRole("textbox"), "Inspect{Enter}");
  expect(screen.queryByRole("list", { name: "Attachments" })).toBeNull();
  rerender(
    view({
      id: "unsent",
      parts: [{ type: "text", text: "Inspect\n[file: report.txt]" }],
    }),
  );
  expect(screen.getByRole("textbox")).toHaveValue("Inspect");
  expect(
    screen.getByRole("button", { name: "Remove report.txt" }),
  ).toBeEnabled();
  await user.click(screen.getByRole("button", { name: "Send message" }));
  expect(send.mock.calls[1]).toEqual(send.mock.calls[0]);
});

test("delayed failed delivery with identical filename", async () => {
  const u = userEvent.setup(),
    send = vi
      .fn()
      .mockResolvedValueOnce({ deliveryId: "first" })
      .mockResolvedValueOnce({ deliveryId: "second" });
  const view = (failedMessage) => (
    <MessageComposer
      allowAttachments
      onSend={send}
      failedMessage={failedMessage}
    />
  );
  const { rerender } = render(view());
  for (const contents of ["FIRST", "SECOND"]) {
    await u.upload(
      screen.getByLabelText("Choose attachments"),
      localFile("report.txt", contents),
    );
    await u.click(screen.getByRole("button", { name: "Send message" }));
  }
  rerender(
    view({
      id: "first",
      metadata: { status: "failed", optimistic: true },
      parts: [{ type: "text", text: "[file: report.txt]" }],
    }),
  );
  await u.click(screen.getByRole("button", { name: "Send message" }));
  expect(new TextDecoder().decode(send.mock.calls[2][0][0].data)).toEqual(
    "FIRST",
  );
});

test("a delayed optimistic failure restores the original upload even with a different server delivery ID", async () => {
  const user = userEvent.setup();
  const send = vi.fn();
  const view = (deliveryIds, failedMessage) => (
    <MessageComposer
      allowAttachments
      onSend={send}
      deliveryIds={deliveryIds}
      failedMessage={failedMessage}
    />
  );
  const { rerender } = render(view([]));
  const ids = [];
  for (const contents of ["first", "second"]) {
    const submission = Promise.withResolvers();
    send.mockReturnValueOnce(submission.promise);
    await user.upload(
      screen.getByLabelText("Choose attachments"),
      localFile("report.txt", contents),
    );
    await user.click(screen.getByRole("button", { name: "Send message" }));
    ids.push("optimistic:" + contents + ":user");
    rerender(view([...ids]));
    await act(async () =>
      submission.resolve({ deliveryId: "server-" + contents }),
    );
  }
  rerender(
    view(ids, {
      id: ids[0],
      parts: [{ type: "text", text: "[file: report.txt]" }],
    }),
  );
  await user.click(screen.getByRole("button", { name: "Send message" }));
  expect(send.mock.calls[2]).toEqual(send.mock.calls[0]);
  expect(new TextDecoder().decode(send.mock.calls[2][0][0].data)).toEqual(
    "first",
  );
});

test("a missing upload ID asks for reattachment without sending a file summary", () => {
  render(
    <MessageComposer
      allowAttachments
      onSend={vi.fn()}
      failedMessage={{
        id: "missing",
        parts: [{ type: "text", text: "Inspect\n[file: report.txt]" }],
      }}
    />,
  );
  expect(screen.getByRole("textbox")).toHaveValue("Inspect");
  expect(screen.getByRole("alert")).toHaveTextContent("Reattach");
  expect(
    screen.queryByRole("button", { name: "Remove report.txt" }),
  ).toBeNull();
});

test("simultaneous optimistic IDs cannot claim an ambiguous upload", async () => {
  const user = userEvent.setup();
  const submission = Promise.withResolvers();
  const view = (deliveryIds, failedMessage) => (
    <MessageComposer
      allowAttachments
      onSend={() => submission.promise}
      deliveryIds={deliveryIds}
      failedMessage={failedMessage}
    />
  );
  const { rerender } = render(view([]));
  await user.upload(
    screen.getByLabelText("Choose attachments"),
    localFile("report.txt", "private"),
  );
  await user.click(screen.getByRole("button", { name: "Send message" }));
  const ids = ["other", "mine"];
  rerender(view(ids));
  await act(async () => submission.resolve({ deliveryId: "server" }));
  rerender(view(ids, { id: "other", content: "[file: report.txt]" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Reattach");
  expect(
    screen.queryByRole("button", { name: "Remove report.txt" }),
  ).toBeNull();
});
