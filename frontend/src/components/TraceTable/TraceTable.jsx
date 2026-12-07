import "../components.css";
import React, { useId, useRef } from "react";
import { Timestamp } from "../Timestamp/Timestamp";
import { Tooltip } from "../Tooltip/Tooltip";
import { Duration } from "../Duration/Duration";
import { TraceStatus } from "../TraceStatus/TraceStatus";
import { Button } from "../Button/Button";
import { traceTimeline } from "./timeline";
import { useColumnWidths } from "./useColumnWidths";
import { ColumnResizeHandle } from "./ColumnResizeHandle";
import { CellOverflow } from "./CellOverflow";
import { metricValue, traceAgentName, traceSessionValue } from "./metrics";
export function TraceTable({
  traces,
  reloads = [],
  selectedTraceId,
  selectedOperationRef,
  scrollRef,
  onScroll,
  onSelectTrace,
  renderOperationDetail,
  sort = { key: "startedAt", direction: "descending" },
  onSortChange,
  columnWidths,
  defaultColumnWidths,
  onColumnWidthsChange,
  appearance = "default",
  density = "comfortable",
  typography = "mixed",
  "aria-label": regionLabel = "Recorded trace results",
}) {
  const tableId = useId();
  const tableRef = useRef(null);
  const { columns, resize, tableWidth } = useColumnWidths({
    tableRef,
    columnWidths,
    defaultColumnWidths,
    onColumnWidthsChange,
  });
  return (
    <div
      ref={scrollRef}
      onScroll={onScroll}
      className="even-table-scroll"
      tabIndex={0}
      role="region"
      aria-label={regionLabel}
    >
      <table
        ref={tableRef}
        id={tableId}
        className="even-table even-trace-table"
        data-appearance={appearance}
        data-density={density}
        data-typography={typography}
        style={{ width: tableWidth }}
      >
        <caption>
          Recorded traces
          {reloads.length > 0 &&
            sort.key !== "startedAt" &&
            " · Reload markers appear when sorted by Time"}
        </caption>
        <colgroup>
          {columns.map((column) => (
            <col key={column.id} style={{ width: column.cssWidth }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {columns.map((column, index) => (
              <th
                key={column.id}
                data-column-id={column.id}
                data-resizable={index < columns.length - 1 || undefined}
                scope="col"
                aria-labelledby={`${tableId}-${column.id}-label`}
                aria-sort={
                  column.sortable && sort.key === column.id
                    ? sort.direction
                    : undefined
                }
              >
                <span
                  className="even-trace-header-content"
                  id={`${tableId}-${column.id}-label`}
                >
                  {column.sortable && onSortChange ? (
                    <Button
                      className="even-trace-text-action"
                      variant="ghost"
                      size="compact"
                      onClick={() =>
                        onSortChange({
                          key: column.id,
                          direction:
                            sort.key === column.id &&
                            sort.direction === "descending"
                              ? "ascending"
                              : "descending",
                        })
                      }
                    >
                      <CellOverflow>{column.label}</CellOverflow>
                    </Button>
                  ) : (
                    column.label
                  )}
                </span>
                {index < columns.length - 1 && (
                  <ColumnResizeHandle
                    column={column}
                    tableId={tableId}
                    onResize={(width) => resize(column, width)}
                  />
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {traceTimeline(traces, reloads, sort).map((row) => {
            if (row.kind === "reload")
              return (
                <tr
                  key={`reload-${row.reload.id}`}
                  data-row-kind="reload"
                  data-stripe={row.stripe}
                  className="even-trace-reload"
                >
                  <td colSpan={columns.length}>
                    <div className="even-trace-reload-content">
                      <span>
                        <strong>Agent reloaded</strong>
                        {" · "}
                        <Timestamp value={row.reload.observedAt} />
                      </span>
                    </div>
                  </td>
                </tr>
              );
            const { trace, stripe } = row;
            return (
              <tr
                key={`trace-${trace.traceId}`}
                data-row-kind="trace"
                data-stripe={stripe}
                data-selected={selectedTraceId === trace.traceId || undefined}
                data-has-errors={
                  (Number.isFinite(trace.errorSpanCount) &&
                    trace.errorSpanCount > 0) ||
                  undefined
                }
                onClick={(event) => {
                  if (!event.currentTarget.contains(event.target)) return;
                  if (!event.target.closest("button, a, input, [role=button]"))
                    onSelectTrace?.(trace.traceId);
                }}
              >
                <td data-column-id="startedAt">
                  <CellOverflow>
                    <Timestamp
                      value={trace.startedAt}
                      emphasis={appearance === "quiet" ? "time" : "uniform"}
                      format={appearance === "quiet" ? "compact" : "full"}
                    />
                  </CellOverflow>
                </td>
                <td data-column-id="durationMs">
                  <CellOverflow>
                    <Duration milliseconds={trace.durationMs} />
                  </CellOverflow>
                </td>
                <td data-column-id="agent">
                  <CellOverflow>{traceAgentName(trace)}</CellOverflow>
                </td>
                <td data-column-id="operation" className="even-trace-operation">
                  <Button
                    ref={
                      selectedTraceId === trace.traceId
                        ? selectedOperationRef
                        : undefined
                    }
                    className="even-trace-operation-action"
                    variant="ghost"
                    size="compact"
                    data-has-detail={!!renderOperationDetail || undefined}
                    aria-pressed={selectedTraceId === trace.traceId}
                    onClick={() => onSelectTrace?.(trace.traceId)}
                  >
                    <CellOverflow>{trace.label ?? trace.traceId}</CellOverflow>
                    {renderOperationDetail && (
                      <span
                        className="even-trace-operation-detail"
                        id={`${tableId}-${trace.traceId}-detail`}
                      >
                        {renderOperationDetail(trace)}
                      </span>
                    )}
                  </Button>
                </td>
                <td data-column-id="session">
                  <CellOverflow>
                    {trace.primarySessionId ? (
                      <Tooltip>
                        <Tooltip.Trigger
                          render={
                            <span
                              aria-label={`Session ${trace.primarySessionId}`}
                            />
                          }
                        >
                          {traceSessionValue(trace)}
                        </Tooltip.Trigger>
                        <Tooltip.Content>
                          {trace.primarySessionId}
                        </Tooltip.Content>
                      </Tooltip>
                    ) : (
                      <span aria-label="Owning session not recorded">—</span>
                    )}
                  </CellOverflow>
                </td>
                {["inputTokens", "outputTokens", "costUsd", "stepCount"].map(
                  (field) => {
                    const metric = metricValue(trace, field);
                    return (
                      <td key={field} data-column-id={field}>
                        <CellOverflow>
                          <Tooltip>
                            <Tooltip.Trigger
                              render={<span aria-label={metric.label} />}
                            >
                              {metric.text}
                            </Tooltip.Trigger>
                            <Tooltip.Content>{metric.label}</Tooltip.Content>
                          </Tooltip>
                        </CellOverflow>
                      </td>
                    );
                  },
                )}
                <td className="even-trace-outcome" data-column-id="status">
                  <TraceStatus
                    errorCount={trace.errorSpanCount}
                    mode="errors"
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
