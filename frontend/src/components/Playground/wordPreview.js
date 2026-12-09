import { unzipSync } from "fflate";
import { previewExcerpt } from "./attachmentData";

export function wordExcerpt(bytes) {
  const path = "word/document.xml";
  const xml = unzipSync(bytes, {
    filter: ({ name, originalSize }) =>
      name === path && originalSize > 0 && originalSize <= 512 * 1024,
  })[path];
  if (!xml) return undefined;
  const markup = new TextDecoder().decode(xml);
  if (/<!DOCTYPE/i.test(markup)) return undefined;
  const document = new DOMParser().parseFromString(markup, "application/xml");
  const namespace =
    "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  const paragraphs = [...document.getElementsByTagNameNS(namespace, "p")].map(
    (paragraph) =>
      [...paragraph.getElementsByTagNameNS(namespace, "t")]
        .map((node) => node.textContent)
        .join(""),
  );
  return previewExcerpt(paragraphs.join("\n").trim()) || undefined;
}
