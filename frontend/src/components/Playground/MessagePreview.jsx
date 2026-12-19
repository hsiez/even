import React, { useCallback, useId, useMemo, useState } from "react";
import {
  attachmentBytes,
  attachmentKind,
  previewExcerpt,
} from "./attachmentData";

import { Button } from "../Button/Button";
import { IconButton } from "../IconButton/IconButton";
import { InspectorPanel } from "../InspectorPanel/InspectorPanel";
import {
  AttachmentIcon,
  AudioAttachmentIcon,
  CloseIcon,
  CodeAttachmentIcon,
  DocumentAttachmentIcon,
  DownloadIcon,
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
  ["archive", [AttachmentIcon, "ZIP archive", "archive"]],
]);

export function UserText({ text }) {
  const blocks = text.split(
    /^\x60{3}[\w.+#-]*[ \t]*\r?\n([\s\S]*?)^\x60{3}[ \t]*(?=\r?$)/gm,
  );
  if (blocks.length === 1) return <p>{text}</p>;
  return blocks.map((block, index) =>
    index % 2 ? (
      <pre className="eve-lens-message-preview-excerpt" key={index}>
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
  const attachImage = useBlobSource(bytes, part.mediaType);
  const showImage = bytes && failedImage !== bytes;
  return (
    <Button
      className={
        showImage
          ? "eve-lens-attachment-card eve-lens-attachment-image-card"
          : "eve-lens-attachment-card"
      }
      aria-label={showImage ? title : undefined}
      aria-describedby={showImage ? undefined : typeId}
      aria-expanded={open}
      aria-controls={open ? panelId : undefined}
      tooltip={showImage ? undefined : title}
      onClick={onOpen}
    >
      {showImage ? (
        <img ref={attachImage} alt="" onError={() => setFailedImage(bytes)} />
      ) : (
        <>
          <span
            className="eve-lens-attachment-card-media"
            data-file-category={category}
            aria-hidden="true"
          >
            <Icon focusable="false" />
          </span>
          <span className="eve-lens-attachment-card-label">
            <span className="eve-lens-attachment-card-title">{title}</span>
            <span
              className="eve-lens-attachment-card-type"
              id={typeId}
              aria-hidden="true"
            >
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
  attachment,
  onLoadAttachment,
  onClose,
  returnFocusRef,
}) {
  const title = attachmentTitle(part);
  const { bytes, loading, attach } = usePreviewBytes(
    part,
    localBytes,
    attachment,
    onLoadAttachment,
  );
  const download = useBlobSource(bytes, "application/octet-stream", "href");
  return (
    <InspectorPanel
      id={id}
      label={title}
      className="eve-lens-attachment-inspector"
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      onKeyDown={(event) => {
        if (!event.defaultPrevented && event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <InspectorPanel.Body>
        <div className="eve-lens-attachment-details">
          <span>{title}</span>
          <div className="eve-lens-attachment-actions">
            {bytes && (
              <IconButton
                label="Download file"
                variant="ghost"
                size="compact"
                nativeButton={false}
                render={<a ref={download} download={title} />}
              >
                <DownloadIcon focusable="false" />
              </IconButton>
            )}
            <IconButton
              label="Close attachment"
              tooltip="Close drawer"
              variant="ghost"
              size="compact"
              onClick={onClose}
            >
              <CloseIcon focusable="false" />
            </IconButton>
          </div>
        </div>
        {bytes ? (
          <AttachmentContent part={part} bytes={bytes} />
        ) : loading ? (
          <p role="status" ref={attach}>
            Loading preview…
          </p>
        ) : (
          <p>Preview unavailable for this attachment.</p>
        )}
      </InspectorPanel.Body>
    </InspectorPanel>
  );
}

function usePreviewBytes(part, localBytes, attachment, load) {
  const source = localBytes ?? part.data ?? part.url;
  const local = useMemo(
    () => attachmentBytes(source, part.mediaType),
    [source, part.mediaType],
  );
  const [result, setResult] = useState();
  const attach = useCallback(
    (node) => {
      if (!node) return;
      const controller = new AbortController();
      load(attachment, controller.signal)
        .then((data) => attachmentBytes(data))
        .catch(() => undefined)
        .then((bytes) => {
          if (!controller.signal.aborted) setResult({ bytes, attachment });
        });
      return () => controller.abort();
    },
    [attachment, load],
  );
  const stored = result?.attachment === attachment ? result : undefined;
  return {
    bytes: local ?? stored?.bytes,
    loading: !source && load && attachment && part.size != null && !stored,
    attach,
  };
}

function AttachmentContent({ part, bytes }) {
  const label = attachmentTitle(part);
  const kind = attachmentKind(part);
  return (
    <>
      {kind === "pdf" ? (
        <PdfPreview bytes={bytes} label={label} />
      ) : ["image", "audio", "video"].includes(kind) ? (
        <MediaPreview
          kind={kind}
          bytes={bytes}
          mediaType={part.mediaType}
          label={label}
        />
      ) : kind === "word" || kind === "archive" ? (
        <DocumentPreview bytes={bytes} kind={kind} />
      ) : kind ? (
        <TextPreview bytes={bytes} code={kind === "code"} />
      ) : (
        <p>Preview unavailable for this file type.</p>
      )}
    </>
  );
}

function useBlobSource(bytes, mediaType, attribute = "src") {
  return useCallback(
    (element) => {
      if (!element || typeof URL.createObjectURL !== "function") return;
      const url = URL.createObjectURL(new Blob([bytes], { type: mediaType }));
      element[attribute] = url;
      return () => URL.revokeObjectURL(url);
    },
    [bytes, mediaType, attribute],
  );
}

function MediaPreview({ kind, bytes, mediaType, label }) {
  const [failed, setFailed] = useState();
  const attach = useBlobSource(bytes, mediaType);
  if (failed === bytes) return <p>Could not load the {kind} preview.</p>;
  const props = { ref: attach, onError: () => setFailed(bytes) };
  if (kind === "image") return <img {...props} alt={label} />;
  const Player = kind;
  return <Player {...props} controls preload="metadata" aria-label={label} />;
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

function DocumentPreview({ bytes, kind }) {
  const [result, setResult] = useState();
  const attach = useCallback(
    (element) => {
      if (!element) return;
      let active = true;
      import("./wordPreview")
        .then(({ wordExcerpt, archiveExcerpt }) => {
          if (active)
            setResult({
              bytes,
              text:
                kind === "archive" ? archiveExcerpt(bytes) : wordExcerpt(bytes),
            });
        })
        .catch(() => {
          if (active) setResult({ bytes });
        });
      return () => {
        active = false;
      };
    },
    [bytes, kind],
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
    <pre className="eve-lens-message-preview-excerpt">
      <code>{text}</code>
    </pre>
  ) : (
    <p className="eve-lens-message-preview-text">{text}</p>
  );
}
