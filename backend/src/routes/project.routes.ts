import { Router } from "express";
import { projectController } from "../controllers/project.controller";
import { requireAuth } from "../middleware/auth";

export const projectRouter = Router();

projectRouter.use(requireAuth);

/* The RBAC for project-level routes is handled inside the controllers
   bcz the URL doesn't have workspaceId. We must load the projectId first*/

projectRouter.get("/:projectId", projectController.getById);
projectRouter.patch("/:projectId", projectController.update);
projectRouter.delete("/:projectId", projectController.remove);
projectRouter.post("/:projectId/members", projectController.addMember);
projectRouter.delete(
  "/:projectId/members/:userId",
  projectController.removeMember
);
