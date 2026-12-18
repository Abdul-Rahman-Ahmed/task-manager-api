import createTasksService from "../../src/services/tasks.service.js";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

let mockTasks = [];
let repositoryCalls = 0;
let shouldServerError = false;
let shouldFailUpdate = false;
let recieveUserId = 0;

const mockRepository = {
  getAllTasks: async (userId) => {
    recieveUserId = userId;
    repositoryCalls++;
    if (shouldServerError) {
      throw new Error("Database Error");
    }
    return mockTasks.filter((el) => el.user_id === userId);
  },

  getTaskById: (id, userId) => {
    repositoryCalls++;
    recieveUserId = userId;
    if (shouldServerError) {
      throw new Error("Database Error");
    }
    return (
      mockTasks.find((task) => task.id === id && task.user_id === userId) ||
      null
    );
  },

  createTask: (title, userId) => {
    repositoryCalls++;
    recieveUserId = userId;
    if (shouldServerError) {
      throw new Error("Database Error");
    }

    let maxId = 0;
    for (const task of mockTasks) {
      if (task.id > maxId) {
        maxId = task.id;
      }
    }

    const newTask = {
      id: maxId + 1,
      title,
      completed: false,
      user_id: userId,
    };

    mockTasks.push(newTask);
    return newTask;
  },

  deleteTask: (id, userId) => {
    repositoryCalls++;
    recieveUserId = userId;
    if (shouldServerError) {
      throw new Error("Database Error");
    }
    let indexTask = null;

    const result = mockTasks.find((el, index) => {
      if (el.id === id && el.user_id === userId) {
        indexTask = index;
        return el;
      }
    });

    if (result === undefined) return null;

    mockTasks.splice(indexTask, 1);
    return result;
  },

  updateTask: (id, title, completed, userId) => {
    repositoryCalls++;
    recieveUserId = userId;
    if (shouldFailUpdate || shouldServerError) {
      throw new Error("Database Error");
    }

    let indexTask = null;

    const result = mockTasks.find((el, index) => {
      if (el.id === id && el.user_id === userId) {
        indexTask = index;
        return el;
      }
    });

    if (result === undefined) return null;

    const updatedTask = {
      id,
      title,
      completed,
      user_id: userId,
    };

    mockTasks[indexTask] = updatedTask;
    return updatedTask;
  },
};

const service = createTasksService(mockRepository);

beforeEach(() => {
  mockTasks = [];
  repositoryCalls = 0;
  shouldServerError = false;
  shouldFailUpdate = false;
  recieveUserId = 0;
});

// get all tasks
test("get all tasks with empty tasks", async () => {
  const result = await service.getTasksService(1);
  assert.strictEqual(repositoryCalls, 1);
  assert.strictEqual(recieveUserId, 1);
  assert.deepStrictEqual(result, []);
});

test("get all tasks", async () => {
  mockTasks = [
    {
      id: 1,
      title: "task",
      completed: true,
      user_id: 1,
    },
    {
      id: 1,
      title: "task",
      completed: true,
      user_id: 2,
    },
  ];
  const result = await service.getTasksService(1);
  assert.strictEqual(recieveUserId, 1);
  assert.strictEqual(repositoryCalls, 1);
  assert.deepStrictEqual(
    result,
    mockTasks.filter((el) => el.user_id === recieveUserId),
  );
});

test("get all tasks for another user", async () => {
  mockTasks = [
    {
      id: 1,
      title: "task",
      completed: true,
      user_id: 1,
    },
  ];
  const result = await service.getTasksService(2);
  assert.strictEqual(recieveUserId, 2);
  assert.strictEqual(repositoryCalls, 1);
  assert.strictEqual(result.length, 0);
});

test("get all tasks with error from DB", async () => {
  shouldServerError = true;
  await assert.rejects(service.getTasksService(1), (err) => {
    assert.strictEqual(err.message, "Database Error");
    assert.strictEqual(repositoryCalls, 1);
    assert.strictEqual(recieveUserId, 1);
    return true;
  });
});

