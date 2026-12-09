import React, { useId, useRef, useState } from "react";
import { AttachmentCard, AttachmentInspector } from "./MessagePreview";
import { fixtureAttachments } from "./fixtures";

function CardPreview({ attachments }) {
  const [selected, setSelected] = useState(null);
  const panelId = useId();
  const opener = useRef(null);

  return (
    <div className="even-playground">
      <div className="even-playground-layout">
        <div className="even-playground-chat" style={{ alignItems: "center" }}>
          <div className="even-message-parts">
            {attachments.map((attachment, index) => (
              <AttachmentCard
                key={attachment.mediaType}
                part={attachment}
                open={selected === index}
                panelId={panelId}
                onOpen={(event) => {
                  opener.current = event.currentTarget;
                  setSelected((previous) =>
                    previous === index ? null : index,
                  );
                }}
              />
            ))}
          </div>
        </div>
        {selected !== null && (
          <AttachmentInspector
            id={panelId}
            part={attachments[selected]}
            onClose={() => setSelected(null)}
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
  render: ({ part, filename }) => (
    <CardPreview attachments={[{ ...part, filename }]} />
  ),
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

const fileTypes = [
  fixtureAttachments.pdf,
  fixtureAttachments.document,
  fixtureAttachments.code,
  { ...fixtureAttachments.image, url: undefined },
  { type: "file", filename: "interview.mp3", mediaType: "audio/mpeg" },
  { type: "file", filename: "walkthrough.mp4", mediaType: "video/mp4" },
  fixtureAttachments.archive,
  {
    type: "file",
    filename: "snapshot.bin",
    mediaType: "application/octet-stream",
  },
];

export const FileTypes = {
  render: () => <CardPreview attachments={fileTypes} />,
  parameters: { controls: { disable: true } },
};
