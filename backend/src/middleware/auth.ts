import type { NextFunction, Request, Response } from "express";
import { SESSION_COOKIE_NAME, verifySessionToken } from "../lib/auth";
import { ApiResponse } from "../lib/response";
import { userRepository } from "../repositories/user.repository";

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (!token) {
    ApiResponse.error(res, 401, "Unauthorized");
    return;
  }

  const session = await verifySessionToken(token);
  if (!session) {
    ApiResponse.error(res, 401, "Unauthorized");
    return;
  }

  const user = await userRepository.findActiveById(session.userId);

  if (!user) {
    ApiResponse.error(res, 401, "Unauthorized");
    return;
  }

  req.user = user;
  next();
}
