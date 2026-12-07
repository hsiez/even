export function paneMeasurements(container, pane, sibling, orientation) {
  const horizontal = orientation === "horizontal";
  const minimum = horizontal ? "minHeight" : "minWidth";
  const dimension = horizontal ? "height" : "width";
  const min = parseFloat(getComputedStyle(pane)[minimum]) || 0;
  const reserved = parseFloat(getComputedStyle(sibling)[minimum]) || 0;
  const rect = pane.getBoundingClientRect();
  const available = horizontal
    ? container.clientHeight -
      (rect.top - container.getBoundingClientRect().top - container.clientTop)
    : container.clientWidth;
  return {
    value: rect[dimension],
    min,
    max: Math.max(min, available - reserved),
    elements: [container, pane, sibling],
  };
}

export function previewPaneSize(element, property, value) {
  if (value === undefined) element.style.removeProperty(property);
  else element.style.setProperty(property, `${value}px`);
}
