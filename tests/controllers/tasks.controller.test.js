import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import createTasksController from "../../src/controllers/tasks.controller.js";

let tasks = [];

let nextCalled = 0;
let resCalled = 0;

let responseData;
let resStatus;

let shouldErr;
let nextError;

let taskResult;
let receivedId;
let receivedTitle;
let receivedBody;
let receivedUserId;

let res = {
  json(data) {
    resCalled++;
    return (responseData = data);
  },
  status(status) {
    resStatus = status;
    return this;
  },
  send() {
    resCalled++;
    return;
  },
};

let req = {
  params: {},
  body: {},
  user: { id: 10 },
};

function next(err) {
  nextCalled++;
  return (nextError = err);
}

beforeEach(() => {
  tasks = [];
  responseData = null;
  nextCalled = 0;
  resCalled = 0;
  shouldErr = false;
  resStatus = null;
  nextError = null;
  taskResult = null;
  receivedId = 0;
  receivedTitle = null;
  receivedBody = null;
  receivedUserId = null;

  req = {
    params: {},
    body: {},
    user: { id: 10 },
  };
});

const service = {
  getTasksService: async (userId) => {
    receivedUserId = userId;
    if (shouldErr) throw new Error("DataBase Failed");
    return tasks;
  },
  getTaskByIdService: async (id, userId) => {
    receivedUserId = userId;
    if (shouldErr) throw new Error("DataBase Failed");
    receivedId = id;
    if (!taskResult) {
      const error = new Error("task not found");
      error.statusCode = 404;
      throw error;
    }
    return taskResult;
  },
  createTaskService: async (title, userId) => {
    receivedUserId = userId;
    if (shouldErr) throw new Error("DataBase Failed");
    receivedTitle = title;
    return taskResult;
  },
  removeTaskService: async (id, userId) => {
    receivedUserId = userId;
    if (shouldErr) throw new Error("DataBase Failed");
    receivedId = id;
    return taskResult;
  },
  replaceTaskService: async (id, body, userId) => {
    receivedUserId = userId;
    if (shouldErr) throw new Error("DataBase Failed");
    receivedBody = body;
    receivedId = id;
    return taskResult;
  },
  editTaskService: async (id, body, userId) => {
    receivedUserId = userId;
    if (shouldErr) throw new Error("DataBase Failed");
    receivedBody = body;
    receivedId = id;
    return taskResult;
  },
};

const controller = createTasksController(service);

// get all tasks tests
test("get all tasks test", async () => {
  tasks = [
    {
      id: 1,
      title: "first",
      completed: false,
    },
    {
      id: 2,
      title: "second",
      completed: false,
    },
  ];
  await controller.getAllTasks(req, res, next);
  assert.deepStrictEqual(responseData, tasks);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(resCalled, 1);
  assert.strictEqual(receivedUserId, 10);
});

test("get all tasks test with database error", async () => {
  shouldErr = true;
  tasks = [
    {
      id: 1,
      title: "first",
      completed: false,
    },
    {
      id: 2,
      title: "second",
      completed: false,
    },
  ];

  await controller.getAllTasks(req, res, next);
  assert.strictEqual(nextError.message, "DataBase Failed");
  assert.strictEqual(resCalled, 0);
  assert.strictEqual(nextCalled, 1);
  assert.strictEqual(responseData, null);
  assert.strictEqual(receivedUserId, 10);
});

// get task by id tests
test("get task by id not found", async () => {
  req.params.id = 10;
  req.user.id = 8;
  await controller.getTaskById(req, res, next);
  assert.strictEqual(responseData, null);
  assert.strictEqual(nextCalled, 1);
  assert.strictEqual(nextError.statusCode, 404);
  assert.strictEqual(nextError.message, "task not found");
  assert.strictEqual(receivedUserId, 8);
  assert.strictEqual(receivedId, 10);
});

test("get task by id exist", async () => {
  tasks = [
    {
      id: 1,
      title: "first",
      completed: false,
    },
  ];
  req.params.id = "1";
  taskResult = tasks[0];
  await controller.getTaskById(req, res, next);
  assert.deepEqual(responseData, tasks[0]);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(resCalled, 1);
  assert.strictEqual(receivedId, 1);
  assert.strictEqual(receivedUserId, 10);
});

test("get task by id with database error", async () => {
  shouldErr = true;
  tasks = [
    {
      id: 1,
      title: "first",
      completed: false,
    },
    {
      id: 2,
      title: "second",
      completed: false,
    },
  ];
  req.params.id = "1";
  await controller.getTaskById(req, res, next);
  assert.strictEqual(nextError.message, "DataBase Failed");
  assert.strictEqual(resCalled, 0);
  assert.strictEqual(nextCalled, 1);
  assert.strictEqual(responseData, null);
  assert.strictEqual(resStatus, null);
  assert.strictEqual(receivedUserId, 10);
});

