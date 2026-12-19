# Eve Lens installer

Run from an npm project with Node.js 24 or later and Eve 1.21.0 already installed. The first local build supports this exact stable version. The public commands require the first stable release and the npm package.

```sh
npx eve-lens install
npx eve-lens start
```

The installer reads your installed Eve version and looks up its exact match in the [latest stable compatibility index](https://github.com/hsiez/eve-lens/releases/latest/download/eve-compatibility.json). It pins Eve Lens in `devDependencies` and preserves existing installs in `dependencies`. It checks Eve again after npm finishes.

From `agent/`, `agents/`, or `agents/<name>/agent/`, install looks for the nearest package.json along the [Eve project layout](https://eve.dev/docs/concepts/project-structure). An inferred parent must declare Eve. Use `--project PATH` to select the project root from elsewhere. Starting a specific workspace member keeps that member selected.

## Upgrade

Preview changes with `npx eve-lens install --dry-run`. Rerun `npx eve-lens install` to apply the recommendation. If the installed version and pin already match, nothing changes. If the pin matches but the package is missing, the same command reinstalls it.

An older Eve version can require an older Eve Lens release. Review the preview, then use `npx eve-lens install --allow-downgrade` to accept that change. Approval lets npm replace a newer eve-lens installation or pin and update the lockfile. It applies only to eve-lens. Run `npx eve-lens --version` to check the installed version.

When you run `npx eve-lens start` after changing Eve, a compatible workbench starts without checking for updates. If the installed workbench does not support Eve, an interactive terminal checks the stable index. When a newer compatible version is available, press Enter or Y to update the project and restart with the original arguments, or N to leave the project unchanged. Scripts without an interactive terminal receive a recovery command and a nonzero exit status. A missing recommendation leaves the project unchanged.

Use `--no-color` for unstyled output or `--non-interactive` to skip prompts, animation and browser launch. For automation, `npx eve-lens install --dry-run --json` prints the proposed outcome without writing files. The result goes to stdout and errors go to stderr.

## Recovery

| Problem | Next step |
| --- | --- |
| Eve is missing | Follow the [Eve setup guide](https://eve.dev/docs/getting-started) in your project. eve-lens leaves setup to you. |
| Lockfile mismatch | Check the declared Eve range and package-lock.json. If the lockfile is correct, run `npm ci` to restore dependencies. |
| No tested release | Check the [latest release](https://github.com/hsiez/eve-lens/releases/latest) for supported Eve versions. The installer never selects a nearby version. |
| Index unavailable | Check your connection and the release asset, then retry. |
| npm failed | Review npm’s output and any changes to package.json and package-lock.json before retrying. |

## Local verification

Run `node --test test/installer.test.js` from the repository root. The tests exercise the CLI against a temporary npm registry. The release workflow sets `EVE_LENS_TARBALL` to test the archive that will be published.
