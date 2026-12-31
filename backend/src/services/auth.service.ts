import { hashPassword, signSessionToken, verifyPassword } from "../lib/auth";
import { AppError } from "../lib/errors";
import { userRepository } from "../repositories/user.repository";

export const authService = {
  async signup(input: { name: string; email: string; password: string }) {
    const existing = await userRepository.findByEmail(input.email);
    if (existing) {
      throw new AppError(409, "Email is already registered");
    }

    const passwordHash = await hashPassword(input.password);
    const user = await userRepository.create({
      name: input.name,
      email: input.email,
      passwordHash,
    });

    const token = await signSessionToken({ userId: user.id, email: user.email });
    return { user, token };
  },

  async signin(input: { email: string; password: string }) {
    const user = await userRepository.findActiveByEmailWithPassword(input.email);
    if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
      throw new AppError(401, "Invalid email or password");
    }

    const token = await signSessionToken({ userId: user.id, email: user.email });
    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        createdAt: user.createdAt,
      },
      token,
    };
  },
};
