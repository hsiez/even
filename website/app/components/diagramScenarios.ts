export type DiagramNode = "browser" | "server" | "files" | "index" | "runtime";
export type DiagramConnector =
  "browser" | "runtime" | "files" | "index" | "recording";

export type DiagramToast = { anchor: DiagramNode; text: string };

type PulseSegment = { link: DiagramConnector; reverse?: boolean };

type Pulse = {
  route: [PulseSegment, ...PulseSegment[]];
  toast: DiagramToast;
};

export type DiagramBeat = {
  duration?: number;
  highlight?: DiagramNode;
  toast?: DiagramToast;
  pulse?: Pulse;
  recordTrace?: boolean;
  readTrace?: boolean;
  announcement?: string;
};

export type DiagramScenario = "message" | "trace";
type Scenario = { label: string; beats: [DiagramBeat, ...DiagramBeat[]] };

const indexTrace: Pulse = {
  route: [{ link: "files", reverse: true }, { link: "index" }],
  toast: { anchor: "index", text: "Trace indexed on refresh" },
};

export const diagramScenarios: Record<DiagramScenario, Scenario> = {
  message: {
    label: "Send a message",
    beats: [
      {
        duration: 350,
        highlight: "browser",
        announcement: "Agent, check my schedule",
      },
      {
        duration: 300,
        highlight: "browser",
        announcement: "Message sent.",
      },
      {
        highlight: "browser",
        toast: { anchor: "browser", text: "Agent triggered" },
        announcement: "Agent triggered.",
      },
      {
        pulse: {
          route: [{ link: "browser" }],
          toast: { anchor: "server", text: "Forwarding prompt to Eve…" },
        },
        announcement: "Polka forwards the prompt to the Eve runtime.",
      },
      {
        pulse: {
          route: [{ link: "runtime" }],
          toast: { anchor: "runtime", text: "Agent run complete" },
        },
        announcement: "The Eve agent finished the run and produced a reply.",
      },
      {
        pulse: {
          route: [{ link: "recording" }],
          toast: { anchor: "files", text: "New trace saved to disk" },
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
        pulse: {
          route: [{ link: "browser" }],
          toast: { anchor: "server", text: "Refreshing trace index…" },
        },
        announcement: "Even checks the trace files for changes.",
      },
      {
        pulse: {
          route: indexTrace.route,
          toast: { anchor: "index", text: "Trace index refreshed" },
        },
        announcement: "Even refreshed the SQLite index.",
      },
      {
        pulse: {
          route: [{ link: "browser" }, { link: "files" }],
          toast: { anchor: "files", text: "Opening trace files…" },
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
          toast: { anchor: "browser", text: "Trace ready to inspect" },
        },
        announcement: "The trace is open in Even.",
      },
    ],
  },
};
