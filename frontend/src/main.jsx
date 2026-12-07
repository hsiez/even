import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/geist-mono";
import { ConnectedApp } from "./pages";
import { restoreThemePreference } from "./pages/ConnectedApp/themePreference";
import { takeLaunchToken, createApiClient } from "./api/client";
import { Tooltip } from "./components/Tooltip/Tooltip";
import "./app.css";

let token = takeLaunchToken();
restoreThemePreference(window);
const navigation =
  new URLSearchParams(window.location.search).get("layout") === "project"
    ? "project-bar"
    : "sidebar";
async function initialize() {
  if (token) {
    await createApiClient().connect(token);
    token = undefined;
  }
}
createRoot(document.getElementById("root")).render(
  <Tooltip.Provider>
    <ConnectedApp
      initialize={initialize}
      navigation={navigation}
      browser={window}
    />
  </Tooltip.Provider>,
);
