import React, { useState } from "react";
import { Menu } from "./Menu";
import { SelectedIcon } from "../icons";
export default { title: "Primitives/Menu", component: Menu };
export const Default = {
  render: function Example() {
    const [value, setValue] = useState("");
    return (
      <>
        <Menu>
          <Menu.Trigger>Trace actions</Menu.Trigger>
          <Menu.Content aria-label="Trace actions">
            <Menu.Item onClick={() => setValue("copied")}>
              Copy trace ID
            </Menu.Item>
            <Menu.Item disabled>Delete trace</Menu.Item>
            <Menu.Separator />
            <Menu.Item onClick={() => setValue("exported")}>
              Export trace
            </Menu.Item>
          </Menu.Content>
        </Menu>
        <output>{value}</output>
      </>
    );
  },
};
export const InitiallyOpen = {
  render: function Example() {
    const [value, setValue] = useState("");
    return (
      <>
        <Menu defaultOpen>
          <Menu.Trigger>Trace actions</Menu.Trigger>
          <Menu.Content aria-label="Trace actions">
            <Menu.Item onClick={() => setValue("copied")}>
              Copy trace ID
            </Menu.Item>
            <Menu.Item disabled>Delete trace</Menu.Item>
            <Menu.Separator />
            <Menu.Item onClick={() => setValue("exported")}>
              Export trace
            </Menu.Item>
          </Menu.Content>
        </Menu>
        <output>{value}</output>
      </>
    );
  },
};

export const RadioItems = {
  render: function Example() {
    const [value, setValue] = useState("light");
    return (
      <>
        <Menu>
          <Menu.Trigger>Appearance</Menu.Trigger>
          <Menu.Content aria-label="Appearance">
            <Menu.Group>
              <Menu.GroupLabel>Theme</Menu.GroupLabel>
              <Menu.RadioGroup
                value={value}
                onValueChange={setValue}
                aria-label="Color theme"
              >
                {["light", "dark"].map((theme) => (
                  <Menu.RadioItem key={theme} value={theme} closeOnClick>
                    {theme === "light" ? "Light" : "Dark"}
                    <Menu.RadioItemIndicator keepMounted aria-hidden="true">
                      <SelectedIcon
                        className="eve-lens-menu-icon"
                        focusable="false"
                      />
                    </Menu.RadioItemIndicator>
                  </Menu.RadioItem>
                ))}
              </Menu.RadioGroup>
            </Menu.Group>
          </Menu.Content>
        </Menu>
        <output>Selected theme: {value}</output>
      </>
    );
  },
};
