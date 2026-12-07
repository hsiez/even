import { CopyInstallCommand } from "./components/CopyInstallCommand";
import { ReaderSite } from "./components/ReaderSite";
import { WorkbenchArchitecture } from "./components/WorkbenchArchitecture";

const repoUrl = "https://github.com/hsiez/even";

export default function Home() {
  return (
    <ReaderSite
      intro={
        <div className="reader-intro">
          <header className="reader-intro-copy">
            <h1>Local workbench for eve agents</h1>
            <p>
              Sometimes a GUI is preferred. Use eve-reader to locally inspect and
              interact with your eve agents.
            </p>
          </header>
          <div className="reader-install" id="install">
            <p>Install with npm from your Eve project root, or fork on GitHub.</p>
            <div className="reader-install-actions">
              <CopyInstallCommand />
              <a
                className="reader-fork-link"
                href={`${repoUrl}/fork`}
                target="_blank"
                rel="noreferrer"
                aria-label="Fork on GitHub"
                title="Fork on GitHub"
              >
                <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <use href="/github-mark.svg#mark" />
                </svg>
              </a>
            </div>
          </div>
        </div>
      }
    >
      <WorkbenchArchitecture />
    </ReaderSite>
  );
}
