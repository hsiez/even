import { InstallActions } from "./components/InstallActions";
import { EveLensSite } from "./components/EveLensSite";
import { WorkbenchArchitecture } from "./components/WorkbenchArchitecture";

export default function Home() {
  return (
    <EveLensSite
      intro={
        <div className="eve-lens-intro">
          <header className="eve-lens-intro-copy">
            <h1>Local workbench for Eve agents</h1>
            <p>
              Sometimes a GUI is preferred. Use Eve Lens to locally inspect and
              interact with your Eve agents.
            </p>
          </header>
          <div className="eve-lens-install" id="install">
            <p>Install with npm from your Eve project root, or fork on GitHub.</p>
            <InstallActions />
          </div>
        </div>
      }
    >
      <WorkbenchArchitecture />
    </EveLensSite>
  );
}
