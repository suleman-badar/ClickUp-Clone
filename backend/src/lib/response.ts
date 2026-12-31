import type { Response } from "express";

export class ApiResponse<T = unknown> {
  public readonly success: boolean;

  constructor(
    public readonly statusCode: number,
    public readonly message: string,
    public readonly data?: T,
    public readonly details?: unknown
  ) {
    this.success = statusCode >= 200 && statusCode < 400;
  }

  static ok<T>(res: Response, data: T, message = "Success") {
    return res.status(200).json(new ApiResponse(200, message, data));
  }

  static created<T>(res: Response, data: T, message = "Created") {
    return res.status(201).json(new ApiResponse(201, message, data));
  }

  static error(
    res: Response,
    statusCode: number,
    message: string,
    details?: unknown
  ) {
    return res
      .status(statusCode)
      .json(new ApiResponse(statusCode, message, undefined, details));
  }
}
