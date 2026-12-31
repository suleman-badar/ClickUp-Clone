import type { NextFunction, Request, Response } from "express";
import { AppError } from "../lib/errors";
import { ApiResponse } from "../lib/response";

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    ApiResponse.error(res, err.statusCode, err.message, err.details);
    return;
  }

  console.error("Unhandled error:", err);
  ApiResponse.error(res, 500, "Internal server error");
}
