import { TraceEmptyState } from "../../components/TraceEmptyState/TraceEmptyState";
import { agentSetupUrl } from "../../components/agentSetup";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createApiClient } from "../../api/client";
import { Button } from "../../components/Button/Button";
import { Notice } from "../../components/Notice/Notice";
import { HomePage } from "../HomePage/HomePage";
import { useTraceDetail } from "../HomePage/useTraceData";
import {
  hasSavedChatAddress,
  readLinkedTrace,
} from "../HomePage/workspaceNavigation";
import { saveThemePreference } from "./themePreference";
import "./ConnectedApp.css";

export function ConnectedApp({
  initialize,
  clientFactory = createApiClient,
  browser,
}) {
  const [connection, setConnection] = useState({});
  const [attempt, setAttempt] = useState(0);
  const [linkedTrace, setLinkedTrace] = useState(() =>
    readLinkedTrace(browser),
  );
  const [theme, setTheme] = useState(
    () => document.documentElement.dataset.eveLensTheme ?? "dark",
  );
  const client = useMemo(() => clientFactory(), [clientFactory]);
  const current =
    connection.client === client &&
    connection.attempt === attempt &&
    connection.initialize === initialize;
  const { authenticated, inventory, error } = current ? connection : {};
  const agents = useMemo(
    () =>
      inventory?.agents.map((agent) => ({
        ...agent,
        name:
          agent.id === "root" && (!agent.name || agent.name === "root")
            ? "Root agent"
            : (agent.name ?? agent.id),
      })),
    [inventory],
  );
  const trace = useTraceDetail(
    (authenticated || inventory) && linkedTrace ? client : undefined,
    linkedTrace?.agent,
    linkedTrace?.trace,
  );
  const releaseLinkedTrace = useCallback(() => setLinkedTrace(undefined), []);
  const startupTrace =
    linkedTrace &&
    (!inventory ||
      inventory.agents.some((agent) => agent.id === linkedTrace.agent))
      ? {
          route: linkedTrace,
          detail: authenticated || inventory ? trace : { loading: true },
          onRelease: releaseLinkedTrace,
          onLocationChange: inventory
            ? undefined
            : ({ spanId, activationId }) =>
                setLinkedTrace(
                  (route) =>
                    route && { ...route, span: spanId, scope: activationId },
                ),
        }
      : undefined;
  function chooseTheme(nextTheme) {
    document.documentElement.dataset.eveLensTheme = nextTheme;
    setTheme(nextTheme);
    saveThemePreference(browser, nextTheme);
  }
  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    Promise.resolve()
      .then(() => initialize?.())
      .then(() => {
        if (!alive) return;
        setConnection({ client, attempt, initialize, authenticated: true });
        return client.inventory({ signal: controller.signal });
      })
      .then(
        (value) => {
          if (alive)
            setConnection({ client, attempt, initialize, inventory: value });
        },
        (failure) => {
          if (alive && failure.name !== "AbortError")
            setConnection({
              client,
              attempt,
              initialize,
              error: failure.message,
            });
        },
      );
    return () => {
      alive = false;
      controller.abort();
    };
  }, [client, attempt, initialize]);
  if (error)
    return (
      <main className="eve-lens-connection" aria-label="Eve Lens workspace">
        <h1>Eve Lens</h1>
        <Notice
          variant="blocked"
          urgent
          action={
            <Button onClick={() => setAttempt((value) => value + 1)}>
              Retry connection
            </Button>
          }
        >
          {error}
        </Notice>
      </main>
    );
  if (inventory && !inventory.agents.length)
    return (
      <main className="eve-lens-empty-workspace">
        <h1>Eve Lens</h1>
        <TraceEmptyState
          action={
            <a href={agentSetupUrl} target="_blank" rel="noopener noreferrer">
              Eve setup guide <span aria-hidden="true">↗</span>
            </a>
          }
        >
          <span className="eve-lens-empty-title">No agents in workspace</span>
          {inventory.projectPath && <code>{inventory.projectPath}</code>}
        </TraceEmptyState>
      </main>
    );
  return (
    <HomePage
      key={inventory ? "connected" : "connecting"}
      initialHome
      workspaceLoading={!inventory}
      startupTrace={startupTrace}
      restoringChat={!inventory && hasSavedChatAddress(browser)}
      browser={inventory ? browser : undefined}
      persistenceScope={
        inventory?.workspaceId
          ? `${inventory.workspaceId}:project-bar`
          : undefined
      }
      agents={agents}
      tracePresentation="tab"
      dataSource={inventory ? client : undefined}
      theme={theme}
      onThemeChange={chooseTheme}
    />
  );
}
