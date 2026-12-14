import { Router } from "express";
import createUsersRepository from "../repositories/users.repository.js";
import createUsersService from "../services/users.service.js";
import createUsersController from "../controllers/users.controller.js";
import authSchema, {
  registerValidation,
  loginValidation,
} from "../middleware/users.validate.js";

export default function createUsersRouter(pool) {
  const repository = createUsersRepository(pool);
  const service = createUsersService(repository);
  const controller = createUsersController(service);

  const router = Router();
  router.post("/", authSchema(registerValidation), controller.registerUser);
  router.post("/login", authSchema(loginValidation), controller.loginUser);
  return router;
}
