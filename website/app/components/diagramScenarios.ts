export type DiagramNode = "browser" | "server" | "files" | "index" | "runtime";
export type DiagramConnector =
  "browser" | "runtime" | "files" | "index" | "recording";

type Toast = { anchor: DiagramNode; text: string };

export type DiagramCallout = Toast & {
  kind: "message" | "toast";
  fold?: boolean;
};

type PulseSegment = { link: DiagramConnector; reverse?: boolean };

type Pulse = {
  route: [PulseSegment, ...PulseSegment[]];
  arrival: Toast;
};

export type DiagramBeat = {
  duration?: number;
  pulse?: Pulse;
  callout?: DiagramCallout;
  recordTrace?: boolean;
  readTrace?: boolean;
  announcement?: string;
};

export type DiagramScenario = "message" | "trace";
type Scenario = { label: string; beats: [DiagramBeat, ...DiagramBeat[]] };

const message: DiagramCallout = {
  anchor: "browser",
  kind: "message",
  text: "Agent, check my schedule",
};

const indexTrace: Pulse = {
  route: [{ link: "files", reverse: true }, { link: "index" }],
  arrival: { anchor: "index", text: "Trace indexed on refresh" },
};

export const diagramScenarios: Record<DiagramScenario, Scenario> = {
  message: {
    label: "Send a message",
    beats: [
      {
        duration: 1100,
        callout: message,
        announcement: message.text,
      },
      {
        duration: 1775,
        callout: { ...message, fold: true },
        pulse: {
          route: [{ link: "browser" }],
          arrival: { anchor: "server", text: "Forwarding prompt to Eve…" },
        },
        announcement: "Polka forwards the prompt to the Eve runtime.",
      },
      {
        duration: 1350,
        pulse: {
          route: [{ link: "runtime" }],
          arrival: { anchor: "runtime", text: "Agent run complete" },
        },
        announcement: "The Eve agent finished the run and produced a reply.",
      },
      {
        duration: 1450,
        pulse: {
          route: [{ link: "recording" }],
          arrival: { anchor: "files", text: "New trace saved to disk" },
        },
        recordTrace: true,
        announcement: "Eve recorded a new trace on disk.",
      },
      {
        pulse: indexTrace,
        announcement:
          "Even added the new trace to SQLite when the trace list refreshed.",
      },
    ],
  },
  trace: {
    label: "View a trace",
    beats: [
      {
        duration: 1250,
        pulse: {
          route: [{ link: "browser" }],
          arrival: { anchor: "server", text: "Refreshing trace index…" },
        },
        announcement: "Even checks the trace files for changes.",
      },
      {
        duration: 1450,
        pulse: {
          route: indexTrace.route,
          arrival: { anchor: "index", text: "Trace index refreshed" },
        },
        announcement: "Even refreshed the SQLite index.",
      },
      {
        duration: 1700,
        pulse: {
          route: [{ link: "browser" }, { link: "files" }],
          arrival: { anchor: "files", text: "Opening trace files…" },
        },
        readTrace: true,
        announcement: "Even reads the full trace from its original files.",
      },
      {
        pulse: {
          route: [
            { link: "files", reverse: true },
            { link: "browser", reverse: true },
          ],
          arrival: { anchor: "browser", text: "Trace ready to inspect" },
        },
        announcement: "The trace is open in Even.",
      },
    ],
  },
};
