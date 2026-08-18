import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// GitHub Pages serves a project site at https://<user>.github.io/<repo>/,
// so built assets need to be referenced relative to that subpath — but
// locally (vite dev / vite preview) we still want the root path.
// If you rename the repo, update this to match exactly (case-sensitive).
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === "build" ? "/knittingDesigner/" : "/",
  server: {
    host: true, // listen on 0.0.0.0, not just localhost — required for the
    // dev server to be reachable through the dev container's port forwarding
  },
}));