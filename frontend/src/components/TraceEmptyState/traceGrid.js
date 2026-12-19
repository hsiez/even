import { createRenderer } from "./traceRenderer";
import { createTrail } from "./traceTrail";
export function mountGrid(canvas, message) {
  if (!window.ResizeObserver || !window.matchMedia) return;
  const context = canvas.getContext("2d");
  if (!context) return;
  const stage = canvas.parentElement;
  const renderer = createRenderer(context);
  let inView = true,
    paused = document.hidden,
    branchScale = 1;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let raf, trail;
  function visibilityChanged() {
    const hidden = document.hidden || !inView;
    if (hidden === paused) return;
    paused = hidden;
    if (paused) {
      cancelAnimationFrame(raf);
      raf = null;
      leave();
    } else if (trail) wake();
  }
  function wake() {
    if (!paused && !raf) raf = requestAnimationFrame(frame);
  }
  function resize() {
    cancelAnimationFrame(raf);
    raf = null;
    trail = null;
    renderer.clear();
    branchScale = 1;
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    const style = getComputedStyle(canvas);
    const pitch = parseFloat(style.columnGap);
    if (!pitch) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const columns = Math.floor(width / pitch);
    const rows = Math.floor(height / pitch);
    const left = (width - (columns - 1) * pitch) / 2;
    const top = (height - (rows - 1) * pitch) / 2;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    if (
      width < message.offsetWidth + pitch * 4 ||
      height < message.offsetHeight + pitch * 4
    )
      return;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mx = message.offsetWidth / 2,
      my = message.offsetHeight / 2;
    const edgeX = Math.max(
      0,
      Math.floor((width / 2 - mx - left - Math.min(36, width * 0.07)) / pitch),
    );
    const edgeY = Math.max(0, Math.floor((height / 2 - my - top - 28) / pitch));
    const gap = {
      left: edgeX,
      right: columns - 1 - edgeX,
      top: edgeY,
      bottom: rows - 1 - edgeY,
    };
    const layout = { columns, rows, left, top, pitch, gap };
    trail = createTrail(layout, wake);
    renderer.configure(layout, trail.blocked, style);
  }
  function recolor() {
    if (!trail) return;
    renderer.recolor(getComputedStyle(canvas));
    wake();
  }
  function frame(t) {
    raf = null;
    const start = performance.now();
    const visible = trail.advance(t);
    if (!visible.length) {
      branchScale = 1;
      return renderer.drawIdle();
    }
    renderer.draw(visible, t);
    const elapsed = performance.now() - start;
    if (elapsed > 2) branchScale = Math.max(0.25, branchScale - 0.1);
    else if (elapsed < 1.5) branchScale = Math.min(1, branchScale + 0.025);
    wake();
  }
  function point(e) {
    if (paused || !trail || reduced.matches || !e.isPrimary) return;
    const rect = canvas.getBoundingClientRect();
    const samples = e.getCoalescedEvents?.();
    for (const sample of samples?.length ? samples : [e])
      trail.point(
        sample.clientX - rect.left,
        sample.clientY - rect.top,
        sample.timeStamp,
        branchScale,
      );
  }
  function leave() {
    trail?.leave();
  }
  function release(e) {
    if (e.pointerType === "touch") leave();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  observer.observe(message);
  const theme = new MutationObserver(recolor);
  theme.observe(
    canvas.closest("[data-eve-lens-theme]") ?? document.documentElement,
    { attributes: true, attributeFilter: ["data-eve-lens-theme"] },
  );
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const viewport =
    window.IntersectionObserver &&
    new IntersectionObserver((entries) => {
      inView = entries.at(-1).isIntersecting;
      visibilityChanged();
    });
  viewport?.observe(canvas);
  document.addEventListener("visibilitychange", visibilityChanged, options);
  reduced.addEventListener("change", resize, options);
  stage.addEventListener("pointerdown", point, options);
  stage.addEventListener("pointermove", point, options);
  stage.addEventListener("pointerleave", leave, options);
  stage.addEventListener("pointercancel", leave, options);
  stage.addEventListener("pointerup", release, options);
  return () => {
    controller.abort();
    viewport?.disconnect();
    observer.disconnect();
    theme.disconnect();
    cancelAnimationFrame(raf);
  };
}