// get task by id tests
test("get task by id = 0", async () => {
  await assert.rejects(service.getTaskByIdService(0, 1), (err) => {
    assert.strictEqual(err.statusCode, 400);
    assert.strictEqual(err.message, "Not Valid Id");
    assert.strictEqual(repositoryCalls, 0);
    return true;
  });
});

test("get task by id not exist", async () => {
  await assert.rejects(service.getTaskByIdService(1, 2), (err) => {
    assert.strictEqual(err.statusCode, 404);
    assert.strictEqual(err.message, "task not found");
    assert.strictEqual(repositoryCalls, 1);
    assert.strictEqual(recieveUserId, 2);
    return true;
  });
});

test("get task by valid id and data", async () => {
  mockTasks = [
    {
      id: 1,
      title: "Learn JS",
      completed: false,
      user_id: 2,
    },
  ];

  const result = await service.getTaskByIdService(1, 2);
  assert.deepStrictEqual(result, mockTasks[0]);
  assert.strictEqual(repositoryCalls, 1);
  assert.strictEqual(recieveUserId, 2);
});

test("get task by valid id and data but with another user", async () => {
  mockTasks = [
    {
      id: 1,
      title: "Learn JS",
      completed: false,
      user_id: 2,
    },
  ];

  await assert.rejects(service.getTaskByIdService(1, 1), (err) => {
    assert.strictEqual(err.statusCode, 404);
    assert.strictEqual(err.message, "task not found");
    assert.strictEqual(repositoryCalls, 1);
    assert.strictEqual(recieveUserId, 1);
    return true;
  });
});

test("get task by id with error from DB", async () => {
  shouldServerError = true;
  await assert.rejects(service.getTaskByIdService(1, 1), (err) => {
    assert.strictEqual(err.message, "Database Error");
    assert.strictEqual(repositoryCalls, 1);
    assert.strictEqual(recieveUserId, 1);
    return true;
  });
});

// create task tests
test("create task by invalid title", async () => {
  await assert.rejects(service.createTaskService(" ", 1), (err) => {
    assert.strictEqual(err.statusCode, 400);
    assert.strictEqual(err.message, "Not Valid Title");
    assert.strictEqual(repositoryCalls, 0);
    return true;
  });
});

test("create task by title more than 255", async () => {
  await assert.rejects(service.createTaskService("a".repeat(256), 1), (err) => {
    assert.strictEqual(err.statusCode, 400);
    assert.strictEqual(err.message, "Not Valid Title");
    assert.strictEqual(repositoryCalls, 0);
    return true;
  });
});

test("create task by valid title 255", async () => {
  const result = await service.createTaskService("v".repeat(255), 1);
  assert.deepStrictEqual(result, mockTasks[0]);
  assert.strictEqual(result.title, "v".repeat(255));
  assert.strictEqual(result.completed, false);
  assert.strictEqual(result.id, 1);
  assert.strictEqual(result.user_id, 1);
  assert.strictEqual(repositoryCalls, 1);
  assert.strictEqual(recieveUserId, 1);
});

test("create task by valid title", async () => {
  const result = await service.createTaskService("Valid", 1);
  assert.deepStrictEqual(result, mockTasks[0]);
  assert.strictEqual(result.title, "Valid");
  assert.strictEqual(result.completed, false);
  assert.strictEqual(result.id, 1);
  assert.strictEqual(result.user_id, 1);
  assert.strictEqual(repositoryCalls, 1);
  assert.strictEqual(recieveUserId, 1);
});

test("create task with error from DB", async () => {
  shouldServerError = true;
  await assert.rejects(service.createTaskService("task", 1), (err) => {
    assert.strictEqual(err.message, "Database Error");
    assert.strictEqual(repositoryCalls, 1);
    assert.strictEqual(recieveUserId, 1);
    return true;
  });
});

// remove task tests
test("remove task with invalid id", async () => {
  await assert.rejects(service.removeTaskService("1", 1), (err) => {
    assert.strictEqual(err.statusCode, 400);
    assert.strictEqual(err.message, "Not Valid Id");
    assert.strictEqual(repositoryCalls, 0);
    assert.strictEqual(recieveUserId, 0);
    return true;
  });
});

