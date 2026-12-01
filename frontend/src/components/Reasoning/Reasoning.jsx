import React, { useState } from "react";
import { Activity } from "../Activity/Activity";
import { Markdown } from "../Markdown/Markdown";
import { ModelIcon } from "../icons";

export function Reasoning({ part, open, defaultOpen, onOpenChange, ...props }) {
  const [readerOpen, setReaderOpen] = useState(defaultOpen);
  const streaming = part.state === "streaming";
  return (
    <Activity.Item
      {...props}
      open={open ?? readerOpen ?? streaming}
      onOpenChange={(next, details) => {
        onOpenChange?.(next, details);
        if (!details.isCanceled && open === undefined) setReaderOpen(next);
      }}
    >
      <Activity.Trigger>
        <Activity.Line status={streaming ? "running" : undefined}>
          <Activity.Icon>
            <ModelIcon />
          </Activity.Icon>
          <Activity.Title>Reasoning</Activity.Title>
        </Activity.Line>
      </Activity.Trigger>
      <Activity.Panel>
        <Markdown>{part.text}</Markdown>
      </Activity.Panel>
    </Activity.Item>
  );
}
