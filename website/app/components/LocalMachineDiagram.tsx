"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { Tabs } from "even-ui/components/Tabs";
import {
  diagramScenarios,
  type DiagramBeat,
  type DiagramCallout,
  type DiagramNode,
  type DiagramScenario,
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

const [browserCenterX, browserCenterY] = project(
  browser.x + browser.width / 2,
  browser.y + browser.depth,
  browser.height / 2,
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
};

function aboveBox({ x, y, width, depth, height }: Box): Point {
  const [centerX] = project(x + width / 2, y + depth / 2);
  const [, top] = project(x, y, height + 2 * unit);
  return [centerX, top];
}

function Callout({
  anchor,
  kind,
  text,
  fold,
  arrival,
  onShow,
}: DiagramCallout & { arrival?: boolean; onShow?: () => void }) {
  const [x, y] = calloutAnchors[anchor];
  return (
    <div
      className="reader-diagram-callout-anchor"
      data-anchor={anchor}
      style={
        {
          insetInlineStart: `${((x - viewBox.x) / viewBox.width) * 100}%`,
          insetBlockStart: `${((y - viewBox.y) / viewBox.height) * 100}%`,
          "--reader-callout-fold-distance": `${((browserCenterY - browserCalloutY) / viewBox.width) * 100}cqw`,
        } as CSSProperties
      }
    >
      <span
        className="reader-diagram-callout"
        data-kind={kind}
        data-fold={fold || undefined}
        data-arrival={arrival || undefined}
        onAnimationStart={onShow}
      >
        {text}
      </span>
    </div>
  );
}

function MachineIllustration({
  playback,
  beat,
}: {
  playback?: Playback;
  beat?: DiagramBeat;
}) {
  const [arrivedBeatKey, setArrivedBeatKey] = useState<string>();
  const beatKey = playback && `${playback.replay}-${playback.beat}`;
  const callout = beat?.callout;
  const pulse = beat?.pulse;
  const highlight =
    pulse && arrivedBeatKey === beatKey
      ? pulse.arrival.anchor
      : callout && !callout.fold
        ? callout.anchor
        : undefined;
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
        data-fold={callout?.fold || undefined}
        style={
          pulse &&
          ({ "--reader-pulse-segments": pulse.route.length } as CSSProperties)
        }
      >
        <MachineDiagramSvg
          beat={beat}
          beatKey={beatKey}
          pulsePath={pulsePath}
          highlight={highlight}
        />
        {callout && (
          <Callout
            key={`${playback?.replay}-${callout.kind}-${callout.text}`}
            {...callout}
          />
        )}
        {pulse && (
          <Callout
            key={beatKey}
            {...pulse.arrival}
            kind="toast"
            arrival
            onShow={() => setArrivedBeatKey(beatKey)}
          />
        )}
      </div>
    </figure>
  );
}

export function LocalMachineDiagram() {
  const [playback, setPlayback] = useState<Playback>();
  const scenario = playback?.scenario ?? "message";
  const { beats } = diagramScenarios[scenario];
  const beat = playback && beats[playback.beat];
  const duration = beat?.duration;

  useEffect(() => {
    if (!playback || !duration) return;
    const nextBeat = playback.beat + 1;
    if (nextBeat >= beats.length) return;
    const timeout = window.setTimeout(() => {
      setPlayback((current) =>
        current === playback ? { ...current, beat: nextBeat } : current,
      );
    }, duration);
    return () => window.clearTimeout(timeout);
  }, [beats, duration, playback]);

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
      {Object.keys(diagramScenarios).map((id) => (
        <Tabs.Panel className="reader-machine-panel" key={id} value={id}>
          {scenario === id && (
            <MachineIllustration playback={playback} beat={beat} />
          )}
        </Tabs.Panel>
      ))}
      <div className="even-visually-hidden" role="status" aria-atomic="true">
        {beat?.announcement}
      </div>
    </Tabs>
  );
}
