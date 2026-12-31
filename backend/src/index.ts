import "dotenv/config";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { ApiResponse } from "./lib/response";
import { errorHandler } from "./middleware/error";
import { authRouter } from "./routes/auth.routes";
import { inviteRouter } from "./routes/invite.routes";
import { projectRouter } from "./routes/project.routes";
import { workspaceRouter } from "./routes/workspace.routes";

export const app = express();

const PORT = Number(process.env.PORT ?? 4000);
const FRONTEND_URL = process.env.FRONTEND_URL ?? "http://localhost:3000";

app.use(
  cors({
    origin: FRONTEND_URL,
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

app.get("/health", (_req, res) => {
  ApiResponse.ok(res, { service: "clickup-clone-backend" }, "Healthy");
});

app.use("/api/auth", authRouter);
app.use("/api/workspaces", workspaceRouter);
app.use("/api/projects", projectRouter);
app.use("/api/invites", inviteRouter);

app.use(errorHandler);

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Backend listening on http://localhost:${PORT}`);
  });
}
