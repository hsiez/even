"use client";

import { CopyButton } from "even-ui/components/CopyButton";

const program = "npm";
const argumentsText = "install --save-dev even-workbench";
const command = `${program} ${argumentsText}`;

export function CopyInstallCommand() {
  return (
    <div className="reader-command-card">
      <code>
        <span className="reader-command-path">
          ~/eve-project <span aria-hidden="true">›</span>
        </span>{" "}
        <span className="reader-command-arguments">
          <span className="reader-command-program">{program}</span>{" "}
          {argumentsText}
        </span>
      </code>
      <CopyButton
        iconOnly
        value={command}
        label="Copy install command"
        title="Copy install command"
        size="small"
      />
    </div>
  );
}
