import { ArchitectureDetails } from "./ArchitectureDetails";
import { LocalMachineDiagram } from "./LocalMachineDiagram";

export function WorkbenchArchitecture() {
  return (
    <div className="reader-details">
      <section
        className="reader-architecture"
        aria-labelledby="reader-architecture-heading"
      >
        <h2 id="reader-architecture-heading">How it works</h2>
        <LocalMachineDiagram />
      </section>

      <ArchitectureDetails />
    </div>
  );
}
