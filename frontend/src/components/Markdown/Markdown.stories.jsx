import React, { useState } from "react";
import { Markdown } from "./Markdown";
import { markdownExample } from "./fixtures";
import { Button } from "../Button/Button";

export default { title: "Primitives/Markdown", component: Markdown };
export const Default = { args: { children: markdownExample } };
export const Empty = { args: { children: "" } };
export const Unfinished = {
  args: {
    children:
      "Here are the **first results\n\n- Reading the logs\n- Checking `permissions\n\n```js\nconst result = await agent.send(",
  },
};
export const LongContent = {
  args: {
    children: `A long identifier: ${"identifier".repeat(100)}\n\n\`\`\`text\n${"code-value ".repeat(100)}\n\`\`\`\n\n| Name | Value |\n| --- | --- |\n| Record | ${"long-value".repeat(80)} |`,
  },
};
export const UntrustedContent = {
  args: {
    children:
      '<script>alert("unsafe")</script>\n\n[Unsafe link](javascript:alert)\n\n![A diagram](https://example.com/diagram.png)\n\n<strong>HTML is not enabled.</strong>',
  },
};
export const Streaming = {
  render: function Example() {
    const [complete, setComplete] = useState(false);
    return (
      <>
        <Button onClick={() => setComplete((value) => !value)}>
          {complete ? "Show partial response" : "Complete response"}
        </Button>
        <Markdown>
          {complete
            ? markdownExample
            : "I can help with **files\n\n- Read the logs\n- Check the"}
        </Markdown>
      </>
    );
  },
};
