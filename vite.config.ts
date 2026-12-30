import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

function staticRouteEntries(): Plugin {
  let outDir = "";

  return {
    name: "teamlab-static-route-entries",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const source = resolve(outDir, "index.html");
      const routes = ["discover", "publish", "profile", "me", "guide", "settings"];

      try {
        const content = JSON.parse(
          readFileSync(resolve(import.meta.dirname, "src/data/content.json"), "utf8"),
        ) as { content: Array<{ content_id: string; content_type: string }> };
        for (const item of content.content) {
          if (item.content_type !== "项目招募") continue;
          routes.push(`projects/${item.content_id}`, `projects/${item.content_id}/apply`);
        }
      } catch {
        // The bundle already contains the data; route entry generation is a deployment convenience.
      }

      for (const route of routes) {
        const targetDir = resolve(outDir, route);
        mkdirSync(targetDir, { recursive: true });
        copyFileSync(source, resolve(targetDir, "index.html"));
      }
      copyFileSync(source, resolve(outDir, "404.html"));
    },
  };
}

export default defineConfig({
  plugins: [react(), staticRouteEntries()],
  base: "/",
  build: {
    outDir: "dist",
    sourcemap: false,
  },
});
