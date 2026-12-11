# eve-reader installer

Install the workbench release tested with your project's installed Eve version. Run this command from an existing npm Eve project after the installer is published.

```sh
npx eve-reader-install
```

Use `npx eve-reader-install --dry-run` to see which version it would install. The installer reads the compatibility index from the latest stable workbench release. It saves an exact workbench dev dependency. If the project declares an Eve range, the installer checks that the npm lockfile matches the installed Eve version before changing the project. If the same workbench version is already installed and pinned, it exits without reinstalling.

When there is no tested release for your Eve version, the installer exits before calling npm. If Eve is missing, install the project's dependencies first. If the index is unavailable, try again once the latest stable release and its index are online.

To test the launcher before publication, run `node --test test/installer.test.js` from this repository. The tests pack the launcher and install it against a local registry fixture.
