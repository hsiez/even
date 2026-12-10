const previewByteLimit = 8 * 1024 * 1024;
const cacheByteLimit = 24 * 1024 * 1024;
const sourceExtensions = new Set(
  `js jsx mjs mjsx cjs cjsx ts tsx mts mtsx cts ctsx vue svelte astro
   py pyi pyw rb rake rs go swift java kt kts scala sc groovy gradle
   c cc cpp cxx h hh hpp hxx m mm cs fs fsx vb zig nim dart
   php phtml lua luau pl pm tcl r jl ex exs erl hrl clj cljs cljc edn
   hs lhs ml mli sml elm lisp lsp el scm ss rkt pas asm s sol v vhd vhdl
   sh bash zsh fish ksh ps1 psm1 psd1 bat cmd awk sed
   html htm xhtml css scss sass less styl xml xsl xslt xsd
   json jsonc json5 toml yaml yml sql graphql gql proto tf tfvars hcl nix cmake mk dockerfile`
    .trim()
    .split(/\s+/),
);
const sourceFilenames = new Set([
  ".bashrc",
  ".editorconfig",
  ".gitattributes",
  ".gitignore",
  ".zshrc",
  "cmakelists.txt",
  "gemfile",
  "gnumakefile",
  "justfile",
  "makefile",
  "rakefile",
  "vagrantfile",
]);
const sourceMediaTypes = new Set(
  `application/javascript application/ecmascript application/x-javascript
   application/typescript application/json application/json5 application/xml
   application/sql application/graphql application/toml application/yaml
   application/x-yaml application/x-httpd-php application/x-sh
   text/javascript text/ecmascript text/typescript text/html text/css text/xml
   text/json text/yaml text/x-yaml text/toml text/sql text/x-sql
   text/x-shellscript text/x-python text/x-ruby text/x-php text/x-perl
   text/x-c text/x-c++ text/x-java-source text/x-go text/x-rust text/x-kotlin`
    .trim()
    .split(/\s+/),
);
const structuredSourceMediaType = /^application\/[\w.+-]+\+(?:json|xml)$/;
const containerSourceFilename = /^(?:dockerfile|containerfile)(?:\..+)?$/;
const wordType =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function attachmentKind({ mediaType, filename = "" }) {
  const type = mediaType?.toLowerCase().split(";")[0].trim() ?? "";
  const name = filename?.split(/[\\/]/).at(-1).toLowerCase() ?? "";
  const [, extension] = /\.([^.]+)$/.exec(name) ?? [];
  if (/^image\/(?:avif|gif|jpeg|png|webp)$/.test(type)) return "image";
  if (type === "application/pdf" || extension === "pdf") return "pdf";
  if (type === wordType || extension === "docx") return "word";
  if (
    sourceMediaTypes.has(type) ||
    structuredSourceMediaType.test(type) ||
    containerSourceFilename.test(name) ||
    sourceFilenames.has(name) ||
    sourceExtensions.has(extension)
  )
    return "code";
  if (type.startsWith("text/") || /^(?:md|txt|csv)$/.test(extension))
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
