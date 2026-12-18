import express from "express";
import { validateTask } from "../middleware/validateTask.js";
import createTasksController from "../controllers/tasks.controller.js";
import createTasksRepository from "../repositories/tasks.repository.js";
import createTasksService from "../services/tasks.service.js";
import authenticate from "../middleware/authenticate.js";

export default function createTasksRouter(pool) {
  const repository = createTasksRepository(pool);
  const service = createTasksService(repository);
  const controller = createTasksController(service);

  const router = express.Router();
  router.use(authenticate);
  router.get("/", controller.getAllTasks);

  router.get("/:id", validateTask("getById"), controller.getTaskById);

  router.post("/", validateTask("create"), controller.createTask);
  router.delete("/:id", validateTask("delete"), controller.removeTask);

  router.put("/:id", validateTask("put"), controller.replaceTask);

  router.patch("/:id", validateTask("patch"), controller.editTask);

  return router;
}
