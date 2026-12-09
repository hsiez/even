import React, { useCallback, useMemo, useState } from "react";
import {
  attachmentBytes,
  attachmentKind,
  previewExcerpt,
} from "./attachmentData";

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

export function FilePreview({ part, localBytes }) {
  const { filename, mediaType } = part;
  const source = localBytes ?? part.data ?? part.url;
  const label = filename || mediaType || "Attachment";
  const kind = attachmentKind(part);
  const bytes = useMemo(
    () => kind && attachmentBytes(source, mediaType),
    [kind, source, mediaType],
  );
  if (!bytes)
    return (
      <div>
        <p>Attachment: {label}</p>
        {filename && mediaType && (
          <small className="even-message-preview-type">{mediaType}</small>
        )}
      </div>
    );
  return (
    <figure className="even-message-preview">
      <figcaption>
        {label}
        {filename && mediaType && (
          <small className="even-message-preview-type">{mediaType}</small>
        )}
      </figcaption>
      {kind === "image" && (
        <ImagePreview bytes={bytes} mediaType={mediaType} label={label} />
      )}
      {kind === "pdf" && <PdfPreview bytes={bytes} label={label} />}
      {kind === "word" && <WordPreview bytes={bytes} />}
      {(kind === "code" || kind === "text") && (
        <TextPreview bytes={bytes} code={kind === "code"} />
      )}
    </figure>
  );
}

function ImagePreview({ bytes, mediaType, label }) {
  const [failed, setFailed] = useState();
  const attach = useCallback(
    (image) => {
      if (!image || typeof URL.createObjectURL !== "function") return;
      const url = URL.createObjectURL(new Blob([bytes], { type: mediaType }));
      image.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [bytes, mediaType],
  );
  return failed === bytes ? null : (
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
          if (!controller.signal.aborted) setRendered(bytes);
        })
        .catch(() => {
          if (!controller.signal.aborted) setRendered(undefined);
        });
      return () => controller.abort();
    },
    [bytes],
  );
  return (
    <canvas
      ref={attach}
      role="img"
      aria-label={label + ", page 1"}
      hidden={rendered !== bytes}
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
          if (active) setResult(undefined);
        });
      return () => {
        active = false;
      };
    },
    [bytes],
  );
  return (
    <div ref={attach}>
      {result?.bytes === bytes && result.text && <Excerpt text={result.text} />}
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
    return null;
  }
  if (!text.trim() || text.includes("\0")) return null;
  return <Excerpt text={text} code={code} />;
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
