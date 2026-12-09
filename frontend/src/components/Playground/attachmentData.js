const previewByteLimit = 8 * 1024 * 1024;
const cacheByteLimit = 24 * 1024 * 1024;
const sourceExtensions =
  /\.(?:[cm]?[jt]sx?|json|py|rb|rs|go|swift|java|c|cpp|h|cs|sh|sql|css|html|xml|toml|ya?ml)$/i;
const wordType =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function attachmentKind({ mediaType, filename = "" }) {
  const type = mediaType?.toLowerCase().split(";")[0];
  if (/^image\/(?:avif|gif|jpeg|png|webp)$/.test(type)) return "image";
  if (type === "application/pdf" || /\.pdf$/i.test(filename)) return "pdf";
  if (type === wordType || /\.docx$/i.test(filename)) return "word";
  if (sourceExtensions.test(filename) || type === "application/json")
    return "code";
  if (type?.startsWith("text/") || /\.(?:md|txt|csv)$/i.test(filename))
    return "text";
  return undefined;
}

export function attachmentBytes(data, mediaType) {
  if (Object.prototype.toString.call(data) === "[object ArrayBuffer]")
    return data.byteLength > 0 && data.byteLength <= previewByteLimit
      ? new Uint8Array(data)
      : undefined;
  if (ArrayBuffer.isView(data) && data.BYTES_PER_ELEMENT === 1)
    return data.byteLength > 0 && data.byteLength <= previewByteLimit
      ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
      : undefined;
  if (typeof data !== "string" || data.length > previewByteLimit * 1.4)
    return undefined;
  const [, type, content] =
    /^data:([\w.+/-]+);base64,([A-Za-z0-9+/=]+)$/i.exec(data) ?? [];
  if (!content || type.toLowerCase() !== mediaType?.toLowerCase().split(";")[0])
    return undefined;
  try {
    const bytes = Uint8Array.fromBase64(content);
    return bytes.byteLength > 0 && bytes.byteLength <= previewByteLimit
      ? bytes
      : undefined;
  } catch {
    return undefined;
  }
}

export function cacheSentAttachments(cache, deliveryId, message) {
  const files = message.map((part) =>
    part.type === "file" && attachmentKind(part)
      ? attachmentBytes(part.data, part.mediaType)
      : undefined,
  );
  if (!files.some(Boolean)) return cache;

  let remaining = cacheByteLimit;
  const bounded = files.map((bytes) => {
    if (!bytes || bytes.byteLength > remaining) return undefined;
    remaining -= bytes.byteLength;
    return bytes;
  });
  const next = new Map(cache);
  next.set(deliveryId + ":user", bounded);
  for (const [key, previous] of [...cache].reverse()) {
    remaining -= previous.reduce(
      (size, bytes) => size + (bytes?.byteLength ?? 0),
      0,
    );
    if (remaining < 0) next.delete(key);
  }
  return next;
}

export function previewExcerpt(text) {
  const maxCharacters = 900;
  const maxLines = 12;
  const prefix = text.slice(0, maxCharacters);
  const lines = prefix.split(/\r?\n/, maxLines + 1);
  const truncated = text.length > prefix.length || lines.length > maxLines;
  return lines.slice(0, maxLines).join("\n") + (truncated ? "\n…" : "");
}