test("remove task not exist", async () => {
  mockTasks = [{ id: 1, title: "task", completed: false, user_id: 2 }];
  await assert.rejects(service.removeTaskService(2, 2), (err) => {
    assert.strictEqual(err.statusCode, 404);
    assert.strictEqual(err.message, "Task Not Found");
    assert.strictEqual(repositoryCalls, 1);
    assert.deepStrictEqual(mockTasks, [
      { id: 1, title: "task", completed: false, user_id: 2 },
    ]);
    return true;
  });
});

test("remove task", async () => {
  mockTasks = [{ id: 1, title: "hello", user_id: 2 }];
  const result = await service.removeTaskService(1, 2);
  assert.deepStrictEqual(result, { id: 1, title: "hello", user_id: 2 });
  assert.strictEqual(repositoryCalls, 1);
  assert.strictEqual(recieveUserId, 2);
  assert.deepStrictEqual(mockTasks, []);
});

test("remove task for another user", async () => {
  mockTasks = [{ id: 1, title: "hello", user_id: 2 }];
  await assert.rejects(service.removeTaskService(1, 1), (err) => {
    assert.strictEqual(err.statusCode, 404);
    assert.strictEqual(err.message, "Task Not Found");
    assert.strictEqual(repositoryCalls, 1);
    assert.strictEqual(recieveUserId, 1);
    assert.deepStrictEqual(mockTasks, [{ id: 1, title: "hello", user_id: 2 }]);
    return true;
  });
});

test("remove task with error from DB", async () => {
  shouldServerError = true;
  await assert.rejects(service.removeTaskService(1, 4), (err) => {
    assert.strictEqual(err.message, "Database Error");
    assert.strictEqual(repositoryCalls, 1);
    assert.strictEqual(recieveUserId, 4);
    return true;
  });
});

// replace task tests
test("replace task with wrong id", async () => {
  await assert.rejects(service.replaceTaskService("1", null, 2), (err) => {
    assert.strictEqual(err.statusCode, 400);
    assert.strictEqual(err.message, "Not Valid Id");
    assert.strictEqual(repositoryCalls, 0);
    assert.strictEqual(recieveUserId, 0);
    return true;
  });
});

test("replace task with wrong body", async () => {
  await assert.rejects(service.replaceTaskService(1, [], 2), (err) => {
    assert.strictEqual(err.statusCode, 400);
    assert.strictEqual(err.message, "body must to be a object");
    assert.strictEqual(repositoryCalls, 0);
    assert.strictEqual(recieveUserId, 0);
    return true;
  });
});

test("replace task with wrong proprety", async () => {
  await assert.rejects(
    service.replaceTaskService(
      1,
      {
        name: "learn",
        completed: false,
        id: 2,
      },
      2,
    ),
    (err) => {
      assert.strictEqual(err.statusCode, 400);
      assert.strictEqual(
        err.message,
        "body must to have only title and completed",
      );
      assert.strictEqual(repositoryCalls, 0);
      assert.strictEqual(recieveUserId, 0);
      return true;
    },
  );
});

test("replace task with only title", async () => {
  await assert.rejects(
    service.replaceTaskService(
      1,
      {
        title: "learn",
      },
      2,
    ),
    (err) => {
      assert.strictEqual(err.statusCode, 400);
      assert.strictEqual(err.message, "Title and Completed Required");
      assert.strictEqual(repositoryCalls, 0);
      assert.strictEqual(recieveUserId, 0);
      return true;
    },
  );
});

test("replace task with empty title", async () => {
  await assert.rejects(
    service.replaceTaskService(
      1,
      {
        title: " ",
        completed: false,
      },
      1,
    ),
    (err) => {
      assert.strictEqual(err.statusCode, 400);
      assert.strictEqual(
        err.message,
        "Title must be a non-empty string with at most 255 characters",
      );
      assert.strictEqual(repositoryCalls, 0);
      assert.strictEqual(recieveUserId, 0);
      return true;
    },
  );
});

test("replace task with wrong completed", async () => {
  await assert.rejects(
    service.replaceTaskService(
      1,
      {
        title: "Success",
        completed: "false",
      },
      2,
    ),
    (err) => {
      assert.strictEqual(err.statusCode, 400);
      assert.strictEqual(err.message, "completed must be a boolean");
      assert.strictEqual(repositoryCalls, 0);
      assert.strictEqual(recieveUserId, 0);
      return true;
    },
  );
});

