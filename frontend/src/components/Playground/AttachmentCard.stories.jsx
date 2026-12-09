import React, { useId, useRef, useState } from "react";
import { AttachmentCard, AttachmentInspector } from "./MessagePreview";
import { fixtureAttachments } from "./fixtures";

function CardPreview({ part, filename }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const opener = useRef(null);
  const attachment = { ...part, filename };

  return (
    <div className="even-playground">
      <div className="even-playground-layout">
        <div className="even-playground-chat" style={{ alignItems: "center" }}>
          <AttachmentCard
            part={attachment}
            open={open}
            panelId={panelId}
            onOpen={(event) => {
              opener.current = event.currentTarget;
              setOpen((value) => !value);
            }}
          />
        </div>
        {open && (
          <AttachmentInspector
            id={panelId}
            part={attachment}
            onClose={() => setOpen(false)}
            returnFocusRef={opener}
          />
        )}
      </div>
    </div>
  );
}

export default {
  title: "Workbench/Attachment Card",
  component: AttachmentCard,
  render: (args) => <CardPreview {...args} />,
  parameters: { controls: { include: ["filename"] } },
  argTypes: { filename: { control: "text" } },
};

export const Image = {
  args: {
    part: fixtureAttachments.image,
    filename: fixtureAttachments.image.filename,
  },
};

export const PDF = {
  args: {
    part: fixtureAttachments.pdf,
    filename: fixtureAttachments.pdf.filename,
  },
};

export const Document = {
  args: {
    part: fixtureAttachments.document,
    filename: fixtureAttachments.document.filename,
  },
};

export const Code = {
  args: {
    part: fixtureAttachments.code,
    filename: fixtureAttachments.code.filename,
  },
};

export const FileFallback = {
  args: {
    part: fixtureAttachments.archive,
    filename: fixtureAttachments.archive.filename,
  },
};
