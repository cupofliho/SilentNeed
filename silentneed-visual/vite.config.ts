import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { handleScoreRequest } from "./server/claudeScore";
import type { IncomingMessage, ServerResponse } from "node:http";

function claudeScoreApi(): Plugin {
  const middleware = (
    req: IncomingMessage,
    res: ServerResponse,
    next: (err?: unknown) => void,
  ) => {
    void handleScoreRequest(req, res).catch(next);
  };

  return {
    name: "claude-score-api",
    configureServer(server) {
      server.middlewares.use("/api/score", middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use("/api/score", middleware);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  process.env.ANTHROPIC_API_KEY ??= env.ANTHROPIC_API_KEY;
  process.env.CLAUDE_MODEL ??= env.CLAUDE_MODEL;
  process.env.CLAUDE_API_URL ??= env.CLAUDE_API_URL;
  process.env.SIMULATE_AI ??= env.SIMULATE_AI;

  return {
    plugins: [react(), claudeScoreApi()],
  };
});