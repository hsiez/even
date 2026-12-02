import React from "react";
import { Collapsible } from "@base-ui/react/collapsible";
import { ActivityDisclosureIcon } from "../icons";
import { JsonText } from "./JsonText";

function JsonBranch({ value, name, path, depth = 0 }) {
  const prefix = typeof name === "string" ? `${JSON.stringify(name)}: ` : "";
  if (value === null || typeof value !== "object") {
    return <JsonText text={prefix + JSON.stringify(value)} />;
  }

  const array = Array.isArray(value);
  const delimiters = array ? ["[", "]"] : ["{", "}"];
  const entries = Object.entries(value);
  if (!entries.length) return <JsonText text={prefix + delimiters.join("")} />;

  const opening = <JsonText text={prefix + delimiters[0]} />;
  const indent = "  ".repeat(depth);
  const children = (
    <>
      {entries.map(([key, child], index) => {
        const childPath = array
          ? `${path}[${key}]`
          : path
            ? `${path}.${key}`
            : key;
        return (
          <React.Fragment key={key}>
            {`\n${indent}  `}
            <JsonBranch
              value={child}
              name={array ? undefined : key}
              path={childPath}
              depth={depth + 1}
            />
            {index + 1 < entries.length && <JsonText text="," />}
          </React.Fragment>
        );
      })}
      {`\n${indent}`}
      <JsonText text={delimiters[1]} />
    </>
  );

  if (depth === 0)
    return (
      <>
        {opening}
        {children}
      </>
    );

  return (
    <Collapsible.Root render={<span />} defaultOpen>
      <Collapsible.Trigger
        className="even-json-branch-trigger"
        aria-label={`Toggle ${path}`}
        data-delimiter={delimiters[1]}
      >
        <ActivityDisclosureIcon aria-hidden="true" focusable="false" />
        {opening}
      </Collapsible.Trigger>
      <Collapsible.Panel render={<span />} keepMounted>
        {children}
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}

export function JsonTree({ value }) {
  return <JsonBranch value={value} path="" />;
}
