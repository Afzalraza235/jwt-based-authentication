import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError";

interface MongoError extends Error {
  code?: number;
  keyPattern?: any;
}

export const errorHandler = (
  err: Error | AppError | MongoError,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  let error = err;
  let statusCode = 500;
  let message = "Something went wrong";

  if (error instanceof AppError) {
    statusCode = error.statusCode;
    message = error.message;
  }

  if (
    error.name === "MongoServerError" &&
    (error as MongoError).code === 11000
  ) {
    statusCode = 400;
    const field = Object.keys((error as MongoError).keyPattern || {})[0];
    message = `Duplicate value for ${field}. Please use another value.`;
  }

  if (error.name === "ValidationError") {
    statusCode = 400;
    message = error.message;
  }

  if (error.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "Invalid token. Please log in again.";
  }

  if (error.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Token expired. Please log in again.";
  }

  if (error.name === "CastError") {
    statusCode = 400;
    message = "Invalid ID format";
  }

  res.status(statusCode).json({
    status: "error",
    message,
    ...(process.env.NODE_ENV === "development" && { stack: error.stack }),
  });
};

export const notFound = (req: Request, res: Response, next: NextFunction) => {
  const error = new AppError(
    `Cannot find ${req.originalUrl} on this server`,
    404,
  );
  next(error);
};
