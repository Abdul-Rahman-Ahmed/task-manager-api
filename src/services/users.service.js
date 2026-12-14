import { comparePassword, hashPassword } from "../utils/password.js";
export default function createUsersService(
  repository,
  passwordHasher = hashPassword,
  passwordCompare = comparePassword,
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
    const { hash_password, ...user } = existUser;
    return user;
  }
  return { registerUserService, loginUserService };
}
