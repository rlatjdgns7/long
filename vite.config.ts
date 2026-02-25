import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { createApiRouter } from "./server/api";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "api-server",
      configureServer(server) {
        const apiRouter = createApiRouter();
        server.middlewares.use("/api", apiRouter);
      },
    },
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
    // 핵심: react와 remotion이 단일 인스턴스를 공유하도록 강제
    dedupe: [
      "react",
      "react-dom",
      "remotion",
      "remotion/no-react",
      "@remotion/player",
    ],
  },
  optimizeDeps: {
    // remotion 관련 패키지를 Vite가 따로 번들링하지 않도록 제외
    // → Player와 컴포넌트가 동일한 remotion context를 공유
    exclude: [
      "remotion",
      "@remotion/player",
      "@remotion/media-utils",
    ],
    include: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "react-dom/client",
    ],
  },
  server: {
    port: 5173,
  },
  // public/ directory is served as static files by default
});
