import { useId, type ComponentType } from "react";
import {
  FolderIcon,
  FolderOpenIcon,
} from "../../../frontend/src/components/icons";
import {
  DatabaseCylinder,
  DiagramSurfaceShade,
  project,
} from "./MachineDiagramSvg";
import { defaultScene } from "./diagramLayout";

type FileTreeOrientation = "reference" | "ground";

type DiagramProps = { orientation?: FileTreeOrientation };

type ArchitectureDetail = DiagramProps & {
  title: string;
  description?: string;
  Diagram: ComponentType<DiagramProps>;
};

function DiagramItem({
  name,
  Icon,
  highlighted,
}: {
  name: string;
  Icon: typeof FolderIcon;
  highlighted?: boolean;
}) {
  return (
    <span
      className="architecture-details-item"
      data-highlighted={highlighted || undefined}
    >
      <Icon aria-hidden="true" />
      {name}
    </span>
  );
}

export function DiscoveryDiagram({ orientation }: DiagramProps) {
  const shade = useId();
  return (
    <div
      className="architecture-details-plane architecture-details-tree"
      data-orientation={orientation}
    >
      <div className="architecture-details-tree-frame">
        <svg className="architecture-details-tree-shade" aria-hidden="true">
          <defs>
            <DiagramSurfaceShade id={shade} />
          </defs>
          <rect width="100%" height="100%" fill={`url(#${shade})`} />
        </svg>
        <ul aria-label="Example agent folders" role="list">
          <li>
            <DiagramItem name="agents/" Icon={FolderOpenIcon} />
            <ul role="list">
              <li>
                <DiagramItem name="support/" Icon={FolderOpenIcon} highlighted />
                <ul role="list">
                  <li>
                    <DiagramItem name="agent/" Icon={FolderIcon} />
                  </li>
                </ul>
              </li>
              <li>
                <DiagramItem name="research/" Icon={FolderIcon} highlighted />
              </li>
            </ul>
          </li>
        </ul>
      </div>
    </div>
  );
}

function LibraryBoxDepth({ library }: { library: "eve" | "reader" }) {
  const shade = useId();
  return (
    <span
      className="architecture-details-library-depth"
      data-library={library}
      aria-hidden="true"
    >
      <svg className="architecture-details-library-front">
        <defs>
          <DiagramSurfaceShade id={shade} />
        </defs>
        <rect width="100%" height="100%" fill={`url(#${shade})`} />
      </svg>
    </span>
  );
}

function ReuseDiagram() {
  return (
    <div className="architecture-details-plane architecture-details-libraries">
      <div
        className="architecture-details-library-overlap reader-diagram-box reader-diagram-even-box"
        role="group"
        aria-label="Eve and eve-reader overlap"
      >
        <LibraryBoxDepth library="eve" />
        <LibraryBoxDepth library="reader" />
        <span className="architecture-details-library-face" data-library="eve">
          Eve
        </span>
        <span className="architecture-details-library-face" data-library="reader">
          eve-reader
        </span>
        <span
          className="architecture-details-library-cutout"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

function IndexDiagram() {
  const box = defaultScene.boxes.index;
  const [centerX, rimY] = project(
    box.x + box.width / 2,
    box.y + box.depth / 2,
    box.height,
  );
  const width = 120;
  const height = (width * 184) / 360;
  const tiers = [0, 1, 2];
  const tierHeight = box.height / tiers.length;
  const tierBox = { ...box, height: tierHeight };

  return (
    <svg
      className="reader-diagram architecture-details-scene"
      viewBox={`${centerX - width + 8} ${rimY - height * 0.38} ${width} ${height}`}
      aria-hidden="true"
    >
      <g
        transform={`translate(${centerX} ${rimY}) scale(1.32 0.68) translate(${-centerX} ${-rimY})`}
      >
        {tiers.map((tier) => (
          <g key={tier} transform={`translate(0 ${-tier * tierHeight})`}>
            <DatabaseCylinder box={tierBox} shadeEnd="60%" />
          </g>
        ))}
      </g>
    </svg>
  );
}

export const architectureDetails: readonly ArchitectureDetail[] = [
  {
    title: "Agent discovery",
    description:
      "eve-reader finds the agents in your project and lists them in the agent picker.",
    Diagram: DiscoveryDiagram,
  },
  {
    title: "Built with Eve’s libraries",
    description:
      "Eve’s client powers chat. Eve’s trace reader loads the span tree.",
    Diagram: ReuseDiagram,
  },
  {
    title: "Search local traces",
    description:
      "eve-reader indexes local trace files in SQLite. Open a match to load the full trace from disk.",
    Diagram: IndexDiagram,
  },
];

export function ArchitectureDetails({
  entries = architectureDetails,
  heading = "Built on Eve",
}: {
  entries?: readonly ArchitectureDetail[];
  heading?: string;
}) {
  return (
    <section
      className="architecture-details"
      aria-labelledby="reader-ecosystem-heading"
    >
      <h2 id="reader-ecosystem-heading">{heading}</h2>
      <div className="architecture-details-grid">
        {entries.map(({ title, description, Diagram, orientation }) => (
          <figure key={title}>
            <Diagram orientation={orientation} />
            <figcaption>
              <h3>{title}</h3>
              {description && <p>{description}</p>}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
