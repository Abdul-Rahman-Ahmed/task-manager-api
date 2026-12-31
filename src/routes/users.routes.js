import { Router } from "express";
import createUsersRepository from "../repositories/users.repository.js";
import createSessionsRepository from "../repositories/sessions.repository.js";
import createUsersService from "../services/users.service.js";
import createUsersController from "../controllers/users.controller.js";
import createSessionsService from "../services/sessions.service.js";
import authSchema, {
  registerValidation,
  loginValidation,
  refreshTokenValidation,
} from "../middleware/users.validate.js";
import { registerLimiter, loginLimiter } from "../middleware/rateLimit.js";
import authenticate from "../middleware/authenticate.js";

export default function createUsersRouter(pool, limiters) {
  limiters ??= { registerLimiter, loginLimiter };
  const repository = createUsersRepository(pool);
  const sessionsRepository = createSessionsRepository(pool);
  const sessionsService = createSessionsService(
    sessionsRepository,
    process.env.REFRESH_TOKEN_EXPIRES_IN,
  );
  const service = createUsersService(repository, sessionsService);
  const controller = createUsersController(service);

  const router = Router();
  router.post(
    "/",
    limiters.registerLimiter,
    authSchema(registerValidation),
    controller.registerUser,
  );

  router.post(
    "/login",
    limiters.loginLimiter,
    authSchema(loginValidation),
    controller.loginUser,
  );

  router.post(
    "/refresh",
    authSchema(refreshTokenValidation),
    controller.refreshToken,
  );

  router.post("/logout", authSchema(refreshTokenValidation), controller.logout);

  router.post(
    "/logout-all-sessions",
    authenticate,
    controller.logoutAllSessions,
  );

  return router;
}
