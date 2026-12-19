"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  messageBeats,
  traceBeats,
  type DiagramBeat,
  type DiagramNode,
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
  beat: number;
  replay: number;
};

const beats = [...messageBeats, ...traceBeats];
const toastReadTime = 1400;
const visibleFraction = 0.25;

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
      className="eve-lens-diagram-callout-anchor"
      data-anchor={anchor}
      style={{
        insetInlineStart: `${((x - viewBox.x) / viewBox.width) * 100}%`,
        insetBlockStart: `${((y - viewBox.y) / viewBox.height) * 100}%`,
      }}
    >
      <span
        className="eve-lens-diagram-callout"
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
    playback && playback.beat < messageBeats.length
      ? playback.beat === 0
        ? "composing"
        : "sent"
      : undefined;
  const pulse = beat?.pulse;
  const toast = beat?.toast ?? pulse?.toast;
  const highlight =
    beat?.highlight ??
    (pulse && shownToastBeatKey === beatKey ? pulse.toast.anchor : undefined);
  const showTraceResult = beat?.showTraceResult && shownToastBeatKey === beatKey;
  const browserSearch =
    playback && playback.beat >= messageBeats.length
      ? (showTraceResult ? "result" : "query")
      : undefined;
  const pulsePath = pulse?.route
    .map(({ link, reverse }, index) => {
      const connector = defaultRoutes.connectors.get(link);
      const path = reverse ? connector?.reverse : connector?.forward;
      return index === 0 ? path : path?.replace(/^M /, "L ");
    })
    .join(" ");

  return (
    <figure className="eve-lens-machine">
      <div
        className="eve-lens-diagram-stage"
        style={
          pulse &&
          ({ "--site-pulse-segments": pulse.route.length } as CSSProperties)
        }
      >
        <MachineDiagramSvg
          beat={beat}
          beatKey={beatKey}
          browserChat={browserChat}
          browserSearch={browserSearch}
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
  const diagram = useRef<HTMLDivElement>(null);
  const [playback, setPlayback] = useState<Playback>();
  const [settledToast, setSettledToast] = useState<Playback>();
  const beat = playback && beats[playback.beat];
  const atEnd = playback?.beat === beats.length - 1;
  const toastSettled = playback !== undefined && settledToast === playback;
  const duration = toastSettled ? toastReadTime : beat?.duration;

  useEffect(() => {
    const element = diagram.current;
    if (!element) return;

    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    let inView = false;

    function syncPlayback() {
      const shouldPlay =
        inView &&
        !motionPreference.matches &&
        document.visibilityState === "visible";
      setPlayback((current) =>
        shouldPlay ? (current ?? { beat: 0, replay: 0 }) : undefined,
      );
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.intersectionRatio >= visibleFraction;
        syncPlayback();
      },
      { threshold: visibleFraction },
    );
    observer.observe(element);
    motionPreference.addEventListener("change", syncPlayback);
    document.addEventListener("visibilitychange", syncPlayback);

    return () => {
      observer.disconnect();
      motionPreference.removeEventListener("change", syncPlayback);
      document.removeEventListener("visibilitychange", syncPlayback);
    };
  }, []);

  useEffect(() => {
    if (!playback || !duration) return;
    const timeout = window.setTimeout(() => {
      setPlayback((current) => {
        if (current !== playback) return current;
        return atEnd
          ? { beat: 0, replay: current.replay + 1 }
          : { ...current, beat: current.beat + 1 };
      });
    }, duration);
    return () => window.clearTimeout(timeout);
  }, [atEnd, duration, playback]);

  return (
    <div ref={diagram}>
      <MachineIllustration
        key={playback ? "playing" : "stopped"}
        playback={playback}
        beat={beat}
        onToastSettled={() => setSettledToast(playback)}
      />
    </div>
  );
}
