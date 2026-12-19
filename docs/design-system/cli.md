# eve-lens in the terminal

Use `eve-lens` for the product name throughout terminal output, including headings, prompts, errors and help. Use `Eve` for the agent framework.

Use the [product feedback rules](../../frontend/README.md#feedback-without-color) and the [color decisions](../../frontend/tokens/decisions/colors.json). The terminal owns the typeface, palette, line height and background. The [terminal renderer](../../src/terminal.js) translates those roles to the host’s ANSI styles. Command handlers supply content, outcomes and actions.

## CLI state machine

`eve-lens` defaults to `start`. Help and version exit before project checks. Both commands require an installed Eve. Missing Eve stops the command and links to setup instructions.

```text
install → Read project and Eve → Check release index → Plan
  ├─ Already pinned and installed → Receipt → Exit
  ├─ Changes with --dry-run → Preview → Exit
  ├─ Downgrade without approval → Show --allow-downgrade → Stop
  └─ Apply → Install → Verify → Receipt → Exit

start → Read project and Eve
  ├─ Supported → Start workbench → Show URL → Run until stopped
  └─ Unsupported
       ├─ Cannot prompt → Show manual install command → Stop
       └─ Check release index → Plan
            ├─ Downgrade or different local copy → Show next step → Stop
            └─ Update and start?
                 ├─ No → Warn and stop without changes
                 └─ Yes → Install → Verify → Relaunch with original arguments
```

**Shared recovery.** A failed check, missing release, failed install or failed launch stops with exit code 1. Give the cause and one remedy. npm may have written files before verification failed.

**Shared presentation.** Use progress, prompt, preview, receipt, running URL and recovery. Pinning, reinstalling, upgrading and downgrading change the verb on the same preview and receipt. The install receipt suggests `start`. Only an accepted update during startup relaunches automatically.

**Private builds.** Install the local archive directly and use `start`. The index-dependent paths require a published compatibility index or a test fixture.

## Reading order

Lead with the question the user needs answered now. The typed command already identifies the task. Keep the installed Eve version in the compatibility check and bring it back only when it explains a decision.

| Stage | Lead with | Supporting detail |
| --- | --- | --- |
| Checking | Which Eve version are we checking? | One transient line |
| Preview | Proposed operation and version | Project, dependency section, confirmation of no changes and the exact command to apply them |
| Installing | Which version is being installed? | One transient line, followed by verification |
| Installed | Did it work? | Version, project, resolved package location, dependency section and one copyable start command |
| Already installed | Do I need to do anything? | Current version, folder and start command |
| Update on launch | Why did startup stop? | Version change, affected project, destination and one question |
| Running | Did the server start? | Project, stop shortcut and the full browser URL on the last line |
| Failed | What stopped me? | Affected input and one remedy |

Report success only after checking the result. Keep commands on their own line without a prompt character or trailing punctuation. Preserve an explicit project target when working outside the current folder.

Use a two-column inset, two spaces between labels and values, and one blank line between groups. Right-align installation plan and receipt labels with three spaces before their values. In interactive previews use the verb and version as the heading, followed by one blank line before the destination. Keep completion headings free of version data. Start the details with Version and Project, then include Location and Saved to only after a change. Show both versions in the Version row for updates and downgrades. In receipts use blue values and show the verified location relative to the project, or an absolute path for a package outside it. Align details and wrapped lines under the headline text when it has a status marker. An error without a separate heading stays at regular weight. Put a long value below its label. Preserve full commands, paths and links so the user can copy them. Review at 40 and 80 columns.

## Roles

| Product decision | Terminal treatment |
| --- | --- |
| Primary text | Default foreground. Bold one short outcome per stage. Keep versions, explanations, questions and remedies at regular weight. Use bold headings in help |
| Secondary text | Dim field keys and optional context. Keep values at full contrast |
| Action | Regular-weight purple command (256-color palette entry 141) with a muted `↳`. Use `→` between versions. Fall back to theme magenta on basic terminals |
| Text link | Underline the destination |
| Success | Green `✓` and a verb naming the completed work |
| Information | Blue `i` for informational messages such as the dry-run confirmation |
| Question | Blue `?` with a regular-weight question and visible default |
| Warning | Yellow `!` and the limitation or risk |
| Error | Red cross, what failed and one remedy |

Keep versions, paths, consequences and choices at full contrast. Use words that work without color. Avoid decorative panels and fixed RGB colors. Warn when declining a required update prevents launch. Name the incompatible versions and show the recovery command. If Eve is missing, exit with an error, show the selected project and link to the [Eve setup guide](https://eve.dev/docs/getting-started). Leave setup to the user. Distinguish a missing tested release from a failed lookup. Name the package that needs changing and keep downgrade approval explicit. For project errors, identify the file or folder, why it matters and one fix. Never echo header values.

## Motion

Keep progress on one line for the entire operation. Use the one-cell Orbit spinner at 100 ms per frame. At a phase change, fill the spinner cell with `⠿`, then add one full cell to its right every 20 ms until the brush spans five cells. Sweep across the label and shrink at the right edge. The full transition lasts 560 ms. Resume Orbit on the left when the next label is revealed. If work finishes earlier, stop immediately. Clear progress before any prompt, receipt or diagnostic. Keep discovery and planning silent during normal installation. Show the plan for previews and decisions. Never extend real work for the animation.

Use an ellipsis only on static progress labels. Use static phases for narrow terminals, `NO_MOTION=1`, `NO_COLOR=1` or `--no-color`. Keep the terminal’s normal input behavior when color is disabled.

## Interaction and automation

- Use interactive prompts only with terminal input and error output. Never prompt in CI, JSON mode or `--non-interactive` mode. Downgrades require `--allow-downgrade`.
- Send results to stdout. Send prompts, progress, recovery commands and errors to stderr. Plain output uses words in place of status glyphs. Help is a requested result and works offline.
- `install --json` reports the project, Eve version, previous and recommended Lens versions, and outcome. `start --json` and piped startup preserve the launch object. Treat the browser link and launch token as secrets. Redact both in recordings and shared examples.
- Test redirects, narrow widths, disabled styling, failure cleanup, explicit project paths and cancellation. Run `node --test test/terminal.test.js test/installer.test.js` and `npm run lint`.
