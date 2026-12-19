import React from "react";
import {
  ArchitectureDetails,
  architectureDetails,
  DiscoveryDiagram,
} from "../../../../website/app/components/ArchitectureDetails";
import "../../../../website/app/demo.css";
import "../../../../website/app/architecture-details.css";
import "./architectureDetails.css";

export default {
  title: "Marketing/Architecture Details",
  component: ArchitectureDetails,
  decorators: [
    (Story) => (
      <div className="eve-lens-site architecture-details-preview">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: "fullscreen" },
  tags: ["!autodocs"],
};

export const Overview = {};
export const CardRow = { args: { hideHeading: true } };
export const AgentDiscovery = {
  args: { entries: architectureDetails.slice(1, 2) },
};
export const FileTreeAngles = {
  args: {
    heading: "File tree angles",
    entries: [
      {
        title: "Reference tilt",
        Diagram: DiscoveryDiagram,
        orientation: "reference",
      },
      { title: "Middle tilt", Diagram: DiscoveryDiagram },
      {
        title: "Original 30°",
        Diagram: DiscoveryDiagram,
        orientation: "ground",
      },
    ],
  },
};
export const EveLibraries = {
  args: { entries: architectureDetails.slice(0, 1) },
};
export const TraceIndex = { args: { entries: architectureDetails.slice(2) } };
