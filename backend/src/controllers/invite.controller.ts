import type { Request, Response } from "express";
import { AppError } from "../lib/errors";
import { ApiResponse } from "../lib/response";
import { inviteService } from "../services/invite.service";

export const inviteController = {
  async accept(req: Request, res: Response) {
    const token = req.params.token;
    if (typeof token !== "string" || !token) {
      throw new AppError(400, "Invalid invitation token");
    }

    const result = await inviteService.accept({
      token,
      userId: req.user!.id,
      userEmail: req.user!.email,
    });
    ApiResponse.ok(res, result, "Invitation accepted");
  },
};
