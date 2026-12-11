import { describeSpan } from "../../traces/traceModel";
import {
  AgentIcon,
  ApprovalIcon,
  DelegationIcon,
  MemoryIcon,
  ModelIcon,
  SkillIcon,
  ToolIcon,
  UnknownOperationIcon,
} from "../icons";

const operationIcons = {
  Model: ModelIcon,
  Tool: ToolIcon,
  Skill: SkillIcon,
  Agent: AgentIcon,
  Delegation: DelegationIcon,
  Memory: MemoryIcon,
  Approval: ApprovalIcon,
};

export function getOperationIcon(span, description = describeSpan(span)) {
  if (span.name === "agent.step") return undefined;
  return operationIcons[description.kind] ?? UnknownOperationIcon;
}
