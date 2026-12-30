import React from "react";
import ReactDOM from "react-dom/client";
import { createPortal } from "react-dom";
import "@fontsource-variable/funnel-display";
import "@fontsource-variable/funnel-sans";
import "@fontsource/dm-mono/400.css";
import "@fontsource/dm-mono/500.css";
import App from "./App";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>{createPortal(<App />, document.body)}</React.StrictMode>,
);
