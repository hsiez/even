import "../components.css";
import React, { memo, useMemo } from "react";
import { CopyButton } from "../CopyButton/CopyButton";
import { serializeValue } from "../AttributeList/AttributeList";
import { JsonText } from "./JsonText";
import { JsonTree } from "./JsonTree";
export const PayloadViewer = memo(function PayloadViewer({
  value,
  label = "Payload",
  highlightJson = false,
  collapsibleJson = false,
  toolbar,
  showCopyButton = true,
  copyKind,
  contentRef,
}) {
  const { raw, text, json } = useMemo(() => {
    const raw = serializeValue(value);
    if (typeof value === "string") {
      try {
        return { raw, text: serializeValue(JSON.parse(value)), json: true };
      } catch {
        return { raw, text: raw, json: false };
      }
    }
    return { raw, text: raw, json: true };
  }, [value]);
  const tree = useMemo(
    () =>
      collapsibleJson && json && typeof raw === "string"
        ? JSON.parse(raw)
        : undefined,
    [collapsibleJson, json, raw],
  );
  if (value === undefined)
    return (
      <section className="eve-lens-payload" aria-label={label}>
        <p>Not captured.</p>
      </section>
    );
  return (
    <section className="eve-lens-payload" aria-label={label}>
      {toolbar && <div className="eve-lens-payload-toolbar">{toolbar}</div>}
      {text === "" ? (
        <p>Empty content.</p>
      ) : (
        <pre
          ref={contentRef}
          tabIndex={highlightJson ? 0 : undefined}
          role={highlightJson ? "region" : undefined}
          aria-label={highlightJson ? `${label} content` : undefined}
        >
          {tree !== undefined ? (
            <JsonTree value={tree} />
          ) : highlightJson && json ? (
            <JsonText text={text} />
          ) : (
            text
          )}
        </pre>
      )}
      {showCopyButton &&
        (copyKind ? (
          <div className="eve-lens-trace-raw-copy">
            <CopyButton
              iconOnly
              size="small"
              variant="secondary"
              value={raw}
              label={`Copy ${label}`}
              tooltip={`Copy ${copyKind}`}
            />
          </div>
        ) : (
          <CopyButton value={raw} label={`Copy ${label}`} />
        ))}
    </section>
  );
});
