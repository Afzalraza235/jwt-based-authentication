import express, { Application, Request, Response } from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import * as redoc from "redoc-express";
import { env } from "./config/env";
import { swaggerSpec } from "./config/swagger";

import authRoutes from "./routes/authRoutes";
import { errorHandler, notFound } from "./middleware/errorMiddleware";

const app: Application = express();

const allowedOrigins = env.CORS_ORIGIN
  .split(",")
  .map((o) => o.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server requests (no Origin header) in non-production
      if (!origin && env.NODE_ENV !== "production")
        return callback(null, true);
      if (!origin || allowedOrigins.includes(origin))
        return callback(null, true);
      callback(new Error(`CORS: origin ${origin} not allowed`));
    },
    credentials: true,
    optionsSuccessStatus: 200,
  }),
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

/**
 * @openapi
 * /health:
 *   get:
 *     tags:
 *       - Health
 *     summary: Health check endpoint
 *     description: Check if the server is running and get environment information
 *     responses:
 *       200:
 *         description: Server is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 message:
 *                   type: string
 *                   example: Server is running
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                   example: 2026-04-01T10:30:00.000Z
 *                 environment:
 *                   type: string
 *                   example: development
 */
app.get("/health", (_req: Request, res: Response) => {
  res.status(200).json({
    status: "success",
    message: "Server is running",
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
  });
});

/**
 * @openapi
 * /api:
 *   get:
 *     tags:
 *       - Health
 *     summary: API welcome message
 *     description: Get API welcome message and version information
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 message:
 *                   type: string
 *                   example: Welcome to Authentication API
 *                 version:
 *                   type: string
 *                   example: 1.0.0
 */
app.get("/api", (_req: Request, res: Response) => {
  res.status(200).json({
    status: "success",
    message: "Welcome to Authentication API",
    version: "1.0.0",
  });
});

// ============================================================
// API DOCUMENTATION ROUTES
// ============================================================

// ReDoc - Beautiful API documentation
app.get("/docs", redoc.default({
  title: "Authentication API Documentation",
  specUrl: "/api-docs.json",
  redocOptions: {
    theme: {
      colors: {
        primary: {
          main: '#2563eb'
        }
      },
      typography: {
        fontSize: '15px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        headings: {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontWeight: '600',
        },
      },
    },
    hideDownloadButton: false,
    disableSearch: false,
    expandResponses: "200,201",
    nativeScrollbars: true,
    sortPropsAlphabetically: true,
    hideHostname: false,
  },
}));

// Serve OpenAPI spec as JSON
app.get("/api-docs.json", (_req: Request, res: Response) => {
  res.setHeader("Content-Type", "application/json");
  res.send(swaggerSpec);
});

// Documentation landing page
app.get("/", (_req: Request, res: Response) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Authentication API</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          font-family: system-ui, -apple-system, sans-serif;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
        }
        .container {
          background: white;
          border-radius: 20px;
          padding: 50px;
          box-shadow: 0 20px 60px rgba(0,0,0,0.3);
          max-width: 600px;
          width: 100%;
          text-align: center;
        }
        h1 {
          color: #1a202c;
          font-size: 2.5em;
          margin-bottom: 10px;
          font-weight: 700;
        }
        .version {
          color: #667eea;
          font-size: 0.9em;
          margin-bottom: 30px;
          font-weight: 500;
        }
        p {
          color: #4a5568;
          font-size: 1.1em;
          line-height: 1.6;
          margin-bottom: 40px;
        }
        .links {
          display: flex;
          flex-direction: column;
          gap: 15px;
        }
        a {
          display: block;
          padding: 15px 30px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          text-decoration: none;
          border-radius: 10px;
          font-weight: 600;
          transition: transform 0.2s, box-shadow 0.2s;
          font-size: 1.1em;
        }
        a:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 20px rgba(102, 126, 234, 0.4);
        }
        .secondary {
          background: white;
          color: #667eea;
          border: 2px solid #667eea;
        }
        .secondary:hover {
          background: #f7fafc;
          box-shadow: 0 10px 20px rgba(102, 126, 234, 0.2);
        }
        .features {
          margin-top: 30px;
          text-align: left;
          background: #f7fafc;
          padding: 20px;
          border-radius: 10px;
        }
        .features h3 {
          color: #1a202c;
          margin-bottom: 15px;
          font-size: 1.2em;
        }
        .features ul {
          list-style: none;
        }
        .features li {
          color: #4a5568;
          padding: 8px 0;
          padding-left: 25px;
          position: relative;
        }
        .features li:before {
          content: "✓";
          position: absolute;
          left: 0;
          color: #667eea;
          font-weight: bold;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <h1>🔐 Authentication API</h1>
        <p class="version">v1.0.0</p>
        <p>Complete authentication system with JWT tokens, refresh token rotation, and role-based access control</p>
        
        <div class="links">
          <a href="/docs">📚 API Documentation (ReDoc)</a>
          <a href="/api-docs.json" class="secondary">📄 OpenAPI Spec (JSON)</a>
          <a href="/health" class="secondary">❤️ Health Check</a>
        </div>

        <div class="features">
          <h3>Features</h3>
          <ul>
            <li>JWT Authentication with Access & Refresh Tokens</li>
            <li>Automatic Token Rotation</li>
            <li>Role-Based Access Control (RBAC)</li>
            <li>Rate Limiting & Security</li>
            <li>MongoDB Hooks & Middleware</li>
            <li>Password Encryption (bcrypt)</li>
            <li>Comprehensive API Documentation</li>
          </ul>
        </div>
      </div>
    </body>
    </html>
  `);
});

app.use("/api", authRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
