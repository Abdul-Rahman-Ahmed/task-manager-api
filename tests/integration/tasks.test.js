import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app, { pool } from "../helpers/app.js";
import jwt from "jsonwebtoken";
let user;

before(async () => {
  user = await request(app)
    .post("/users")
    .send({
      email: `Test-${crypto.randomUUID()}@gm.com`,
      password: "StrongPass@#33",
    });
  assert.strictEqual(user.statusCode, 201);
});

function withAuth(
  req,
  userToken = user.body,
  expiresIn = process.env.JWT_EXPIRES_IN,
) {
  const token = jwt.sign({ sub: userToken.id }, process.env.JWT_SECRET, {
    expiresIn,
  });

  return req.set("Authorization", `Bearer ${token}`);
}

// Get /tasks tests
test("Get /tasks successfully", async () => {
  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "Created Task" }),
  );
  try {
    const result = await withAuth(request(app).get("/tasks"));
    assert.strictEqual(result.statusCode, 200);
    assert.ok(result.body.some((el) => el.id === newTask.body.data.id));
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
  }
});

test("Get /tasks with another user", async () => {
  const userB = await request(app)
    .post("/users")
    .send({
      email: `test${crypto.randomUUID()}@gm.com`,
      password: "StrongPass@#33",
    });

  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "Created Task" }),
  );

  try {
    const result = await withAuth(request(app).get("/tasks"), userB.body);
    assert.strictEqual(result.statusCode, 200);
    assert.strictEqual(result.body.length, 0);
    const secondResult = await withAuth(request(app).get("/tasks"));
    assert.strictEqual(secondResult.statusCode, 200);
    assert.ok(
      secondResult.body.some((task) => task.id === newTask.body.data.id),
    );
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
    await pool.query(
      `
      DELETE FROM users
      WHERE id = $1;
      `,
      [userB.body.id],
    );
  }
});

test("Get /tasks without token", async () => {
  const result = await request(app).get("/tasks");
  assert.strictEqual(result.statusCode, 401);
  assert.deepStrictEqual(result.body, {
    status: "fail",
    message: "missing token",
  });
});

test("Get /tasks with expired token", async () => {
  const result = await withAuth(request(app).get("/tasks"), user.body, "-1s");
  assert.strictEqual(result.statusCode, 401);
  assert.deepStrictEqual(result.body, {
    status: "fail",
    message: "Invalid or expired token",
  });
});

test("Get /tasks with wrong payload", async () => {
  const result = await withAuth(request(app).get("/tasks"), {});
  assert.strictEqual(result.statusCode, 401);
  assert.deepStrictEqual(result.body, {
    status: "fail",
    message: "Invalid Token",
  });
});

test("Get /tasks with malformed authorization header", async () => {
  const result = await request(app)
    .get("/tasks")
    .set("Authorization", "basic some-token");
  assert.strictEqual(result.statusCode, 401);
  assert.deepStrictEqual(result.body, {
    status: "fail",
    message: "Invalid Token",
  });
});

test("Get /tasks with invalid token", async () => {
  const result = await request(app)
    .get("/tasks")
    .set("Authorization", "bearer fake-token");
  assert.strictEqual(result.statusCode, 401);
  assert.deepStrictEqual(result.body, {
    status: "fail",
    message: "Invalid or expired token",
  });
});

// Get /tasks/:id tests
test("Get /tasks/:id task exist", async () => {
  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "Created Task" }),
  );
  try {
    const result = await withAuth(
      request(app).get(`/tasks/${newTask.body.data.id}`),
    );
    assert.strictEqual(result.statusCode, 200);
    assert.deepStrictEqual(result.body, newTask.body.data);
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
  }
});

