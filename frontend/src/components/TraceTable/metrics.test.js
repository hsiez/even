import { test, expect } from "vitest";
import { metricValue } from "./metrics";

test("distinguishes missing usage, valid zero, and partial totals without combining input and output", () => {
  const trace = {
    inputTokens: 1200,
    outputTokens: 0,
    costUsd: 0,
    stepCount: 3,
    usageCoverage: { inputTokens: 2, outputTokens: 3, costUsd: 0 },
  };
  expect(metricValue(trace, "inputTokens")).toMatchObject({ text: "1,200+" });
  expect(metricValue(trace, "inputTokens").label).toContain(
    "2 of 3 recorded steps",
  );
  expect(metricValue(trace, "outputTokens").text).toBe("0");
  expect(metricValue(trace, "costUsd").text).toBe("—");
  expect(
    metricValue({ ...trace, usageCoverage: { costUsd: 3 } }, "costUsd").text,
  ).toBe("$0.00");
  expect(metricValue({ stepCount: 0 }, "stepCount").text).toBe("0");
  expect(metricValue({ inputTokens: -1 }, "inputTokens").text).toBe("—");
  expect(metricValue({ outputTokens: NaN }, "outputTokens").text).toBe("—");
  expect(metricValue({}, "stepCount").text).toBe("—");
});
