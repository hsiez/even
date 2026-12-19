import React from "react";
import { Collapsible } from "@base-ui/react/collapsible";
import { ActivityDisclosureIcon } from "../icons";
import { JsonText } from "./JsonText";

function JsonLine({ depth, newline = depth > 0, children }) {
  return (
    <>
      {newline && `\n${"  ".repeat(depth)}`}
      <span className="eve-lens-json-line" style={{ "--json-depth": depth }}>
        {children}
      </span>
    </>
  );
}

function JsonBranch({ value, name, path, depth = 0, comma = false }) {
  const prefix = typeof name === "string" ? `${JSON.stringify(name)}: ` : "";
  const suffix = comma ? "," : "";
  if (value === null || typeof value !== "object") {
    return (
      <JsonLine depth={depth}>
        <JsonText text={prefix + JSON.stringify(value) + suffix} />
      </JsonLine>
    );
  }

  const array = Array.isArray(value);
  const delimiters = array ? ["[", "]"] : ["{", "}"];
  const entries = Object.entries(value);
  if (!entries.length)
    return (
      <JsonLine depth={depth}>
        <JsonText text={prefix + delimiters.join("") + suffix} />
      </JsonLine>
    );

  const opening = <JsonText text={prefix + delimiters[0]} />;
  const closing = delimiters[1] + suffix;
  const children = (
    <>
      {entries.map(([key, child], index) => {
        const childPath = array
          ? `${path}[${key}]`
          : path
            ? `${path}.${key}`
            : key;
        return (
          <JsonBranch
            key={key}
            value={child}
            name={array ? undefined : key}
            path={childPath}
            depth={depth + 1}
            comma={index + 1 < entries.length}
          />
        );
      })}
      <JsonLine depth={depth} newline>
        <JsonText text={closing} />
      </JsonLine>
    </>
  );

  if (depth === 0)
    return (
      <>
        <JsonLine depth={depth}>{opening}</JsonLine>
        {children}
      </>
    );

  return (
    <Collapsible.Root
      className="eve-lens-json-branch"
      render={<span />}
      defaultOpen
    >
      <JsonLine depth={depth}>
        <Collapsible.Trigger
          className="eve-lens-json-branch-trigger"
          aria-label={`Toggle ${path}`}
          data-delimiter={closing}
        >
          <ActivityDisclosureIcon aria-hidden="true" focusable="false" />
          {opening}
        </Collapsible.Trigger>
      </JsonLine>
      <Collapsible.Panel
        className="eve-lens-json-branch-panel"
        render={<span />}
        keepMounted
      >
        {children}
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}

export function JsonTree({ value }) {
  return (
    <span className="eve-lens-json-tree">
      <JsonBranch value={value} path="" />
    </span>
  );
}