test("Get /tasks/:id task with another user", async () => {
  const userB = await request(app)
    .post("/users")
    .send({
      email: `Test-${crypto.randomUUID()}@gm.com`,
      password: "StrongPass@#3314",
    });

  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "Created Task" }),
  );

  try {
    const result = await withAuth(
      request(app).get(`/tasks/${newTask.body.data.id}`),
      userB.body,
    );
    assert.strictEqual(result.statusCode, 404);
    assert.deepStrictEqual(result.body, {
      message: "task not found",
      status: "fail",
    });
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
    await pool.query(
      `
      DELETE FROM users
      WHERE id = $1;
      `,
      [userB.body.id],
    );
  }
});

test("Get /tasks/:id without token", async () => {
  const result = await request(app).get("/tasks/1");
  assert.strictEqual(result.statusCode, 401);
  assert.deepStrictEqual(result.body, {
    status: "fail",
    message: "missing token",
  });
});

test("Get /tasks/:id task not exist", async () => {
  const task = await withAuth(
    request(app).post("/tasks").send({ title: "task" }),
  );
  try {
    const result = await withAuth(
      request(app).get(`/tasks/${task.body.data.id + 1}`),
    );
    assert.strictEqual(result.statusCode, 404);
    assert.deepStrictEqual(result.body, {
      status: "fail",
      message: "task not found",
    });
  } finally {
    await withAuth(request(app).delete(`/tasks/${task.body.data.id}`));
  }
});

test("Get /tasks/:id with id not valid", async () => {
  const result = await withAuth(request(app).get("/tasks/abc"));
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "not vaild ID",
  });
});

// Post /tasks tests
test("Post /tasks with valid title", async () => {
  const result = await withAuth(
    request(app).post("/tasks").send({ title: "New Task" }),
  );
  try {
    assert.strictEqual(result.statusCode, 201);
    assert.strictEqual(result.body.data.title, "New Task");
    assert.strictEqual(result.body.data.completed, false);
    assert.strictEqual(result.body.data.user_id, user.body.id);
  } finally {
    await withAuth(request(app).delete(`/tasks/${result.body.data.id}`));
  }
});

test("Post /tasks without token", async () => {
  const result = await request(app).post("/tasks").send({ title: "New Task" });
  assert.strictEqual(result.statusCode, 401);
  assert.deepStrictEqual(result.body, {
    status: "fail",
    message: "missing token",
  });
});

test("Post /tasks should return 400 for malformed JSON", async () => {
  const result = await request(app)
    .post("/tasks")
    .set("Content-Type", "application/json")
    .send(`{ "title":`);
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    status: "fail",
    message: "Unexpected end of JSON input",
  });
});

test("Post /tasks missing title", async () => {
  const result = await withAuth(request(app).post("/tasks").send({}));
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "Not Valid Title",
  });
});

test("Post /tasks title more than 255", async () => {
  const result = await withAuth(
    request(app)
      .post("/tasks")
      .send({ title: "a".repeat(256) }),
  );
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "Not Valid Title",
    status: "fail",
  });
});

test("Post /tasks with user_id in request body", async () => {
  const userB = await request(app)
    .post("/users")
    .send({
      email: `test${crypto.randomUUID()}@gm.com`,
      password: "StrongPass@#33",
    });
  const result = await withAuth(
    request(app)
      .post("/tasks")
      .send({ title: "my taks", user_id: userB.body.id }),
  );
  try {
    assert.strictEqual(result.statusCode, 201);
    assert.deepStrictEqual(result.body.data.user_id, user.body.id);
  } finally {
    await pool.query(
      `
      DELETE FROM users
      WHERE id = $1;
      `,
      [userB.body.id],
    );
    await withAuth(request(app).delete(`/tasks/${result.body.data.id}`));
  }
});

test("Post /tasks with invalid title", async () => {
  const result = await withAuth(
    request(app).post("/tasks").send({ title: " " }),
  );
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "Not Valid Title",
  });
});

test("Post /tasks with title isn't a string", async () => {
  const result = await withAuth(
    request(app).post("/tasks").send({ title: 123 }),
  );
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "Not Valid Title",
  });
});

