import React, { useState } from "react";
import { IconButton } from "./IconButton";
import { TraceIcon } from "../icons";

export default { title: "Primitives/IconButton", component: IconButton };

export const Default = {
  render: function Example() {
    const [, setValue] = useState("");
    return (
      <IconButton label="Close inspector" onClick={() => setValue("Closed")}>
        ×
      </IconButton>
    );
  },
};

export const Sizes = {
  render: () =>
    ["small", "medium", "large"].map((size) => (
      <IconButton key={size} label={`${size} trace button`} size={size}>
        <TraceIcon />
      </IconButton>
    )),
};
