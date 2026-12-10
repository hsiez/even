import { expect, test } from "vitest";
import { attachmentKind } from "./attachmentData";

test.each([
  ["src/Main.KT", "application/octet-stream"],
  ["main.php", "text/plain"],
  ["script.lua", undefined],
  ["build.gradle.kts", "text/plain"],
  ["ops/Dockerfile.dev", "text/plain"],
  ["ops\\Makefile", "application/octet-stream"],
  ["CMakeLists.txt", "text/plain"],
  ["source", "TEXT/JAVASCRIPT; charset=utf-8"],
  [undefined, "text/x-python"],
  ["response", "application/problem+json"],
])("recognizes source from %s or its MIME type %s", (filename, mediaType) => {
  expect(attachmentKind({ filename, mediaType })).toBe("code");
});

test.each([
  ["notes.txt", "text/plain", "text"],
  ["usage.csv", "application/octet-stream", "text"],
  ["diagram.svg", "image/svg+xml", undefined],
  ["archive.zip", "application/zip", undefined],
  ["snapshot.bin", "application/octet-stream", undefined],
  ["report.js", "application/pdf", "pdf"],
  ["image.sh", "image/png", "image"],
  [
    "report.rb",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "word",
  ],
])("keeps %s with MIME type %s in category %s", (filename, mediaType, kind) => {
  expect(attachmentKind({ filename, mediaType })).toBe(kind);
});
