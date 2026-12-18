export default function createTasksController(service) {
  async function getAllTasks(req, res, next) {
    try {
      const tasks = await service.getTasksService(req.user.id);
      res.json(tasks);
    } catch (err) {
      next(err);
    }
  }

  async function getTaskById(req, res, next) {
    try {
      const task = await service.getTaskByIdService(
        Number(req.params.id),
        req.user.id,
      );
      res.json(task);
    } catch (err) {
      next(err);
    }
  }

  async function createTask(req, res, next) {
    try {
      const result = await service.createTaskService(
        req.body.title,
        req.user.id,
      );
      return res.status(201).json({
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function removeTask(req, res, next) {
    try {
      await service.removeTaskService(Number(req.params.id), req.user.id);
      return res.status(204).send();
    } catch (err) {
      return next(err);
    }
  }

  async function replaceTask(req, res, next) {
    try {
      const task = await service.replaceTaskService(
        Number(req.params.id),
        req.body,
        req.user.id,
      );
      return res.json({
        data: task,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function editTask(req, res, next) {
    try {
      const task = await service.editTaskService(
        Number(req.params.id),
        req.body,
        req.user.id,
      );
      return res.json({
        data: task,
      });
    } catch (err) {
      return next(err);
    }
  }
  return {
    getAllTasks,
    getTaskById,
    createTask,
    removeTask,
    replaceTask,
    editTask,
  };
}
