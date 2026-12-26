import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./i18n";
import "./styles.css";

import App from "./App";

const savedTheme = localStorage.getItem("bd1-theme");

document.documentElement.dataset.theme =
  savedTheme === "light" ? "light" : "dark";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("BD1 application root not found.");
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);
