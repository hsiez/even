import { LoadingState } from "./LoadingState";

export default {
  title: "Primitives/LoadingState",
  component: LoadingState,
};

export const Inline = { args: { label: "Loading…" } };
export const Table = {
  args: { label: "Loading results…", appearance: "table" },
};
export const Outline = {
  args: { label: "Loading execution path…", appearance: "rows" },
};
export const Code = { args: { label: "Loading span…", appearance: "code" } };
export const Composer = {
  args: { label: "Loading conversation…", appearance: "composer" },
};