test("Post /tasks with invalid request body", async () => {
  const result = await withAuth(
    request(app).post("/tasks").send("invalid req body"),
  );
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "Invalid request body",
  });
});

// Delete /tasks/:id tests
test("Delete /tasks/:id  Delete successfully", async () => {
  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "new Task" }),
  );
  const result = await withAuth(
    request(app).delete(`/tasks/${newTask.body.data.id}`),
  );
  assert.strictEqual(result.statusCode, 204);
  assert.deepStrictEqual(result.body, {});
});

test("Delete /tasks/:id Delete task for another user", async () => {
  const userB = await request(app)
    .post("/users")
    .send({
      email: `test-${crypto.randomUUID()}@gm.com`,
      password: "StrongPass@#33",
    });

  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "new Task" }),
  );

  try {
    const result = await withAuth(
      request(app).delete(`/tasks/${newTask.body.data.id}`),
      userB.body,
    );
    assert.strictEqual(result.statusCode, 404);
    assert.deepStrictEqual(result.body, {
      status: "fail",
      message: "Task Not Found",
    });

    const getTask = await withAuth(
      request(app).get(`/tasks/${newTask.body.data.id}`),
    );
    assert.strictEqual(getTask.statusCode, 200);
    assert.deepStrictEqual(getTask.body, newTask.body.data);
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
    await pool.query(
      `
        DELETE FROM users
        WHERE id = $1;
        `,
      [userB.body.id],
    );
  }
});

test("Delete /tasks/:id Delete without token", async () => {
  const result = await request(app).delete(`/tasks/1`);
  assert.strictEqual(result.statusCode, 401);
  assert.deepStrictEqual(result.body, {
    status: "fail",
    message: "missing token",
  });
});

test("Delete /tasks/:id Task doesn't exist", async () => {
  const task = await withAuth(
    request(app).post("/tasks").send({ title: "task" }),
  );

  try {
    const result = await withAuth(
      request(app).delete(`/tasks/${task.body.data.id + 1}`),
    );
    assert.strictEqual(result.statusCode, 404);
    assert.deepStrictEqual(result.body, {
      status: "fail",
      message: "Task Not Found",
    });
  } finally {
    await withAuth(request(app).delete(`/tasks/${task.body.data.id}`));
  }
});

test("Delete /tasks/:id Invalid ID", async () => {
  const result = await withAuth(request(app).delete("/tasks/abc"));
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "Not Valid ID",
  });
});

// Put /tasks/:id tests
test("Put /tasks/:id Update task successfully", async () => {
  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "created task" }),
  );
  try {
    const body = { title: "    Replace Task   ", completed: false };
    const result = await withAuth(
      request(app).put(`/tasks/${newTask.body.data.id}`).send(body),
    );
    assert.strictEqual(result.statusCode, 200);
    assert.strictEqual(result.body.data.title, "Replace Task");
    assert.strictEqual(result.body.data.completed, false);
    assert.strictEqual(result.body.data.id, newTask.body.data.id);
    assert.strictEqual(result.body.data.user_id, user.body.id);
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
  }
});

test("Put /tasks/:id Update task for another user", async () => {
  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "created task" }),
  );

  const userB = await request(app)
    .post("/users")
    .send({
      email: `test-${crypto.randomUUID()}@gm.com`,
      password: "StrongPass@#33",
    });

  try {
    const body = { title: "    Replace Task   ", completed: false };
    const result = await withAuth(
      request(app).put(`/tasks/${newTask.body.data.id}`).send(body),
      userB.body,
    );
    assert.strictEqual(result.statusCode, 404);
    assert.deepStrictEqual(result.body, {
      status: "fail",
      message: "task not found",
    });

    const getTask = await withAuth(
      request(app).get(`/tasks/${newTask.body.data.id}`),
    );
    assert.strictEqual(getTask.statusCode, 200);
    assert.deepStrictEqual(getTask.body, newTask.body.data);
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
    await pool.query(
      `
      DELETE FROM users
      WHERE id = $1;
      `,
      [userB.body.id],
    );
  }
});

