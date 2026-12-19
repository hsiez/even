import React, { memo, useId } from "react";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Tooltip } from "../Tooltip/Tooltip";
import { classes } from "../presentation";
import "../components.css";

function safeUrl(value) {
  const url = defaultUrlTransform(value);
  return !/^[a-z][a-z\d+.-]*:/i.test(url) || /^(https?:|mailto:)/i.test(url)
    ? url
    : "";
}

const components = {
  a({ href, title, children, node: _node, ...props }) {
    if (!href) return <span>{children}</span>;
    const link = (
      <a
        {...props}
        href={href}
        aria-description={title}
        target={href.startsWith("#") ? undefined : "_blank"}
        rel="noopener noreferrer"
      >
        {children}
      </a>
    );
    return title ? (
      <Tooltip>
        <Tooltip.Trigger render={link} />
        <Tooltip.Content>{title}</Tooltip.Content>
      </Tooltip>
    ) : (
      link
    );
  },
  img({ alt }) {
    return <span>{alt ? `Image: ${alt}` : "Image"}</span>;
  },
  input({ checked }) {
    return (
      <input
        type="checkbox"
        checked={checked}
        disabled
        aria-label={checked ? "Completed task" : "Incomplete task"}
      />
    );
  },
  pre({ children }) {
    return (
      <pre tabIndex={0} role="region" aria-label="Code block">
        {children}
      </pre>
    );
  },
  table({ children }) {
    return (
      <div
        className="eve-lens-markdown-table"
        role="region"
        aria-label="Markdown table"
        tabIndex={0}
      >
        <table>{children}</table>
      </div>
    );
  },
};

export const Markdown = memo(function Markdown({
  children = "",
  className,
  ...props
}) {
  const id = useId();
  return (
    <div {...props} className={classes("eve-lens-markdown", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={components}
        remarkRehypeOptions={{ clobberPrefix: `eve-lens-markdown-${id}-` }}
        skipHtml
        urlTransform={safeUrl}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
});
