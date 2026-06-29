import dotenv from "dotenv";

// Load .env BEFORE any other module reads process.env.
// This module must be the first import in server.ts.
dotenv.config();

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function parsePositiveInt(key: string, fallback?: number): number {
  const raw = process.env[key];
  if (!raw && fallback !== undefined) return fallback;
  const parsed = parseInt(raw ?? "", 10);
  if (isNaN(parsed) || parsed <= 0) {
    throw new Error(`${key} must be a positive integer (got "${raw}")`);
  }
  return parsed;
}

export const env = {
  NODE_ENV: process.env.NODE_ENV || "development",
  PORT: parseInt(process.env.PORT || "5000", 10),

  MONGODB_URI: requireEnv("MONGODB_URI"),

  ACCESS_TOKEN_SECRET: requireEnv("ACCESS_TOKEN_SECRET"),
  REFRESH_TOKEN_SECRET: requireEnv("REFRESH_TOKEN_SECRET"),
  ACCESS_TOKEN_EXPIRY: parsePositiveInt("ACCESS_TOKEN_EXPIRY", 900),
  REFRESH_TOKEN_EXPIRY: parsePositiveInt("REFRESH_TOKEN_EXPIRY"),

  CORS_ORIGIN: process.env.CORS_ORIGIN || "http://localhost:3000",
  COOKIE_SECURE: process.env.COOKIE_SECURE === "true",
} as const;