test("Put /tasks/:id Update without token", async () => {
  const body = { title: "    Replace Task   ", completed: false };
  const result = await request(app).put(`/tasks/1`).send(body);
  assert.strictEqual(result.statusCode, 401);
  assert.deepStrictEqual(result.body, {
    status: "fail",
    message: "missing token",
  });
});

test("Put /tasks/:id Update task that doesn't exist", async () => {
  const body = { title: "Replace Task", completed: false };
  const task = await withAuth(
    request(app).post("/tasks").send({ title: "task" }),
  );
  try {
    const result = await withAuth(
      request(app)
        .put(`/tasks/${task.body.data.id + 1}`)
        .send(body),
    );
    assert.strictEqual(result.statusCode, 404);
    assert.deepStrictEqual(result.body, {
      status: "fail",
      message: "task not found",
    });
  } finally {
    await withAuth(request(app).delete(`/tasks/${task.body.data.id}`));
  }
});

test("Put /tasks/:id Update with invalid ID", async () => {
  const body = { title: "Replace Task", completed: false };
  const result = await withAuth(request(app).put("/tasks/abc").send(body));
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "not vaild ID",
  });
});

test("Put /tasks/:id Update with ID = 0", async () => {
  const body = { title: "Replace Task", completed: false };
  const result = await withAuth(request(app).put("/tasks/0").send(body));
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "not vaild ID",
  });
});

test("Put /tasks/:id Update title more than 255", async () => {
  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "new Task" }),
  );
  try {
    const body = { completed: false, title: "a".repeat(256) };
    const result = await withAuth(
      request(app).put(`/tasks/${newTask.body.data.id}`).send(body),
    );
    assert.strictEqual(result.statusCode, 400);
    assert.deepStrictEqual(result.body, {
      message: "Title must be a non-empty string with at most 255 characters",
      status: "fail",
    });
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
  }
});

test("Put /tasks/:id Update with missing title", async () => {
  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "new Task" }),
  );
  try {
    const body = { completed: false };
    const result = await withAuth(
      request(app).put(`/tasks/${newTask.body.data.id}`).send(body),
    );
    assert.strictEqual(result.statusCode, 400);
    assert.deepStrictEqual(result.body, {
      message: "Title and Completed Required",
    });
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
  }
});

test("Put /tasks/:id Update with missing completed", async () => {
  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "created task" }),
  );
  try {
    const body = { title: "Replace Task" };
    const result = await withAuth(
      request(app).put(`/tasks/${newTask.body.data.id}`).send(body),
    );
    assert.strictEqual(result.statusCode, 400);
    assert.deepStrictEqual(result.body, {
      message: "Title and Completed Required",
    });
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
  }
});

test("Put /tasks/:id Update with empty title", async () => {
  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "created task" }),
  );
  try {
    const body = { title: " ", completed: false };
    const result = await withAuth(
      request(app).put(`/tasks/${newTask.body.data.id}`).send(body),
    );
    assert.strictEqual(result.statusCode, 400);
    assert.deepStrictEqual(result.body, {
      message: "Title must be non empty string",
    });
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
  }
});

test("Put /tasks/:id Update with title that isn't a string", async () => {
  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "created task" }),
  );
  try {
    const body = { title: 123, completed: false };
    const result = await withAuth(
      request(app).put(`/tasks/${newTask.body.data.id}`).send(body),
    );
    assert.strictEqual(result.statusCode, 400);
    assert.deepStrictEqual(result.body, {
      message: "Title must be non empty string",
    });
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
  }
});

