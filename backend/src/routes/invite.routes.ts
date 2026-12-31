import { Router } from "express";
import { inviteController } from "../controllers/invite.controller";
import { requireAuth } from "../middleware/auth";

export const inviteRouter = Router();

inviteRouter.post("/:token/accept", requireAuth, inviteController.accept);
