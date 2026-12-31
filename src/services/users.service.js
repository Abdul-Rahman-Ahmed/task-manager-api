import { comparePassword, hashPassword } from "../utils/password.js";
import { generateAccessToken } from "../utils/token.js";

export default function createUsersService(
  repository,
  sessionsService,
  passwordHasher = hashPassword,
  passwordCompare = comparePassword,
  tokenGenerator = generateAccessToken,
) {
  async function registerUserService(email, password) {
    const normalizeEmail = email.trim().toLowerCase();
    const existUser = await repository.getUserByEmail(normalizeEmail);
    if (existUser) {
      const error = new Error("User already exist");
      error.statusCode = 409;
      throw error;
    }
    const hashedPassword = await passwordHasher(password);
    try {
      return await repository.createUser(normalizeEmail, hashedPassword);
    } catch (err) {
      if (err.code === "23505") {
        const error = new Error("User already exist");
        error.statusCode = 409;
        throw error;
      }
      throw err;
    }
  }

  async function loginUserService(email, password) {
    const normalizeEmail = email.trim().toLowerCase();
    const existUser = await repository.getUserByEmail(normalizeEmail);

    if (!existUser) {
      const error = new Error("Invalid email or password");
      error.statusCode = 401;
      throw error;
    }

    const compared = await passwordCompare(password, existUser.hash_password);
    if (!compared) {
      const error = new Error("Invalid email or password");
      error.statusCode = 401;
      throw error;
    }

    const accessToken = tokenGenerator(existUser);

    const { hash_password, ...user } = existUser;
    const newSession = await sessionsService.createSession(existUser.id);
    return { ...user, accessToken, refreshToken: newSession.refreshToken };
  }

  async function refreshUserTokenService(refreshToken) {
    const result = await sessionsService.rotateRefreshToken(refreshToken);
    const accessToken = tokenGenerator({ id: result.user_id });
    return { accessToken, refreshToken: result.refreshToken };
  }

  async function logoutService(refreshToken) {
    let session;
    try {
      session = await sessionsService.getSessionByRefreshToken(refreshToken);
    } catch (err) {
      if (err.statusCode === 401) {
        const error = new Error("Invalid or expired refresh token");
        error.statusCode = 401;
        throw error;
      }
      throw err;
    }
    const result = await sessionsService.revokeSession(session.id);
    if (!result) {
      const error = new Error("Invalid or expired refresh token");
      error.statusCode = 401;
      throw error;
    }
  }

  async function logoutAllSessionsService(userId) {
    await sessionsService.revokeAllUserSessions(userId);
  }

  return {
    registerUserService,
    loginUserService,
    refreshUserTokenService,
    logoutService,
    logoutAllSessionsService,
  };
}
