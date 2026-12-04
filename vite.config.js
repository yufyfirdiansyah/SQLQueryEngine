import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const page = (name) => fileURLToPath(new URL(name, import.meta.url));
const siteUrl = (process.env.SITE_URL || "https://sql-query-engine.vercel.app").replace(/\/+$/, "");

function siteUrlPlugin() {
  return {
    name: "site-url",
    transformIndexHtml(html) {
      return html.split("%SITE_URL%").join(siteUrl);
    },
  };
}

export default defineConfig({
  root: ".",
  plugins: [siteUrlPlugin()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: page("index.html"),
        studio: page("studio.html"),
      },
    },
  },
  server: {
    port: 5173,
  },
});
