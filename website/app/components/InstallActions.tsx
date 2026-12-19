"use client";

import { CopyButton } from "eve-lens-ui/components/CopyButton";
import { Tooltip } from "eve-lens-ui/components/Tooltip";

const repoUrl = "https://github.com/hsiez/eve-lens";
const program = "npx";
const argumentsText = "eve-lens install";
const command = `${program} ${argumentsText}`;

function CopyInstallCommand() {
  return (
    <div className="eve-lens-command-card">
      <code>
        <span className="eve-lens-command-path">
          ~/eve-project <span aria-hidden="true">›</span>
        </span>{" "}
        <span className="eve-lens-command-arguments">
          <span className="eve-lens-command-program">{program}</span>{" "}
          {argumentsText}
        </span>
      </code>
      <CopyButton
        iconOnly
        value={command}
        label="Copy install command"
        tooltip="Copy command"
        size="small"
      />
    </div>
  );
}

export function InstallActions() {
  return (
    <div className="eve-lens-install-actions">
      <CopyInstallCommand />
      <Tooltip>
        <Tooltip.Trigger
          className="eve-lens-fork-link"
          render={
            <a
              href={`${repoUrl}/fork`}
              target="_blank"
              rel="noreferrer"
              aria-label="Fork on GitHub"
            >
              <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <use href="/github-mark.svg#mark" />
              </svg>
            </a>
          }
        />
        <Tooltip.Content>Fork repo</Tooltip.Content>
      </Tooltip>
    </div>
  );
}
