import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { modelApi } from "./server/assess";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  process.env.MODEL_API_BASE_URL ??= env.MODEL_API_BASE_URL;
  process.env.MODEL_API_KEY ??= env.MODEL_API_KEY;
  process.env.MODEL_NAME ??= env.MODEL_NAME;

  return {
    plugins: [react(), modelApi()],
  };
});