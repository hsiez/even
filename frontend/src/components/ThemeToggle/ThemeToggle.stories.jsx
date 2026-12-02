import React, { useState } from "react";
import { ThemeToggle } from "./ThemeToggle";
import { useGlobals } from "storybook/preview-api";
import "./ThemeToggle.stories.css";

export default { title: "Primitives/ThemeToggle", component: ThemeToggle };
function Example(props) {
  const [theme, setTheme] = useState("dark");
  return <ThemeToggle value={theme} onValueChange={setTheme} {...props} />;
}
export const Default = {
  render: (args) => <Example {...args} />,
  decorators: [
    (Story, context) => {
      const [globals, updateGlobals] = useGlobals();
      return (
        <Story
          args={{
            ...context.args,
            value: globals.theme,
            onValueChange: (theme) => updateGlobals({ theme }),
          }}
        />
      );
    },
  ],
};
export const Light = { render: () => <ThemeToggle defaultValue="light" /> };
export const Disabled = {
  render: () => <ThemeToggle defaultValue="dark" disabled />,
};
export const IndependentInstances = {
  render: () => (
    <>
      <Example aria-label="First theme" />
      <Example aria-label="Second theme" />
    </>
  ),
};

export const HelmetComparison = {
  render: () => (
    <div className="even-theme-preview-pair">
      <div data-even-theme="light" className="even-theme-preview">
        <ThemeToggle defaultValue="light" aria-label="Light surface preview" />
      </div>
      <div data-even-theme="dark" className="even-theme-preview">
        <ThemeToggle defaultValue="dark" aria-label="Dark surface preview" />
      </div>
    </div>
  ),
};
