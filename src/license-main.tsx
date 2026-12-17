import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import LicenseApp from "./LicenseApp.tsx";
import "./index.css";

if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/license/sw.js", { scope: "/license/" })
      .catch(() => {
        // Ignore service worker registration errors in restricted contexts
      });
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <LicenseApp />
  </StrictMode>
);
