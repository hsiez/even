const graphemes =
  typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : undefined;

export const segmentGraphemes = graphemes?.segment.bind(graphemes);

function indexedTextNodes(element) {
  const walker = element.ownerDocument.createTreeWalker(
    element,
    NodeFilter.SHOW_TEXT,
  );
  const nodes = [];
  let offset = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.length) continue;
    nodes.push({ node, start: offset, end: offset + node.length });
    offset += node.length;
  }
  return nodes;
}

export function measureTextRanges(element) {
  const range = element.ownerDocument.createRange();
  if (typeof range.getBoundingClientRect !== "function") return;

  let nodes;
  return (start, end) => {
    nodes ??= indexedTextNodes(element);
    const from = nodes.find((item) => item.end > start) ?? nodes.at(-1);
    const to = nodes.find((item) => item.end >= end);
    if (!from || !to) return;
    range.setStart(from.node, start - from.start);
    range.setEnd(to.node, end - to.start);
    return range.getBoundingClientRect();
  };
}
