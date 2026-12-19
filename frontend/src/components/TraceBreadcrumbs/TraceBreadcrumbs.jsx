import React from "react";
import { Button } from "../Button/Button";
import { classes } from "../presentation";

export function TraceBreadcrumbs({
  items = [],
  onNavigate,
  onSelectCurrent,
  className,
  label = "Agent execution ancestry",
  ...props
}) {
  return (
    <nav
      {...props}
      className={classes("eve-lens-trace-breadcrumbs", className)}
      aria-label={label}
    >
      <ol>
        {items.map((item, index) => (
          <li key={item.id}>
            {index === items.length - 1 ? (
              onSelectCurrent ? (
                <Button
                  variant="ghost"
                  size="compact"
                  aria-current="location"
                  onClick={() => onSelectCurrent(item.id)}
                >
                  {item.label}
                </Button>
              ) : (
                <span aria-current="location">{item.label}</span>
              )
            ) : (
              <Button
                variant="ghost"
                size="compact"
                onClick={() => onNavigate?.(item.id)}
                disabled={!onNavigate}
              >
                {item.label}
              </Button>
            )}
            {(index < items.length - 1 || items.length === 1) && (
              <span
                className="eve-lens-trace-breadcrumb-separator"
                aria-hidden="true"
              >
                /
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