test("replace task with task not exists", async () => {
  await assert.rejects(
    service.replaceTaskService(
      1,
      {
        title: "Success",
        completed: false,
      },
      1,
    ),
    (err) => {
      assert.strictEqual(err.statusCode, 404);
      assert.strictEqual(err.message, "task not found");
      assert.strictEqual(repositoryCalls, 1);
      assert.strictEqual(recieveUserId, 1);
      return true;
    },
  );
});

test("replace task with title more than 255", async () => {
  mockTasks = [{ id: 1, title: "task", completed: true, user_id: 1 }];
  await assert.rejects(
    service.replaceTaskService(
      1,
      {
        title: "a".repeat(256),
        completed: false,
      },
      1,
    ),
    (err) => {
      assert.strictEqual(err.statusCode, 400);
      assert.strictEqual(
        err.message,
        "Title must be a non-empty string with at most 255 characters",
      );
      assert.strictEqual(repositoryCalls, 0);
      assert.strictEqual(recieveUserId, 0);
      return true;
    },
  );
});

test("replace task with correct data", async () => {
  mockTasks = [{ id: 1, title: "task", completed: true, user_id: 1 }];
  const result = await service.replaceTaskService(
    1,
    {
      title: "Success",
      completed: false,
    },
    1,
  );

  assert.strictEqual(result.title, "Success");
  assert.strictEqual(result.completed, false);
  assert.strictEqual(result.id, 1);
  assert.strictEqual(repositoryCalls, 1);
  assert.strictEqual(recieveUserId, 1);
  assert.strictEqual(mockTasks[0].title, "Success");
  assert.strictEqual(mockTasks[0].completed, false);
  assert.strictEqual(mockTasks[0].id, 1);
});

test("replace task for another user", async () => {
  mockTasks = [{ id: 1, title: "task", completed: true, user_id: 1 }];

  await assert.rejects(
    service.replaceTaskService(
      1,
      {
        title: "Success",
        completed: false,
      },
      2,
    ),
    (err) => {
      assert.strictEqual(err.statusCode, 404);
      assert.strictEqual(err.message, "task not found");
      assert.strictEqual(repositoryCalls, 1);
      assert.strictEqual(recieveUserId, 2);
      return true;
    },
  );
});

test("replace task with error from DB", async () => {
  shouldServerError = true;
  await assert.rejects(
    service.replaceTaskService(
      1,
      {
        title: "task",
        completed: false,
      },
      1,
    ),
    (err) => {
      assert.strictEqual(err.message, "Database Error");
      assert.strictEqual(repositoryCalls, 1);
      assert.strictEqual(recieveUserId, 1);
      return true;
    },
  );
});

// edit task tests
test("edit task with wrong id", async () => {
  await assert.rejects(service.editTaskService("1", null, 1), (err) => {
    assert.strictEqual(err.statusCode, 400);
    assert.strictEqual(err.message, "Not Valid Id");
    assert.strictEqual(repositoryCalls, 0);
    assert.strictEqual(recieveUserId, 0);
    return true;
  });
});

test("edit task with wrong body", async () => {
  await assert.rejects(service.editTaskService(1, [], 1), (err) => {
    assert.strictEqual(err.statusCode, 400);
    assert.strictEqual(err.message, "body must to be a object");
    assert.strictEqual(repositoryCalls, 0);
    assert.strictEqual(recieveUserId, 0);
    return true;
  });
});

test("edit task with wrong proprety", async () => {
  await assert.rejects(
    service.editTaskService(
      1,
      {
        name: "learn",
        completed: false,
        id: 2,
        user_id: 1,
      },
      1,
    ),
    (err) => {
      assert.strictEqual(err.statusCode, 400);
      assert.strictEqual(
        err.message,
        "body must to have only title and completed",
      );
      assert.strictEqual(repositoryCalls, 0);
      assert.strictEqual(recieveUserId, 0);
      return true;
    },
  );
});

