import ms from "ms";
import {
  generateRefreshToken,
  hashRefreshToken,
} from "../utils/refreshToken.js";

export default function createSessionsService(repository, expiresIn) {
  const expiresInMilliseconds = ms(expiresIn);
  if (
    !expiresInMilliseconds ||
    expiresInMilliseconds <= 0 ||
    !Number.isFinite(expiresInMilliseconds)
  ) {
    const error = new Error("wrong expiresIn");
    error.statusCode = 500;
    throw error;
  }

  async function createSession(userId) {
    const refreshToken = generateRefreshToken();
    const hashedRefreshToken = hashRefreshToken(refreshToken);
    const expiresAt = new Date();
    expiresAt.setTime(expiresAt.getTime() + expiresInMilliseconds);
    const result = await repository.createSession(
      userId,
      hashedRefreshToken,
      expiresAt.toISOString(),
    );

    return { ...result, refreshToken };
  }

  async function getSessionByRefreshToken(refreshToken) {
    if (
      !refreshToken ||
      typeof refreshToken !== "string" ||
      !refreshToken.trim()
    ) {
      const error = new Error("wrong refreshToken");
      error.statusCode = 401;
      throw error;
    }
    const refreshTokenHash = hashRefreshToken(refreshToken);

    const result = await repository.getSessionByTokenHash(refreshTokenHash);
    if (!result) {
      const error = new Error("session not found");
      error.statusCode = 401;
      throw error;
    }

    if (result.revoked_at) {
      const error = new Error("session is revoked");
      error.statusCode = 401;
      throw error;
    }

    if (new Date(result.expires_at).getTime() <= Date.now()) {
      const error = new Error("session is expired");
      error.statusCode = 401;
      throw error;
    }
    return result;
  }

  function revokeSession(id) {
    return repository.revokeSession(id);
  }

  function revokeAllUserSessions(userId) {
    return repository.revokeAllUserSessions(userId);
  }

  async function rotateRefreshToken(oldRefreshToken) {
    try {
      await getSessionByRefreshToken(oldRefreshToken);
    } catch (err) {
      const error = new Error("Invalid or expired refresh token");
      error.statusCode = 401;
      throw error;
    }
    const newRefreshToken = generateRefreshToken();
    const expiresAt = new Date();
    expiresAt.setTime(expiresAt.getTime() + expiresInMilliseconds);
    const result = await repository.refreshTokenRotation(
      hashRefreshToken(oldRefreshToken),
      hashRefreshToken(newRefreshToken),
      expiresAt.toISOString(),
    );
    if (result.status === "fail") {
      const error = new Error("Invalid or expired refresh token");
      error.statusCode = 401;
      throw error;
    } else if (result.status === "success") {
      return { ...result.data, refreshToken: newRefreshToken };
    } else {
      const error = new Error("Internal Error");
      error.statusCode = 500;
      throw error;
    }
  }
  return {
    createSession,
    getSessionByRefreshToken,
    revokeSession,
    revokeAllUserSessions,
    rotateRefreshToken,
  };
}
