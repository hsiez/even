import React from "react";
import { TraceHeader } from "./TraceHeader";
import { tracePageTrace } from "../../test/traceViewerFixtures";

export default { title: "Trace viewer/TraceHeader", component: TraceHeader };

export const RecordedError = { args: { trace: tracePageTrace } };
