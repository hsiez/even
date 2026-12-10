import { getDocument, PDFWorker } from "pdfjs-dist";

export async function renderPdfPreview(bytes, canvas, signal) {
  const port = new Worker(new URL("./pdfPreviewWorker.js", import.meta.url), {
    type: "module",
  });
  const worker = PDFWorker.create({ port });
  const task = getDocument({
    data: bytes.slice(),
    worker,
    isEvalSupported: false,
    enableXfa: false,
  });
  let teardown;
  function destroy() {
    teardown ??= task.destroy();
    return teardown;
  }
  function cancel() {
    void destroy().catch(() => undefined);
  }
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const document = await task.promise;
    signal.throwIfAborted();
    const page = await document.getPage(1);
    signal.throwIfAborted();
    const natural = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({
      scale: Math.min(768 / natural.width, 1024 / natural.height),
    });
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const rendering = page.render({ canvas, viewport });
    await rendering.promise;
    signal.throwIfAborted();
  } finally {
    signal.removeEventListener("abort", cancel);
    try {
      await destroy();
    } finally {
      worker.destroy();
      port.terminate();
    }
  }
}
