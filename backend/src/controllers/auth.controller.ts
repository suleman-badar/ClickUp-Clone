import type { Request, Response } from "express";
import { z } from "zod";
import { clearSessionCookie, setSessionCookie } from "../lib/auth";
import { AppError } from "../lib/errors";
import { ApiResponse } from "../lib/response";
import { authService } from "../services/auth.service";

const signupSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
});

const signinSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

export const authController = {
  async signup(req: Request, res: Response) {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        "Validation failed",
        parsed.error.flatten().fieldErrors
      );
    }

    const { user, token } = await authService.signup(parsed.data);
    setSessionCookie(res, token);
    ApiResponse.created(res, { user }, "Account created");
  },

  async signin(req: Request, res: Response) {
    const parsed = signinSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, "Invalid email or password");
    }

    const { user, token } = await authService.signin(parsed.data);
    setSessionCookie(res, token);
    ApiResponse.ok(res, { user }, "Signed in");
  },

  signout(_req: Request, res: Response) {
    clearSessionCookie(res);
    ApiResponse.ok(res, null, "Signed out");
  },

  me(req: Request, res: Response) {
    ApiResponse.ok(res, { user: req.user }, "Authenticated user");
  },
};
