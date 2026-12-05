import React, { useId } from "react";
import { Select as BaseSelect } from "@base-ui/react/select";
import { classes } from "../presentation";
import { Tooltip } from "../Tooltip/Tooltip";

export function Select({
  label,
  options,
  onValueChange,
  id: suppliedId,
  className,
  style,
  hideLabel = false,
  indicator = "▾",
  alignItemWithTrigger = true,
  ...props
}) {
  const generatedId = useId();
  const id = suppliedId ?? generatedId;
  return (
    <div className="even-field">
      <label
        className={classes("even-label", hideLabel && "even-visually-hidden")}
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
          className={classes("even-button even-select-trigger", className)}
          style={style}
        >
          <BaseSelect.Value className="even-select-value" />
          <BaseSelect.Icon className="even-select-indicator" aria-hidden="true">
            {indicator}
          </BaseSelect.Icon>
        </BaseSelect.Trigger>
        <BaseSelect.Portal className="even-overlay-portal">
          <BaseSelect.Positioner
            className="even-positioner"
            alignItemWithTrigger={alignItemWithTrigger}
          >
            <BaseSelect.Popup className="even-popup even-select-popup">
              <BaseSelect.List>
                {options.map((option) => (
                  <BaseSelect.Item
                    className="even-menu-item"
                    key={option.value}
                    value={option.value}
                    disabled={option.disabled}
                  >
                    <Tooltip>
                      <Tooltip.Trigger
                        render={
                          <BaseSelect.ItemText className="even-select-option-label" />
                        }
                      >
                        {option.label}
                      </Tooltip.Trigger>
                      <Tooltip.Content>{option.label}</Tooltip.Content>
                    </Tooltip>
                    <BaseSelect.ItemIndicator aria-hidden="true">
                      ✓
                    </BaseSelect.ItemIndicator>
                  </BaseSelect.Item>
                ))}
              </BaseSelect.List>
            </BaseSelect.Popup>
          </BaseSelect.Positioner>
        </BaseSelect.Portal>
      </BaseSelect.Root>
    </div>
  );
}
