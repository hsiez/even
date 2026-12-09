import React, { useCallback, useId, useMemo, useState } from "react";
import {
  attachmentBytes,
  attachmentKind,
  previewExcerpt,
} from "./attachmentData";

import { Button } from "../Button/Button";
import { InspectorPanel } from "../InspectorPanel/InspectorPanel";
import {
  AttachmentIcon,
  AudioAttachmentIcon,
  CloseIcon,
  CodeAttachmentIcon,
  DocumentAttachmentIcon,
  ImageAttachmentIcon,
  VideoAttachmentIcon,
} from "../icons";

const attachmentPresentation = new Map([
  ["image", [ImageAttachmentIcon, "Image", "image"]],
  ["pdf", [DocumentAttachmentIcon, "PDF", "pdf"]],
  ["word", [DocumentAttachmentIcon, "Word document", "document"]],
  ["text", [DocumentAttachmentIcon, "Text document", "document"]],
  ["code", [CodeAttachmentIcon, "Code", "code"]],
  ["audio", [AudioAttachmentIcon, "Audio", "audio"]],
  ["video", [VideoAttachmentIcon, "Video", "video"]],
  ["application/zip", [AttachmentIcon, "ZIP archive", "archive"]],
]);

export function UserText({ text }) {
  const blocks = text.split(
    /^\x60{3}[\w.+#-]*[ \t]*\r?\n([\s\S]*?)^\x60{3}[ \t]*(?=\r?$)/gm,
  );
  if (blocks.length === 1) return <p>{text}</p>;
  return blocks.map((block, index) =>
    index % 2 ? (
      <pre className="even-message-preview-excerpt" key={index}>
        <code>{previewExcerpt(block.trimEnd())}</code>
      </pre>
    ) : (
      block.trim() && <p key={index}>{block}</p>
    ),
  );
}

function attachmentTitle({ filename, mediaType }) {
  return filename || mediaType || "Attachment";
}

export function AttachmentCard({ part, localBytes, panelId, open, onOpen }) {
  const typeId = useId();
  const title = attachmentTitle(part);
  const source = localBytes ?? part.data ?? part.url;
  const kind = attachmentKind(part);
  const mediaType = part.mediaType?.toLowerCase().split(";")[0];
  const [Icon, typeLabel, category] = attachmentPresentation.get(
    kind ?? mediaType,
  ) ??
    attachmentPresentation.get(mediaType?.split("/")[0]) ?? [
      AttachmentIcon,
      "File",
      "generic",
    ];
  const bytes = useMemo(
    () => kind === "image" && attachmentBytes(source, part.mediaType),
    [kind, source, part.mediaType],
  );
  const [failedImage, setFailedImage] = useState();
  const attachImage = useImageSource(bytes, part.mediaType);
  const showImage = bytes && failedImage !== bytes;
  return (
    <Button
      className={
        showImage
          ? "even-attachment-card even-attachment-image-card"
          : "even-attachment-card"
      }
      aria-label={title}
      aria-describedby={showImage ? undefined : typeId}
      aria-expanded={open}
      aria-controls={open ? panelId : undefined}
      title={showImage ? undefined : title}
      onClick={onOpen}
    >
      {showImage ? (
        <img ref={attachImage} alt="" onError={() => setFailedImage(bytes)} />
      ) : (
        <>
          <span
            className="even-attachment-card-media"
            data-file-category={category}
            aria-hidden="true"
          >
            <Icon focusable="false" />
          </span>
          <span className="even-attachment-card-label">
            <span className="even-attachment-card-title">{title}</span>
            <span className="even-attachment-card-type" id={typeId}>
              {typeLabel}
            </span>
          </span>
        </>
      )}
    </Button>
  );
}

export function AttachmentInspector({
  id,
  part,
  localBytes,
  onClose,
  returnFocusRef,
}) {
  const title = attachmentTitle(part);
  return (
    <InspectorPanel
      id={id}
      label={title}
      className="even-attachment-inspector"
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      onKeyDown={(event) => {
        if (!event.defaultPrevented && event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <InspectorPanel.Header>
        <h2>{title}</h2>
        <InspectorPanel.Close
          className="even-icon-button"
          data-variant="ghost"
          data-size="small"
          aria-label="Close attachment"
        >
          <span aria-hidden="true">
            <CloseIcon focusable="false" />
          </span>
        </InspectorPanel.Close>
      </InspectorPanel.Header>
      <InspectorPanel.Body>
        {part.filename && part.mediaType && (
          <p className="even-attachment-type">{part.mediaType}</p>
        )}
        <FilePreview part={part} localBytes={localBytes} />
      </InspectorPanel.Body>
    </InspectorPanel>
  );
}

function FilePreview({ part, localBytes }) {
  const source = localBytes ?? part.data ?? part.url;
  const label = attachmentTitle(part);
  const kind = attachmentKind(part);
  const bytes = useMemo(
    () => kind && attachmentBytes(source, part.mediaType),
    [kind, source, part.mediaType],
  );
  if (!kind) return <p>Preview unavailable for this file type.</p>;
  if (!bytes) return <p>Preview unavailable for this attachment.</p>;
  if (kind === "image") {
    return (
      <ImagePreview
        bytes={bytes}
        mediaType={part.mediaType}
        label={label}
        fallback={<p>Could not load the image preview.</p>}
      />
    );
  }
  if (kind === "pdf") return <PdfPreview bytes={bytes} label={label} />;
  if (kind === "word") return <WordPreview bytes={bytes} />;
  return <TextPreview bytes={bytes} code={kind === "code"} />;
}

function useImageSource(bytes, mediaType) {
  return useCallback(
    (image) => {
      if (!image || typeof URL.createObjectURL !== "function") return;
      const url = URL.createObjectURL(new Blob([bytes], { type: mediaType }));
      image.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [bytes, mediaType],
  );
}

function ImagePreview({ bytes, mediaType, label, fallback }) {
  const [failed, setFailed] = useState();
  const attach = useImageSource(bytes, mediaType);
  return failed === bytes ? (
    fallback
  ) : (
    <img ref={attach} alt={label} onError={() => setFailed(bytes)} />
  );
}

function PdfPreview({ bytes, label }) {
  const [rendered, setRendered] = useState();
  const attach = useCallback(
    (canvas) => {
      if (!canvas) return;
      const controller = new AbortController();
      import("./pdfPreview")
        .then(({ renderPdfPreview }) => {
          if (!controller.signal.aborted)
            return renderPdfPreview(bytes, canvas, controller.signal);
        })
        .then(() => {
          if (!controller.signal.aborted) setRendered({ bytes, loaded: true });
        })
        .catch(() => {
          if (!controller.signal.aborted) setRendered({ bytes, loaded: false });
        });
      return () => controller.abort();
    },
    [bytes],
  );
  if (rendered?.bytes === bytes && !rendered.loaded)
    return <p>Could not load the PDF preview.</p>;
  return (
    <canvas
      ref={attach}
      role="img"
      aria-label={label + ", page 1"}
      hidden={rendered?.bytes !== bytes}
    />
  );
}

function WordPreview({ bytes }) {
  const [result, setResult] = useState();
  const attach = useCallback(
    (element) => {
      if (!element) return;
      let active = true;
      import("./wordPreview")
        .then(({ wordExcerpt }) => {
          if (active) setResult({ bytes, text: wordExcerpt(bytes) });
        })
        .catch(() => {
          if (active) setResult({ bytes });
        });
      return () => {
        active = false;
      };
    },
    [bytes],
  );
  return (
    <div ref={attach}>
      {result?.bytes === bytes &&
        (result.text ? (
          <Excerpt text={result.text} />
        ) : (
          <p>Could not load the document preview.</p>
        ))}
    </div>
  );
}

function TextPreview({ bytes, code }) {
  let text;
  try {
    text = previewExcerpt(
      new TextDecoder("utf-8", { fatal: true }).decode(
        bytes.subarray(0, 4096),
        { stream: bytes.length > 4096 },
      ),
    );
  } catch {
    text = "";
  }
  return text.trim() && !text.includes("\0") ? (
    <Excerpt text={text} code={code} />
  ) : (
    <p>No readable text in this attachment.</p>
  );
}

function Excerpt({ text, code }) {
  return code ? (
    <pre className="even-message-preview-excerpt">
      <code>{text}</code>
    </pre>
  ) : (
    <p className="even-message-preview-text">{text}</p>
  );
}
