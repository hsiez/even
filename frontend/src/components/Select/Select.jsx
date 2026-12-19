import React, { useId } from "react";
import { Select as BaseSelect } from "@base-ui/react/select";
import { OverlayPortal } from "../overlayTheme";
import { classes } from "../presentation";

export function Select({
  label,
  options,
  onValueChange,
  id: suppliedId,
  className,
  style,
  hideLabel = false,
  placeholder,
  groupLabel,
  indicator = "▾",
  alignItemWithTrigger = true,
  ...props
}) {
  const generatedId = useId();
  const id = suppliedId ?? generatedId;
  const items = options.map((option) => (
    <BaseSelect.Item
      className="eve-lens-menu-item"
      key={option.value}
      value={option.value}
      disabled={option.disabled}
    >
      <BaseSelect.ItemText className="eve-lens-select-option-label">
        {option.label}
      </BaseSelect.ItemText>
      <BaseSelect.ItemIndicator aria-hidden="true">✓</BaseSelect.ItemIndicator>
    </BaseSelect.Item>
  ));
  return (
    <div className="eve-lens-field">
      <label
        className={classes("eve-lens-label", hideLabel && "eve-lens-visually-hidden")}
        id={`${id}-label`}
        htmlFor={id}
      >
        {label}
      </label>
      <BaseSelect.Root
        {...props}
        items={options}
        onValueChange={(value) => onValueChange?.(value)}
      >
        <BaseSelect.Trigger
          id={id}
          aria-labelledby={`${id}-label`}
          className={classes("eve-lens-button eve-lens-select-trigger", className)}
          style={style}
        >
          <BaseSelect.Value
            className="eve-lens-select-value"
            placeholder={placeholder}
          />
          <BaseSelect.Icon className="eve-lens-select-indicator" aria-hidden="true">
            {indicator}
          </BaseSelect.Icon>
        </BaseSelect.Trigger>
        <OverlayPortal portal={BaseSelect.Portal}>
          <BaseSelect.Positioner
            className="eve-lens-positioner"
            alignItemWithTrigger={alignItemWithTrigger}
          >
            <BaseSelect.Popup className="eve-lens-popup eve-lens-select-popup">
              <BaseSelect.List>
                {groupLabel ? (
                  <BaseSelect.Group>
                    <BaseSelect.GroupLabel className="eve-lens-menu-label">
                      {groupLabel}
                    </BaseSelect.GroupLabel>
                    {items}
                  </BaseSelect.Group>
                ) : (
                  items
                )}
              </BaseSelect.List>
            </BaseSelect.Popup>
          </BaseSelect.Positioner>
        </OverlayPortal>
      </BaseSelect.Root>
    </div>
  );
}
