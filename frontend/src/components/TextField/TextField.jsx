import { Notice } from "../Notice/Notice";
import React from "react";
import { Field } from "@base-ui/react/field";
import { Input } from "@base-ui/react/input";
import { classes } from "../presentation";

export function TextField(fieldProps) {
  const { label, description, error, className, ...props } = fieldProps;
  return (
    <Field.Root
      className="eve-lens-field"
      invalid={!!error}
      disabled={props.disabled}
    >
      <Field.Label className="eve-lens-label">{label}</Field.Label>
      <Input {...props} className={classes("eve-lens-input", className)} />
      {description && (
        <Field.Description className="eve-lens-help">
          {description}
        </Field.Description>
      )}
      {"error" in fieldProps && (
        <div className="eve-lens-feedback-slot">
          {error && (
            <Field.Error match render={<Notice variant="inline" />}>
              {error}
            </Field.Error>
          )}
        </div>
      )}
    </Field.Root>
  );
}
