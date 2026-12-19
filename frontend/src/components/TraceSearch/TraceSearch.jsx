import { Notice } from "../Notice/Notice";
import React, { useId, useRef } from "react";
import { Autocomplete } from "@base-ui/react/autocomplete";
import { Tooltip } from "../Tooltip/Tooltip";
import { IconButton } from "../IconButton/IconButton";
import { OverlayPortal } from "../overlayTheme";
import { classes } from "../presentation";
import { CloseIcon, SearchIcon } from "../icons";

export function TraceSearch({
  value = "",
  onValueChange,
  onCommit,
  tokens = [],
  onRemoveToken,
  suggestions = [],
  recentQueries = [],
  error,
  label = "Search traces",
  disabled = false,
  defaultOpen = false,
  open,
  onOpenChange,
  className,
  style,
  inputProps = {},
}) {
  const id = useId();
  const field = useRef(null);
  const actions = useRef(null);
  const showTokens =
    !error &&
    !disabled &&
    !!onRemoveToken &&
    tokens.some(({ field }) => field !== "text");
  const draft = value.trim().toLowerCase();
  const recent = recentQueries.includes(value)
    ? recentQueries
    : recentQueries.filter((query) => query.toLowerCase().includes(draft));
  const groups = [
    { label: "Recent queries", items: recent.map((query) => ({ query })) },
    {
      label: "Suggestions",
      items: suggestions.filter(({ query }) => !recent.includes(query)),
    },
  ].filter(({ items }) => items.length > 0);
  return (
    <form
      ref={field}
      className={classes("eve-lens-trace-search eve-lens-field", className)}
      style={style}
      role="search"
      aria-label={label}
      onSubmit={(event) => {
        event.preventDefault();
        onCommit?.(value);
        actions.current?.close();
      }}
    >
      <Autocomplete.Root
        defaultOpen={defaultOpen}
        open={open}
        onOpenChange={onOpenChange}
        actionsRef={actions}
        value={value}
        onValueChange={(next, details) => {
          onValueChange(next, details);
          if (!details.isCanceled && details.reason === "item-press") {
            onCommit?.(next);
          }
        }}
        items={groups}
        itemToStringValue={(item) => item.query}
        mode="none"
        openOnInputClick
        disabled={disabled}
      >
        <div
          className="eve-lens-trace-search-input"
          data-tokenized={showTokens || undefined}
        >
          <SearchIcon
            className="eve-lens-trace-search-icon"
            aria-hidden="true"
            focusable="false"
          />
          <Autocomplete.Input
            {...inputProps}
            id={id}
            className={classes("eve-lens-input", inputProps.className)}
            placeholder={inputProps.placeholder ?? "Search traces..."}
            aria-label={label}
            aria-invalid={!!error}
            aria-describedby={
              [error && `${id}-error`, inputProps["aria-describedby"]]
                .filter(Boolean)
                .join(" ") || undefined
            }
            maxLength={2000}
          />
          {showTokens && (
            <div className="eve-lens-trace-search-tokens">
              {tokens.map((token) =>
                token.field === "text" ? (
                  <span key={token.start} aria-hidden="true">
                    {token.raw}
                  </span>
                ) : (
                  <span className="eve-lens-trace-search-token" key={token.start}>
                    <Tooltip>
                      <Tooltip.Trigger
                        render={<label htmlFor={id} aria-hidden="true" />}
                      >
                        {token.raw}
                      </Tooltip.Trigger>
                      <Tooltip.Content>{token.raw}</Tooltip.Content>
                    </Tooltip>
                    <IconButton
                      label={`Remove ${token.raw} filter`}
                      tooltip="Remove filter"
                      variant="ghost"
                      size="small"
                      onClick={(event) => {
                        if (event.detail === 0)
                          event.currentTarget.form?.elements
                            .namedItem(id)
                            ?.focus();
                        onRemoveToken(token);
                      }}
                    >
                      <CloseIcon focusable="false" />
                    </IconButton>
                  </span>
                ),
              )}
            </div>
          )}
          <Autocomplete.Clear
            className="eve-lens-trace-search-clear"
            render={<IconButton label="Clear search" size="small" />}
            tabIndex={0}
          >
            <CloseIcon focusable="false" />
          </Autocomplete.Clear>
        </div>
        <OverlayPortal portal={Autocomplete.Portal}>
          <Autocomplete.Positioner
            anchor={field}
            className="eve-lens-positioner"
            sideOffset={4}
            align="start"
          >
            <Autocomplete.Popup className="eve-lens-popup eve-lens-trace-search-popup">
              <Autocomplete.List aria-label="Search suggestions">
                {groups.map(({ label, items }) => (
                  <Autocomplete.Group key={label} items={items}>
                    <Autocomplete.GroupLabel className="eve-lens-trace-search-heading">
                      {label}
                    </Autocomplete.GroupLabel>
                    <Autocomplete.Collection>
                      {(item) => (
                        <Autocomplete.Item
                          key={item.query}
                          value={item}
                          className="eve-lens-trace-search-item"
                        >
                          {item.query}
                        </Autocomplete.Item>
                      )}
                    </Autocomplete.Collection>
                  </Autocomplete.Group>
                ))}
              </Autocomplete.List>
              <Autocomplete.Empty className="eve-lens-help">
                Keep typing, or press Enter to search.
              </Autocomplete.Empty>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </OverlayPortal>
      </Autocomplete.Root>
      <button type="submit" hidden>
        Search
      </button>
      <div className="eve-lens-feedback-slot">
        {error && (
          <Notice variant="inline" aria-live="polite" id={`${id}-error`}>
            {error}
          </Notice>
        )}
      </div>
    </form>
  );
}
