import * as dotenv from "dotenv";
dotenv.config();

export const config = {
  convex: {
    url: process.env.CONVEX_URL || "https://expert-kangaroo-753.convex.cloud",
    deploymentUrl: process.env.CONVEX_DEPLOYMENT_URL || "https://expert-kangaroo-753.convex.cloud"
  },
  api: {
    gemini: {
      apiKey: process.env.GEMINI_API_KEY || "",
      model: process.env.GEMINI_MODEL || "gemini-2.0-flash"
    }
  },
  server: {
    port: parseInt(process.env.PORT || "3000", 10),
    pollingIntervalMs: parseInt(process.env.POLLING_INTERVAL || "5000", 10)
  },
  environment: process.env.NODE_ENV || "development"
} as const;

export const isProduction = config.environment === "production";
export const isDevelopment = config.environment === "development";
