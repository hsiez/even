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
  showTraceResult?: boolean;
};

export const messageBeats: DiagramBeat[] = [
  {
    duration: 350,
    highlight: "browser",
  },
  {
    duration: 300,
    highlight: "browser",
  },
  {
    highlight: "browser",
    toast: { anchor: "browser", text: "Agent triggered" },
  },
  {
    pulse: {
      route: [{ link: "browser" }],
      toast: { anchor: "server", text: "Forwarding prompt to Eve…" },
    },
  },
  {
    pulse: {
      route: [{ link: "runtime" }],
      toast: { anchor: "runtime", text: "Agent run complete" },
    },
  },
  {
    pulse: {
      route: [{ link: "recording" }],
      toast: { anchor: "files", text: "New trace saved to disk" },
    },
    recordTrace: true,
  },
];

export const traceBeats: DiagramBeat[] = [
  {
    highlight: "browser",
    toast: { anchor: "browser", text: "Search traces" },
  },
  {
    pulse: {
      route: [{ link: "browser" }],
      toast: { anchor: "server", text: "Searching traces…" },
    },
  },
  {
    pulse: {
      route: [{ link: "files" }],
      toast: { anchor: "files", text: "Checking for new traces…" },
    },
    readTrace: true,
  },
  {
    pulse: {
      route: [{ link: "files", reverse: true }, { link: "index" }],
      toast: { anchor: "index", text: "Indexing new trace…" },
    },
  },
  {
    pulse: {
      route: [
        { link: "index", reverse: true },
        { link: "browser", reverse: true },
      ],
      toast: { anchor: "browser", text: "1 trace found" },
    },
    showTraceResult: true,
  },
];