test("edit task without any proprety", async () => {
  await assert.rejects(service.editTaskService(1, {}, 1), (err) => {
    assert.strictEqual(err.statusCode, 400);
    assert.strictEqual(err.message, "At least one field is required");
    assert.strictEqual(repositoryCalls, 0);
    assert.strictEqual(recieveUserId, 0);
    return true;
  });
});

test("edit task with empty title", async () => {
  await assert.rejects(
    service.editTaskService(
      1,
      {
        title: " ",
      },
      1,
    ),
    (err) => {
      assert.strictEqual(err.statusCode, 400);
      assert.strictEqual(
        err.message,
        "Title must be a non-empty string with at most 255 characters",
      );
      assert.strictEqual(repositoryCalls, 0);
      assert.strictEqual(recieveUserId, 0);
      return true;
    },
  );
});

test("edit task with title more than 255 character", async () => {
  await assert.rejects(
    service.editTaskService(
      1,
      {
        title: "a".repeat(256),
      },
      1,
    ),
    (err) => {
      assert.strictEqual(err.statusCode, 400);
      assert.strictEqual(
        err.message,
        "Title must be a non-empty string with at most 255 characters",
      );
      assert.strictEqual(repositoryCalls, 0);
      assert.strictEqual(recieveUserId, 0);
      return true;
    },
  );
});

test("edit task with wrong completed", async () => {
  await assert.rejects(
    service.editTaskService(
      1,
      {
        completed: "false",
      },
      1,
    ),
    (err) => {
      assert.strictEqual(err.statusCode, 400);
      assert.strictEqual(err.message, "completed must be a boolean");
      assert.strictEqual(repositoryCalls, 0);
      assert.strictEqual(recieveUserId, 0);
      return true;
    },
  );
});

test("edit task with task not exists", async () => {
  await assert.rejects(
    service.editTaskService(
      1,
      {
        completed: false,
      },
      1,
    ),
    (err) => {
      assert.strictEqual(err.statusCode, 404);
      assert.strictEqual(err.message, "task not found");
      assert.strictEqual(repositoryCalls, 1);
      assert.strictEqual(recieveUserId, 1);
      return true;
    },
  );
});

test("edit task with title", async () => {
  mockTasks = [{ id: 1, title: "task", completed: false, user_id: 1 }];
  const result = await service.editTaskService(
    1,
    {
      title: "Success",
    },
    1,
  );
  assert.strictEqual(result.title, "Success");
  assert.strictEqual(result.id, 1);
  assert.strictEqual(repositoryCalls, 2);
  assert.strictEqual(recieveUserId, 1);
  assert.strictEqual(mockTasks[0].title, "Success");
  assert.strictEqual(mockTasks[0].id, 1);
});

test("edit task for another user", async () => {
  mockTasks = [{ id: 1, title: "task", completed: false, user_id: 1 }];
  await assert.rejects(
    service.editTaskService(
      1,
      {
        completed: false,
      },
      2,
    ),
    (err) => {
      assert.strictEqual(err.statusCode, 404);
      assert.strictEqual(err.message, "task not found");
      assert.strictEqual(repositoryCalls, 1);
      assert.strictEqual(recieveUserId, 2);
      return true;
    },
  );
});

test("edit task with completed", async () => {
  mockTasks = [{ id: 1, title: "hello world", completed: false, user_id: 1 }];
  const result = await service.editTaskService(
    1,
    {
      completed: true,
    },
    1,
  );
  assert.strictEqual(result.completed, true);
  assert.strictEqual(result.title, "hello world");
  assert.strictEqual(result.id, 1);
  assert.strictEqual(repositoryCalls, 2);
  assert.strictEqual(recieveUserId, 1);
  assert.strictEqual(mockTasks[0].completed, true);
  assert.strictEqual(mockTasks[0].title, "hello world");
  assert.strictEqual(mockTasks[0].id, 1);
});

test("edit task with error from DB", async () => {
  mockTasks = [{ id: 1, title: "task", completed: false, user_id: 1 }];
  shouldFailUpdate = true;
  await assert.rejects(
    service.editTaskService(1, { completed: true }, 1),
    (err) => {
      assert.strictEqual(err.message, "Database Error");
      assert.strictEqual(repositoryCalls, 2);
      assert.strictEqual(recieveUserId, 1);
      return true;
    },
  );
});