// create task tests
test("create task by valid title", async () => {
  req.body.title = "valid title";
  const now = new Date().toISOString();
  taskResult = {
    title: "valid title",
    completed: false,
    createdAt: now,
    updatedAt: now,
  };
  await controller.createTask(req, res, next);
  assert.strictEqual(resStatus, 201);
  assert.strictEqual(resCalled, 1);
  assert.strictEqual(receivedTitle, "valid title");
  assert.deepStrictEqual(responseData, {
    data: taskResult,
  });
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(receivedUserId, 10);
});

test("create task by valid title with err from database", async () => {
  shouldErr = true;
  req.body.title = "valid title";
  const now = new Date().toISOString();
  taskResult = {
    title: "valid title",
    completed: false,
    createdAt: now,
    updatedAt: now,
  };
  await controller.createTask(req, res, next);
  assert.strictEqual(nextError.message, "DataBase Failed");
  assert.strictEqual(resCalled, 0);
  assert.strictEqual(receivedTitle, null);
  assert.deepStrictEqual(responseData, null);
  assert.strictEqual(resStatus, null);
  assert.strictEqual(nextCalled, 1);
  assert.strictEqual(receivedUserId, 10);
});

// delete task tests
test("delete task with valid id", async () => {
  req.params.id = "1";
  tasks = [
    {
      id: 1,
      title: "task title",
      completed: false,
    },
  ];
  await controller.removeTask(req, res, next);
  assert.strictEqual(resCalled, 1);
  assert.strictEqual(resStatus, 204);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(nextError, null);
  assert.strictEqual(responseData, null);
  assert.strictEqual(receivedId, 1);
  assert.strictEqual(receivedUserId, 10);
});

test("delete task with valid id with err from database", async () => {
  shouldErr = true;
  req.params.id = "1";
  await controller.removeTask(req, res, next);
  assert.strictEqual(nextError.message, "DataBase Failed");
  assert.strictEqual(resCalled, 0);
  assert.strictEqual(receivedId, 0);
  assert.deepStrictEqual(responseData, null);
  assert.strictEqual(resStatus, null);
  assert.strictEqual(nextCalled, 1);
  assert.strictEqual(receivedUserId, 10);
});

// replace Task tests
test("replace task with valid id and body", async () => {
  req.params.id = "1";
  req.body = {
    title: "replaced title",
    completed: true,
  };

  taskResult = {
    title: "replaced title",
    completed: true,
  };

  await controller.replaceTask(req, res, next);
  assert.strictEqual(resCalled, 1);
  assert.strictEqual(resStatus, null);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(nextError, null);
  assert.deepStrictEqual(responseData, { data: taskResult });
  assert.strictEqual(receivedId, 1);
  assert.strictEqual(receivedBody, req.body);
  assert.strictEqual(receivedUserId, 10);
});

test("replace task with valid id with err from database", async () => {
  shouldErr = true;
  req.params.id = "1";
  req.body = {
    title: "replaced title",
    completed: true,
  };

  taskResult = {
    title: "replaced title",
    completed: true,
  };
  await controller.replaceTask(req, res, next);
  assert.strictEqual(nextError.message, "DataBase Failed");
  assert.strictEqual(resCalled, 0);
  assert.strictEqual(receivedId, 0);
  assert.strictEqual(receivedBody, null);
  assert.deepStrictEqual(responseData, null);
  assert.strictEqual(resStatus, null);
  assert.strictEqual(nextCalled, 1);
  assert.strictEqual(receivedUserId, 10);
});

// edit Task Tests
test("edit task with valid id and body", async () => {
  req.params.id = "1";
  req.body = {
    title: "replaced title",
  };

  taskResult = {
    title: "replaced title",
  };

  await controller.editTask(req, res, next);
  assert.strictEqual(resCalled, 1);
  assert.strictEqual(resStatus, null);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(nextError, null);
  assert.deepStrictEqual(responseData, { data: taskResult });
  assert.strictEqual(receivedId, 1);
  assert.strictEqual(receivedBody, req.body);
  assert.strictEqual(receivedUserId, 10);
});

test("edit task with valid id with err from database", async () => {
  shouldErr = true;
  req.params.id = "1";
  req.body = {
    title: "replaced title",
  };

  taskResult = {
    title: "replaced title",
  };
  await controller.editTask(req, res, next);
  assert.strictEqual(nextError.message, "DataBase Failed");
  assert.strictEqual(resCalled, 0);
  assert.strictEqual(receivedId, 0);
  assert.strictEqual(receivedBody, null);
  assert.deepStrictEqual(responseData, null);
  assert.strictEqual(resStatus, null);
  assert.strictEqual(nextCalled, 1);
  assert.strictEqual(receivedUserId, 10);
});
