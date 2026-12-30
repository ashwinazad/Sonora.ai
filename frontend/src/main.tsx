import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { initDesktopApiConfig } from "./services/api";
import "./styles/index.css";

void initDesktopApiConfig().finally(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
});
