import { LocalMachineDiagram } from "./LocalMachineDiagram";

export function WorkbenchArchitecture() {
  return (
    <div className="reader-details">
      <section aria-labelledby="reader-architecture-heading">
        <h2 id="reader-architecture-heading">How it works</h2>
        <LocalMachineDiagram />
        <p className="reader-architecture-note">
          Model requests follow your Eve project’s provider configuration.
        </p>
      </section>

      <section
        className="reader-ecosystem"
        aria-labelledby="reader-ecosystem-heading"
      >
        <div>
          <h2 id="reader-ecosystem-heading">Built on Eve</h2>
          <p>eve-reader uses the Eve installation in your project.</p>
        </div>
        <dl>
          <div>
            <dt>Agent discovery</dt>
            <dd>
              Eve’s discovery helpers populate the agent picker from your
              project or workspace.
            </dd>
          </div>
          <div>
            <dt>Local dev server</dt>
            <dd>
              When you start a chat, Even attaches to an existing Eve dev server
              or launches one with Eve’s tooling.
            </dd>
          </div>
          <div>
            <dt>Sessions and events</dt>
            <dd>
              The playground uses <code>useEveAgent</code> to send messages,
              stream replies and tool activity, and reconnect to a session.
            </dd>
          </div>
          <div>
            <dt>Local tracing</dt>
            <dd>
              Even opens spans from <code>.eve/traces</code> with Eve’s trace
              reader and indexes them in local SQLite. Trace browsing works with
              the runtime stopped.
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
