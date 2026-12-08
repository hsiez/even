"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { Button } from "even-ui/components/Button";
import { Tabs } from "even-ui/components/Tabs";
import {
  diagramScenarios,
  type DiagramBeat,
  type DiagramNode,
  type DiagramScenario,
  type DiagramToast,
} from "./diagramScenarios";
import {
  defaultRoutes,
  defaultScene,
  unit,
  type Box,
  type Point,
} from "./diagramLayout";
import { MachineDiagramSvg, project, viewBox } from "./MachineDiagramSvg";

const {
  browser,
  server,
  runtime,
  files,
  index: searchIndex,
} = defaultScene.boxes;

const [browserCenterX] = project(
  browser.x + browser.width / 2,
  browser.y + browser.depth,
);
const [, browserCalloutY] = project(
  browser.x,
  browser.y,
  browser.height + 2 * unit,
);
const calloutAnchors: Record<DiagramNode, Point> = {
  browser: [browserCenterX, browserCalloutY],
  server: aboveBox(server),
  runtime: aboveBox(runtime),
  files: aboveBox(files),
  index: aboveBox(searchIndex),
};

type Playback = {
  scenario: DiagramScenario;
  beat: number;
  replay: number;
  automatic?: boolean;
};

const toastReadTime = 1400;

function aboveBox({ x, y, width, depth, height }: Box): Point {
  const [centerX] = project(x + width / 2, y + depth / 2);
  const [, top] = project(x, y, height + 2 * unit);
  return [centerX, top];
}

function Toast({
  anchor,
  text,
  onShow,
  onSettled,
}: DiagramToast & { onShow?: () => void; onSettled: () => void }) {
  const [x, y] = calloutAnchors[anchor];
  return (
    <div
      className="reader-diagram-callout-anchor"
      data-anchor={anchor}
      style={{
        insetInlineStart: `${((x - viewBox.x) / viewBox.width) * 100}%`,
        insetBlockStart: `${((y - viewBox.y) / viewBox.height) * 100}%`,
      }}
    >
      <span
        className="reader-diagram-callout"
        onAnimationStart={onShow}
        onAnimationEnd={onSettled}
      >
        {text}
      </span>
    </div>
  );
}

function MachineIllustration({
  playback,
  beat,
  onToastSettled,
}: {
  playback?: Playback;
  beat?: DiagramBeat;
  onToastSettled: () => void;
}) {
  const [shownToastBeatKey, setShownToastBeatKey] = useState<string>();
  const beatKey = playback && `${playback.replay}-${playback.beat}`;
  const browserChat =
    playback?.scenario === "message"
      ? playback.beat === 0
        ? "composing"
        : "sent"
      : undefined;
  const pulse = beat?.pulse;
  const toast = beat?.toast ?? pulse?.toast;
  const highlight =
    beat?.highlight ??
    (pulse && shownToastBeatKey === beatKey ? pulse.toast.anchor : undefined);
  const pulsePath = pulse?.route
    .map(({ link, reverse }, index) => {
      const connector = defaultRoutes.connectors.get(link);
      const path = reverse ? connector?.reverse : connector?.forward;
      return index === 0 ? path : path?.replace(/^M /, "L ");
    })
    .join(" ");

  return (
    <figure className="reader-machine">
      <div
        className="reader-diagram-stage"
        style={
          pulse &&
          ({ "--reader-pulse-segments": pulse.route.length } as CSSProperties)
        }
      >
        <MachineDiagramSvg
          beat={beat}
          beatKey={beatKey}
          browserChat={browserChat}
          pulsePath={pulsePath}
          highlight={highlight}
        />
        {toast && (
          <Toast
            key={beatKey}
            {...toast}
            onShow={pulse ? () => setShownToastBeatKey(beatKey) : undefined}
            onSettled={onToastSettled}
          />
        )}
      </div>
    </figure>
  );
}

export function LocalMachineDiagram() {
  const [playback, setPlayback] = useState<Playback>();
  const [settledToast, setSettledToast] = useState<Playback>();
  const [loopMessage, setLoopMessage] = useState(true);
  const scenario = playback?.scenario ?? "message";
  const { beats } = diagramScenarios[scenario];
  const beat = playback && beats[playback.beat];
  const atEnd = playback?.beat === beats.length - 1;
  const repeat = atEnd && scenario === "message" && loopMessage;
  const toastSettled = playback !== undefined && settledToast === playback;
  const duration = toastSettled ? toastReadTime : beat?.duration;

  useEffect(() => {
    if (!playback || !duration || (atEnd && !repeat)) return;
    const timeout = window.setTimeout(() => {
      setPlayback((current) => {
        if (current !== playback) return current;
        return repeat
          ? { ...current, beat: 0, replay: current.replay + 1, automatic: true }
          : { ...current, beat: current.beat + 1 };
      });
    }, duration);
    return () => window.clearTimeout(timeout);
  }, [atEnd, duration, playback, repeat]);

  function play(scenario: DiagramScenario) {
    setPlayback((current) => ({
      scenario,
      beat: 0,
      replay: (current?.replay ?? 0) + 1,
    }));
  }

  return (
    <Tabs
      className="reader-machine-scenarios"
      value={scenario}
      onValueChange={play}
    >
      <div className="reader-machine-controls">
        <Tabs.List label="Diagram actions" activateOnFocus={false}>
          {Object.entries(diagramScenarios).map(([id, { label }]) => (
            <Tabs.Trigger
              className="reader-machine-tab"
              key={id}
              value={id}
              onClick={scenario === id ? () => play(scenario) : undefined}
            >
              {label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {scenario === "message" && (
          <Button
            size="compact"
            variant={loopMessage ? "primary" : "secondary"}
            aria-pressed={loopMessage}
            onClick={() => setLoopMessage((enabled) => !enabled)}
          >
            Loop
          </Button>
        )}
      </div>
      {Object.keys(diagramScenarios).map((id) => (
        <Tabs.Panel className="reader-machine-panel" key={id} value={id}>
          {scenario === id && (
            <MachineIllustration
              playback={playback}
              beat={beat}
              onToastSettled={() => setSettledToast(playback)}
            />
          )}
        </Tabs.Panel>
      ))}
      <div className="even-visually-hidden" role="status" aria-atomic="true">
        {playback?.automatic ? undefined : beat?.announcement}
      </div>
    </Tabs>
  );
}
