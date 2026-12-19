import React from "react";
import { Collapsible } from "@base-ui/react/collapsible";
import { styledPart } from "../presentation";

const Root = styledPart(Collapsible.Root, "eve-lens-disclosure");
const StyledPanel = styledPart(Collapsible.Panel, "eve-lens-disclosure-panel");
const StyledTrigger = styledPart(
  Collapsible.Trigger,
  "eve-lens-button eve-lens-disclosure-trigger",
);
function Trigger(props) {
  return <StyledTrigger data-disclosure-trigger="" {...props} />;
}
function Panel(props) {
  return <StyledPanel keepMounted {...props} />;
}
export const Disclosure = Object.assign(Root, {
  Trigger,
  Panel,
});
