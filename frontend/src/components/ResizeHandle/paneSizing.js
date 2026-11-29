export function paneMeasurements(container, pane, sibling) {
  const min = parseFloat(getComputedStyle(pane).minWidth) || 0;
  const reserved = parseFloat(getComputedStyle(sibling).minWidth) || 0;
  return {
    value: pane.getBoundingClientRect().width,
    min,
    max: Math.max(min, container.clientWidth - reserved),
    elements: [container, pane, sibling],
  };
}

export function previewPaneWidth(element, property, value) {
  if (value === undefined) element.style.removeProperty(property);
  else element.style.setProperty(property, `${value}px`);
}
