export default function createTasksService(repository) {
  function getTasksService(userId) {
    return repository.getAllTasks(userId);
  }

  async function getTaskByIdService(id, userId) {
    if (!Number.isInteger(id) || id <= 0) {
      const error = new Error("Not Valid Id");
      error.statusCode = 400;
      throw error;
    }
    const result = await repository.getTaskById(id, userId);
    if (!result) {
      const error = new Error("task not found");
      error.statusCode = 404;
      throw error;
    }
    return result;
  }

  async function createTaskService(title, userId) {
    if (
      typeof title !== "string" ||
      !title.trim() ||
      Array.from(title.trim()).length > 255
    ) {
      const error = new Error("Not Valid Title");
      error.statusCode = 400;
      throw error;
    }
    const result = await repository.createTask(title.trim(), userId);
    return result;
  }

  async function removeTaskService(id, userId) {
    if (!Number.isInteger(id) || id <= 0) {
      const error = new Error("Not Valid Id");
      error.statusCode = 400;
      throw error;
    }

    const result = await repository.deleteTask(id, userId);
    if (!result) {
      const error = new Error("Task Not Found");
      error.statusCode = 404;
      throw error;
    }
    return result;
  }

  async function replaceTaskService(id, body, userId) {
    if (!Number.isInteger(id) || id <= 0) {
      const error = new Error("Not Valid Id");
      error.statusCode = 400;
      throw error;
    }

    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      const error = new Error("body must to be a object");
      error.statusCode = 400;
      throw error;
    }

    if (Object.keys(body).some((el) => el !== "title" && el !== "completed")) {
      const error = new Error("body must to have only title and completed");
      error.statusCode = 400;
      throw error;
    }
    const { title, completed } = body;
    if (title === undefined || completed === undefined) {
      const error = new Error("Title and Completed Required");
      error.statusCode = 400;
      throw error;
    }

    if (
      typeof title !== "string" ||
      !title.trim() ||
      Array.from(title.trim()).length > 255
    ) {
      const error = new Error(
        "Title must be a non-empty string with at most 255 characters",
      );
      error.statusCode = 400;
      throw error;
    }

    if (typeof completed !== "boolean") {
      const error = new Error("completed must be a boolean");
      error.statusCode = 400;
      throw error;
    }

    const result = await repository.updateTask(
      id,
      title.trim(),
      completed,
      userId,
    );
    if (!result) {
      const error = new Error("task not found");
      error.statusCode = 404;
      throw error;
    }

    return result;
  }

  async function editTaskService(id, body, userId) {
    if (!Number.isInteger(id) || id <= 0) {
      const error = new Error("Not Valid Id");
      error.statusCode = 400;
      throw error;
    }

    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      const error = new Error("body must to be a object");
      error.statusCode = 400;
      throw error;
    }

    if (Object.keys(body).some((el) => el !== "title" && el !== "completed")) {
      const error = new Error("body must to have only title and completed");
      error.statusCode = 400;
      throw error;
    }

    if (Object.keys(body).length === 0) {
      const error = new Error("At least one field is required");
      error.statusCode = 400;
      throw error;
    }

    if (
      Object.hasOwn(body, "title") &&
      (typeof body.title !== "string" ||
        !body.title.trim() ||
        Array.from(body.title.trim()).length > 255)
    ) {
      const error = new Error(
        "Title must be a non-empty string with at most 255 characters",
      );
      error.statusCode = 400;
      throw error;
    }

    if (
      Object.hasOwn(body, "completed") &&
      typeof body.completed !== "boolean"
    ) {
      const error = new Error("completed must be a boolean");
      error.statusCode = 400;
      throw error;
    }

    let { title, completed } = body;
    const oldTask = await repository.getTaskById(id, userId);
    if (!oldTask) {
      const error = new Error("task not found");
      error.statusCode = 404;
      throw error;
    }

    if (title === undefined) {
      title = oldTask.title;
    }
    if (completed === undefined) {
      completed = oldTask.completed;
    }

    const result = await repository.updateTask(
      id,
      title.trim(),
      completed,
      userId,
    );
    if (!result) {
      const error = new Error("Task Not Found");
      error.statusCode = 404;
      throw error;
    }

    return result;
  }

  return {
    getTasksService,
    getTaskByIdService,
    createTaskService,
    removeTaskService,
    replaceTaskService,
    editTaskService,
  };
}
