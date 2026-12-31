import "@fontsource-variable/shantell-sans/wght.css";
import "@fontsource/figtree/400.css";
import "@fontsource/figtree/600.css";
import "./app/style.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";

const root = document.getElementById("root");
if (root)
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
