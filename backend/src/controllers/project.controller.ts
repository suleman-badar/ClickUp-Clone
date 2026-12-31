import type { Request, Response } from "express";
import { z } from "zod";
import { AppError } from "../lib/errors";
import { ApiResponse } from "../lib/response";
import { projectService } from "../services/project.service";

const uuidSchema = z.string().uuid();

const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters")
    .max(80),
  description: z.string().trim().max(500).nullable().optional(),
  statuses: z.array(z.string().trim().min(1).max(40)).min(1).max(10).optional(),
});

const updateProjectSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    statuses: z
      .array(z.string().trim().min(1).max(40))
      .min(1)
      .max(10)
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

const addMemberSchema = z.object({
  userId: z.string().uuid("Invalid user ID"),
});

export const projectController = {
  async listInWorkspace(req: Request, res: Response) {
    const projects = await projectService.listForWorkspace(
      req.membership!.workspaceId,
      req.user!.id,
      req.membership!.role
    );
    ApiResponse.ok(res, { projects }, "Projects fetched");
  },

  async createInWorkspace(req: Request, res: Response) {
    const parsed = createProjectSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        "Validation failed",
        parsed.error.flatten().fieldErrors
      );
    }

    const project = await projectService.create({
      workspaceId: req.membership!.workspaceId,
      userId: req.user!.id,
      ...parsed.data,
    });
    ApiResponse.created(res, { project }, "Project created");
  },

  async getById(req: Request, res: Response) {
    const projectId = req.params.projectId;
    if (
      typeof projectId !== "string" ||
      !uuidSchema.safeParse(projectId).success
    ) {
      throw new AppError(400, "Invalid project ID");
    }

    const data = await projectService.getById(projectId, req.user!.id);
    ApiResponse.ok(res, data, "Project fetched");
  },

  async update(req: Request, res: Response) {
    const projectId = req.params.projectId;
    if (
      typeof projectId !== "string" ||
      !uuidSchema.safeParse(projectId).success
    ) {
      throw new AppError(400, "Invalid project ID");
    }

    const parsed = updateProjectSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        "Validation failed",
        parsed.error.flatten().fieldErrors
      );
    }

    const project = await projectService.update(
      projectId,
      req.user!.id,
      parsed.data
    );
    ApiResponse.ok(res, { project }, "Project updated");
  },

  async remove(req: Request, res: Response) {
    const projectId = req.params.projectId;
    if (
      typeof projectId !== "string" ||
      !uuidSchema.safeParse(projectId).success
    ) {
      throw new AppError(400, "Invalid project ID");
    }

    await projectService.remove(projectId, req.user!.id);
    ApiResponse.ok(res, null, "Project deleted");
  },

  async addMember(req: Request, res: Response) {
    const projectId = req.params.projectId;
    if (
      typeof projectId !== "string" ||
      !uuidSchema.safeParse(projectId).success
    ) {
      throw new AppError(400, "Invalid project ID");
    }

    const parsed = addMemberSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        "Validation failed",
        parsed.error.flatten().fieldErrors
      );
    }

    const member = await projectService.addMember(
      projectId,
      req.user!.id,
      parsed.data.userId
    );
    ApiResponse.created(res, { member }, "Project member added");
  },

  async removeMember(req: Request, res: Response) {
    const projectId = req.params.projectId;
    const userId = req.params.userId;
    if (
      typeof projectId !== "string" ||
      !uuidSchema.safeParse(projectId).success ||
      typeof userId !== "string" ||
      !uuidSchema.safeParse(userId).success
    ) {
      throw new AppError(400, "Invalid ID");
    }

    await projectService.removeMember(projectId, req.user!.id, userId);
    ApiResponse.ok(res, null, "Project member removed");
  },
};
