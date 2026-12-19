import { useId, type ComponentType } from "react";
import {
  FolderIcon,
  FolderOpenIcon,
} from "../../../frontend/src/components/icons";
import {
  DatabaseCylinder,
  DiagramSurfaceShade,
  project,
  topPlane,
} from "./MachineDiagramSvg";
import { defaultScene, unit } from "./diagramLayout";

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

function LibraryBoxDepth({ library }: { library: "eve" | "eve-lens" }) {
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
        className="architecture-details-library-overlap eve-lens-diagram-box eve-lens-diagram-workbench-box"
        role="group"
        aria-label="Eve and Eve Lens overlap"
      >
        <LibraryBoxDepth library="eve" />
        <LibraryBoxDepth library="eve-lens" />
        <span className="architecture-details-library-face" data-library="eve">
          Eve
        </span>
        <span className="architecture-details-library-face" data-library="eve-lens">
          Eve Lens
        </span>
        <span
          className="architecture-details-library-cutout"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

const indexFloorRadius = 6 * unit;
const indexFloorSize = 2 * indexFloorRadius;
const indexFloorCellSize = unit;
const indexFloorCells = indexFloorSize / indexFloorCellSize;
const indexFloorGrid = Array.from({ length: indexFloorCells - 1 }, (_, index) => {
  const line = (index + 1) * indexFloorCellSize;
  return `M 0 ${line} H ${indexFloorSize} M ${line} 0 V ${indexFloorSize}`;
}).join(" ");

function IndexDiagram() {
  const floorGlow = useId();
  const box = defaultScene.boxes.index;
  const floorX = box.x + box.width / 2;
  const floorY = box.y + box.depth / 2;
  const [centerX, rimY] = project(floorX, floorY, box.height);
  const width = 120;
  const height = (width * 184) / 360;
  const tiers = [0, 1, 2];
  const tierHeight = box.height / tiers.length;
  const tierBox = { ...box, height: tierHeight };

  return (
    <svg
      className="eve-lens-diagram architecture-details-scene"
      viewBox={`${centerX - width + unit} ${rimY - height * 0.38} ${width} ${height + unit}`}
      aria-hidden="true"
    >
      <g
        transform={`translate(${centerX} ${rimY}) scale(1.32 0.68) translate(${-centerX} ${-rimY})`}
      >
        <g
          transform={topPlane(
            floorX - indexFloorRadius,
            floorY - indexFloorRadius,
            0,
          )}
        >
          <defs>
            <radialGradient
              id={floorGlow}
              className="architecture-details-index-glow"
              gradientUnits="userSpaceOnUse"
              cx={indexFloorRadius}
              cy={indexFloorRadius}
              r={indexFloorRadius}
            >
              <stop offset="15%" stopOpacity={0.8} />
              <stop offset="60%" stopOpacity={0.28} />
              <stop offset="100%" stopOpacity={0} />
            </radialGradient>
          </defs>
          <circle
            cx={indexFloorRadius}
            cy={indexFloorRadius}
            r={indexFloorRadius}
            fill={`url(#${floorGlow})`}
            opacity={0.06}
          />
          <path
            d={indexFloorGrid}
            fill="none"
            stroke={`url(#${floorGlow})`}
          />
        </g>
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
    title: "Built on EVE",
    description:
      "Eve Lens leverages Eve’s libraries, such as the trace reader and agent client.",
    Diagram: ReuseDiagram,
  },
  {
    title: "Agent discovery",
    description:
      "Eve Lens finds agents in your Eve project and makes them accessible through the UI.",
    Diagram: DiscoveryDiagram,
  },
  {
    title: "Investigate thru traces",
    description:
      "Eve Lens indexes local trace files in SQLite, making them searchable and organized.",
    Diagram: IndexDiagram,
  },
];

export function ArchitectureDetails({
  entries = architectureDetails,
  heading = "Built on Eve",
  hideHeading = false,
}: {
  entries?: readonly ArchitectureDetail[];
  heading?: string;
  hideHeading?: boolean;
}) {
  return (
    <section
      className="architecture-details"
      aria-labelledby="eve-lens-ecosystem-heading"
    >
      <h2
        className={hideHeading ? "eve-lens-visually-hidden" : undefined}
        id="eve-lens-ecosystem-heading"
      >
        {heading}
      </h2>
      <div
        className="architecture-details-grid"
        role="group"
        aria-label="Architecture cards"
        tabIndex={0}
      >
        {entries.map(({ title, description, Diagram, orientation }) => (
          <figure key={title}>
            <Diagram orientation={orientation} />
            <figcaption>
              <h3>{title}</h3>
              {description && (
                <p>{description.replace(/\s+(?=\S+\s*$)/u, "\u00a0")}</p>
              )}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