test("Put /tasks/:id Update with completed that isn't a boolean", async () => {
  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "created task" }),
  );
  try {
    const body = { title: "123", completed: "false" };
    const result = await withAuth(
      request(app).put(`/tasks/${newTask.body.data.id}`).send(body),
    );
    assert.strictEqual(result.statusCode, 400);
    assert.deepStrictEqual(result.body, {
      message: "completed must be a boolean",
    });
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
  }
});

test("Put /tasks/:id Update with extra unexpected field", async () => {
  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "created task" }),
  );
  try {
    const body = { title: "123", completed: false, name: "Ahmed" };
    const result = await withAuth(
      request(app).put(`/tasks/${newTask.body.data.id}`).send(body),
    );
    assert.strictEqual(result.statusCode, 400);
    assert.deepStrictEqual(result.body, {
      message: "body must to have only title and completed",
    });
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
  }
});

test("Put /tasks/:id Update with empty body", async () => {
  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "created task" }),
  );
  try {
    const body = {};
    const result = await withAuth(
      request(app).put(`/tasks/${newTask.body.data.id}`).send(body),
    );
    assert.strictEqual(result.statusCode, 400);
    assert.deepStrictEqual(result.body, {
      message: "Title and Completed Required",
    });
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
  }
});

test("Put /tasks/:id Update with invalid body", async () => {
  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "created task" }),
  );
  try {
    let body = [];
    const result = await withAuth(
      request(app).put(`/tasks/${newTask.body.data.id}`).send(body),
    );
    assert.strictEqual(result.statusCode, 400);
    assert.deepStrictEqual(result.body, {
      message: "body must to be a object",
    });
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
  }
});

// Patch /tasks/:id tests
test("Patch /tasks/:id Update title successfully", async () => {
  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "created task" }),
  );

  try {
    const body = { title: "Updated Title" };
    const result = await withAuth(
      request(app).patch(`/tasks/${newTask.body.data.id}`).send(body),
    );
    assert.strictEqual(result.statusCode, 200);
    assert.strictEqual(result.body.data.title, "Updated Title");
    assert.strictEqual(result.body.data.completed, false);
    assert.strictEqual(result.body.data.user_id, user.body.id);
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
  }
});

test("Patch /tasks/:id Update title for anoter user", async () => {
  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "created task" }),
  );
  const userB = await request(app)
    .post("/users")
    .send({
      email: `test${crypto.randomUUID()}@gm.com`,
      password: "StrongPass@#33",
    });
  try {
    const body = { title: "Updated Title" };
    const result = await withAuth(
      request(app).patch(`/tasks/${newTask.body.data.id}`).send(body),
      userB.body,
    );
    assert.strictEqual(result.statusCode, 404);
    assert.deepStrictEqual(result.body, {
      status: "fail",
      message: "task not found",
    });

    const getTask = await withAuth(
      request(app).get(`/tasks/${newTask.body.data.id}`),
    );
    assert.strictEqual(getTask.statusCode, 200);
    assert.deepStrictEqual(getTask.body, newTask.body.data);
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
    await pool.query(
      `
      DELETE FROM users
      WHERE id = $1;
      `,
      [userB.body.id],
    );
  }
});

test("Patch /tasks/:id Update without token", async () => {
  const body = { title: "    Replace Task   ", completed: false };
  const result = await request(app).patch(`/tasks/1`).send(body);
  assert.strictEqual(result.statusCode, 401);
  assert.deepStrictEqual(result.body, {
    status: "fail",
    message: "missing token",
  });
});

test("Patch /tasks/:id Update completed successfully", async () => {
  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "created task" }),
  );
  try {
    const body = { completed: true };
    const result = await withAuth(
      request(app).patch(`/tasks/${newTask.body.data.id}`).send(body),
    );
    assert.strictEqual(result.statusCode, 200);
    assert.strictEqual(result.body.data.title, "created task");
    assert.strictEqual(result.body.data.completed, true);
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
  }
});

