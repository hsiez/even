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
  navigation = "sidebar",
  browser,
}) {
  const [connection, setConnection] = useState({});
  const [attempt, setAttempt] = useState(0);
  const [linkedTrace, setLinkedTrace] = useState(() =>
    readLinkedTrace(browser),
  );
  const [theme, setTheme] = useState(
    () => document.documentElement.dataset.evenTheme ?? "dark",
  );
  const client = useMemo(() => clientFactory(), [clientFactory]);
  const current =
    connection.client === client &&
    connection.attempt === attempt &&
    connection.initialize === initialize;
  const { authenticated, inventory, error } = current ? connection : {};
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
    document.documentElement.dataset.evenTheme = nextTheme;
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
      <main className="even-connection" aria-label="Even workspace">
        <h1>Even</h1>
        <Notice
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
      <main className="even-connection">
        <h1>Even</h1>
        <Notice>No agents were found in this project.</Notice>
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
          ? `${inventory.workspaceId}:${navigation}`
          : undefined
      }
      workspaceName={
        navigation === "project-bar" ? "Local project" : "Local workspace"
      }
      agents={inventory?.agents.map((agent) => ({
        ...agent,
        name:
          agent.id === "root" && (!agent.name || agent.name === "root")
            ? "Root agent"
            : (agent.name ?? agent.id),
      }))}
      initialAgentId={
        navigation === "project-bar"
          ? ""
          : (inventory?.agents[0]?.id ?? startupTrace?.route.agent)
      }
      allowAllAgents={navigation === "project-bar"}
      navigation={navigation}
      tracePresentation={navigation === "project-bar" ? "tab" : "inspector"}
      dataSource={inventory ? client : undefined}
      theme={theme}
      onThemeChange={chooseTheme}
    />
  );
}
