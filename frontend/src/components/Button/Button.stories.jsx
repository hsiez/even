import React, { useState } from "react";
import { Button } from "./Button";

export default { title: "Primitives/Button", component: Button };

export const Default = {
  render: function Example() {
    const [value, setValue] = useState("");
    return (
      <Button onClick={() => setValue("Refreshed")}>
        {value || "Refresh"}
      </Button>
    );
  },
};

export const Pending = {
  render: function Example() {
    return <Button pending>Refreshing…</Button>;
  },
};

export const Disabled = {
  render: function Example() {
    return <Button disabled>Send</Button>;
  },
};

export const VariantsAndSizes = {
  render: function Example() {
    const [lastAction, setLastAction] = useState("");
    return (
      <div style={{ display: "grid", gap: "var(--eve-lens-space-gap-group)" }}>
        {["compact", "default", "comfortable"].map((size) => (
          <div
            key={size}
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "var(--eve-lens-space-gap-related)",
            }}
          >
            {["primary", "secondary", "ghost"].map((variant) => (
              <Button
                key={variant}
                size={size}
                variant={variant}
                onClick={() => setLastAction(`${variant} ${size}`)}
              >
                {variant} {size}
              </Button>
            ))}
          </div>
        ))}
        <output>{lastAction}</output>
      </div>
    );
  },
};
