import { createRoot } from "react-dom/client";
import "./Styles/fonts.css";
import "./index.css";
import App from "./App.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import { clearMinepathStorage } from "./store/settingsStore.js";

// Global fallback for pre-React / module init crashes using safe DOM textContent
window.onerror = function (message, source, lineno, colno) {
  const root = document.getElementById("root");
  if (!root || root.childElementCount > 0) return false;

  const box = document.createElement("div");
  box.style.cssText = "padding:24px;background:#141a4a;color:#fff;min-height:100vh;font-family:sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:12px;";

  const title = document.createElement("h1");
  title.textContent = "MinePath Hit a Snag";
  title.style.cssText = "font-size:22px;font-weight:900;color:#FBBF24;margin:0;";

  const msg = document.createElement("p");
  msg.textContent = String(message || "Unexpected startup error");
  msg.style.cssText = "margin:0;max-width:420px;font-size:14px;color:#E2E8F0;";

  const loc = document.createElement("p");
  loc.textContent = `${source || ""}:${lineno || 0}:${colno || 0}`;
  loc.style.cssText = "margin:0;font-size:11px;color:#94A3B8;";

  const btnRow = document.createElement("div");
  btnRow.style.cssText = "display:flex;gap:12px;margin-top:8px;";

  const reloadBtn = document.createElement("button");
  reloadBtn.textContent = "RELOAD";
  reloadBtn.style.cssText = "padding:12px 20px;background:#22C55E;color:#fff;border:none;border-radius:12px;font-weight:800;cursor:pointer;";
  reloadBtn.onclick = () => window.location.reload();

  const resetBtn = document.createElement("button");
  resetBtn.textContent = "RESET SAVE DATA";
  resetBtn.style.cssText = "padding:12px 20px;background:#EF4444;color:#fff;border:none;border-radius:12px;font-weight:800;cursor:pointer;";
  resetBtn.onclick = () => {
    clearMinepathStorage();
    window.location.reload();
  };

  btnRow.append(reloadBtn, resetBtn);
  box.append(title, msg, loc, btnRow);
  root.replaceChildren(box);
  return false;
};

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}