test("Patch /tasks/:id Update title and completed together", async () => {
  const newTask = await withAuth(
    request(app).post("/tasks").send({ title: "created task" }),
  );
  try {
    const body = { title: "Updated Title", completed: true };
    const result = await withAuth(
      request(app).patch(`/tasks/${newTask.body.data.id}`).send(body),
    );
    assert.strictEqual(result.statusCode, 200);
    assert.strictEqual(result.body.data.title, "Updated Title");
    assert.strictEqual(result.body.data.completed, true);
  } finally {
    await withAuth(request(app).delete(`/tasks/${newTask.body.data.id}`));
  }
});

test("Patch /tasks/:id Update task that doesn't exist", async () => {
  const task = await withAuth(
    request(app).post("/tasks").send({ title: "task" }),
  );
  const body = { title: "Updated Title" };
  try {
    const result = await withAuth(
      request(app)
        .patch(`/tasks/${task.body.data.id + 1}`)
        .send(body),
    );
    assert.strictEqual(result.statusCode, 404);
    assert.deepStrictEqual(result.body, {
      status: "fail",
      message: "task not found",
    });
  } finally {
    await withAuth(request(app).delete(`/tasks/${task.body.data.id}`));
  }
});

test("Patch /tasks/:id Update with invalid ID", async () => {
  const body = { title: "Updated Title" };
  const result = await withAuth(request(app).patch("/tasks/abc").send(body));
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "not vaild ID",
  });
});

test("Patch /tasks/:id Update with ID = 0", async () => {
  const body = { title: "Updated Title" };
  const result = await withAuth(request(app).patch("/tasks/0").send(body));
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "not vaild ID",
  });
});

test("Patch /tasks/:id Update with negative ID", async () => {
  const body = { title: "Updated Title" };
  const result = await withAuth(request(app).patch("/tasks/-1").send(body));
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "not vaild ID",
  });
});

test("Patch /tasks/:id Update with empty body", async () => {
  const body = {};
  const result = await withAuth(request(app).patch("/tasks/1").send(body));
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "At least one field is required",
  });
});

test("Patch /tasks/:id Update with invalid body", async () => {
  const body = [];
  const result = await withAuth(request(app).patch("/tasks/1").send(body));
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "body must to be a object",
  });
});

test("Patch /tasks/:id Update with null body", async () => {
  const body = null;
  const result = await withAuth(request(app).patch("/tasks/1").send(body));
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "body must to be a object",
  });
});

test("Patch /tasks/:id Update with empty title", async () => {
  const body = { title: "   " };
  const result = await withAuth(request(app).patch("/tasks/1").send(body));
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "Title must be non empty string",
  });
});

test("Patch /tasks/:id Update with empty title", async () => {
  const body = { title: "a".repeat(256) };
  const result = await withAuth(request(app).patch("/tasks/1").send(body));
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "Title must be a non-empty string with at most 255 characters",
    status: "fail",
  });
});

test("Patch /tasks/:id Update with title that isn't a string", async () => {
  const body = { title: 123 };
  const result = await withAuth(request(app).patch("/tasks/1").send(body));
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "Title must be non empty string",
  });
});

test("Patch /tasks/:id Update with completed that isn't a boolean", async () => {
  const body = { completed: 123 };
  const result = await withAuth(request(app).patch("/tasks/1").send(body));
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "completed must to be a boolean",
  });
});

test("Patch /tasks/:id Update with extra unexpected field", async () => {
  const body = { completed: 123, name: "ahmed" };
  const result = await withAuth(request(app).patch("/tasks/1").send(body));
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "body must to have only title and completed",
  });
});

test("Patch /tasks/:id Update with both title and completed invalid", async () => {
  const body = { completed: 123, title: "  " };
  const result = await withAuth(request(app).patch("/tasks/1").send(body));
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "Title must be non empty string",
  });
});

after(async () => {
  await pool.query(
    `
    DELETE FROM users
    WHERE id = $1;
    `,
    [user.body.id],
  );
  await pool.end();
});
