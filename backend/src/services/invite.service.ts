import { AppError } from "../lib/errors";
import { inviteRepository } from "../repositories/invite.repository";

export const inviteService = {
  async accept(input: { token: string; userId: string; userEmail: string }) {
    const invite = await inviteRepository.findByTokenWithWorkspace(input.token);

    if (
      !invite ||
      invite.acceptedAt ||
      invite.expiresAt < new Date() ||
      invite.workspace.deletedAt !== null
    ) {
      throw new AppError(404, "Invitation is invalid or expired");
    }

    if (invite.email.toLowerCase() !== input.userEmail.toLowerCase()) {
      throw new AppError(
        403,
        "This invitation was sent to a different email address"
      );
    }

    await inviteRepository.acceptInvitation({
      invitationId: invite.id,
      workspaceId: invite.workspaceId,
      userId: input.userId,
      role: invite.role,
    });

    return {
      workspace: {
        id: invite.workspace.id,
        name: invite.workspace.name,
        slug: invite.workspace.slug,
      },
      role: invite.role,
    };
  },
};
