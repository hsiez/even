import React from "react";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { classes } from "../presentation";
import { LightThemeIcon, DarkThemeIcon } from "../icons";
import { Tooltip } from "../Tooltip/Tooltip";

export function ThemeToggle({ className, ...props }) {
  return (
    <RadioGroup
      aria-label="Color theme"
      {...props}
      className={classes("even-theme-toggle", className)}
    >
      <Tooltip>
        <Tooltip.Trigger
          render={
            <Radio.Root
              className="even-theme-option"
              value="light"
              aria-label="Light theme"
            />
          }
        >
          <LightThemeIcon aria-hidden="true" focusable="false" />
        </Tooltip.Trigger>
        <Tooltip.Content>Light theme</Tooltip.Content>
      </Tooltip>
      <Tooltip>
        <Tooltip.Trigger
          render={
            <Radio.Root
              className="even-theme-option"
              value="dark"
              aria-label="Dark theme"
            />
          }
        >
          <DarkThemeIcon aria-hidden="true" focusable="false" />
        </Tooltip.Trigger>
        <Tooltip.Content>Dark theme</Tooltip.Content>
      </Tooltip>
    </RadioGroup>
  );
}
