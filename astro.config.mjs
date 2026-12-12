import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://dhunganapradip.com.np",
  output: "static",
  trailingSlash: "always",
  build: {
    format: "directory",
  },
});
