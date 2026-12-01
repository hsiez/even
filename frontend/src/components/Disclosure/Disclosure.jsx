import React from "react";
import { Collapsible } from "@base-ui/react/collapsible";
import { styledPart } from "../presentation";

const Root = styledPart(Collapsible.Root, "even-disclosure");
const StyledPanel = styledPart(Collapsible.Panel, "even-disclosure-panel");
const StyledTrigger = styledPart(
  Collapsible.Trigger,
  "even-button even-disclosure-trigger",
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
