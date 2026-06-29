import { env } from "./config/env"; // Must be first — loads .env
import app from "./app";
import mongoose from "mongoose";
import { connectDB } from "./config/database";

process.on("uncaughtException", (error: Error) => {
  console.error(
    "UNCAUGHT EXCEPTION — shutting down",
    error.name,
    error.message,
  );
  process.exit(1);
});

const startServer = async () => {
  // Try to connect to MongoDB, but allow server to start even if it fails
  try {
    await connectDB();
  } catch (error) {
    console.warn("⚠️ MongoDB connection failed. Server will start without database.");
    console.warn("Some routes requiring database will not work.");
  }

  const server = app.listen(env.PORT, () => {
    console.log(`Server running on port ${env.PORT} [${env.NODE_ENV}]`);
    console.log(`📚 ReDoc Documentation: http://localhost:${env.PORT}/docs`);
    console.log(` OpenAPI Spec: http://localhost:${env.PORT}/api-docs.json`);
  });

  process.on("unhandledRejection", (reason: unknown) => {
    console.error("UNHANDLED REJECTION — shutting down", reason);
    server.close(() => process.exit(1));
  });

  process.on("SIGTERM", () => {
    console.log("SIGTERM received — shutting down gracefully");
    server.close(async () => {
      await mongoose.connection.close();
      console.log("Process terminated");
    });
  });
};

startServer();
