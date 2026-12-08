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
  announcement?: string;
};

export const traceQuery = "schedule";

export const messageBeats: DiagramBeat[] = [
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
];

export const traceBeats: DiagramBeat[] = [
  {
    highlight: "browser",
    toast: { anchor: "browser", text: "Search traces" },
    announcement: `Search traces for ${traceQuery}.`,
  },
  {
    pulse: {
      route: [{ link: "browser" }],
      toast: { anchor: "server", text: "Searching traces…" },
    },
    announcement: "The browser sends the query to Polka.",
  },
  {
    pulse: {
      route: [{ link: "files" }],
      toast: { anchor: "files", text: "Checking for new traces…" },
    },
    readTrace: true,
    announcement: "Even picks up the trace just saved to disk.",
  },
  {
    pulse: {
      route: [{ link: "files", reverse: true }, { link: "index" }],
      toast: { anchor: "index", text: "Indexing new trace…" },
    },
    announcement: "Even indexes the new run and searches SQLite for matches.",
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
    announcement: "The trace from the chat run appears in the search results.",
  },
];
