import { test, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import createApp from "../../src/app.js";
import pool from "../../src/config/database-testing.js";
const app = createApp(pool);
after(() => pool.end());

// Get /tasks tests
test("Get /tasks successfully", async () => {
  const newTask = await request(app)
    .post("/tasks")
    .send({ title: "Created Task" });
  try {
    const result = await request(app).get("/tasks");
    assert.strictEqual(result.statusCode, 200);
    assert.ok(result.body.some((el) => el.id === newTask.body.data.id));
  } finally {
    await request(app).delete(`/tasks/${newTask.body.data.id}`);
  }
});

// Get /tasks/:id tests
test("Get /tasks/:id task exist", async () => {
  const newTask = await request(app)
    .post("/tasks")
    .send({ title: "Created Task" });
  try {
    const result = await request(app).get(`/tasks/${newTask.body.data.id}`);
    assert.strictEqual(result.statusCode, 200);
    assert.deepStrictEqual(result.body, newTask.body.data);
  } finally {
    await request(app).delete(`/tasks/${newTask.body.data.id}`);
  }
});

test("Get /tasks/:id task not exist", async () => {
  const result = await request(app).get("/tasks/1000");
  assert.strictEqual(result.statusCode, 404);
  assert.deepStrictEqual(result.body, {
    status: "fail",
    message: "task not found",
  });
});

test("Get /tasks/:id with id not valid", async () => {
  const result = await request(app).get("/tasks/abc");
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "not vaild ID",
  });
});

// Post /tasks tests
test("Post /tasks with valid title", async () => {
  const result = await request(app).post("/tasks").send({ title: "New Task" });
  try {
    assert.strictEqual(result.statusCode, 201);
    assert.strictEqual(result.body.data.title, "New Task");
    assert.strictEqual(result.body.data.completed, false);
  } finally {
    await request(app).delete(`/tasks/${result.body.data.id}`);
  }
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
  const result = await request(app).post("/tasks").send({});
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "Not Valid Title",
  });
});

test("Post /tasks with invalid title", async () => {
  const result = await request(app).post("/tasks").send({ title: " " });
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "Not Valid Title",
  });
});

test("Post /tasks with title isn't a string", async () => {
  const result = await request(app).post("/tasks").send({ title: 123 });
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "Not Valid Title",
  });
});

test("Post /tasks with invalid request body", async () => {
  const result = await request(app).post("/tasks").send("invalid req body");
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "Invalid request body",
  });
});

// Delete /tasks/:id tests
test("Delete /tasks/:id  Delete successfully", async () => {
  const newTask = await request(app).post("/tasks").send({ title: "new Task" });
  const result = await request(app).delete(`/tasks/${newTask.body.data.id}`);
  assert.strictEqual(result.statusCode, 204);
  assert.deepStrictEqual(result.body, {});
});

test("Delete /tasks/:id Task doesn't exist", async () => {
  const result = await request(app).delete("/tasks/10000000");
  assert.strictEqual(result.statusCode, 404);
  assert.deepStrictEqual(result.body, {
    status: "fail",
    message: "Task Not Found",
  });
});

test("Delete /tasks/:id Invalid ID", async () => {
  const result = await request(app).delete("/tasks/abc");
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "Not Valid ID",
  });
});

// Put /tasks/:id tests
test("Put /tasks/:id Update task successfully", async () => {
  const newTask = await request(app)
    .post("/tasks")
    .send({ title: "created task" });
  try {
    const body = { title: "    Replace Task   ", completed: false };
    const result = await request(app)
      .put(`/tasks/${newTask.body.data.id}`)
      .send(body);
    assert.strictEqual(result.statusCode, 200);
    assert.strictEqual(result.body.data.title, "Replace Task");
    assert.strictEqual(result.body.data.completed, false);
    assert.strictEqual(result.body.data.id, newTask.body.data.id);
  } finally {
    await request(app).delete(`/tasks/${newTask.body.data.id}`);
  }
});

test("Put /tasks/:id Update task that doesn't exist", async () => {
  const body = { title: "Replace Task", completed: false };
  const result = await request(app).put("/tasks/10000").send(body);
  assert.strictEqual(result.statusCode, 404);
  assert.deepStrictEqual(result.body, {
    status: "fail",
    message: "task not found",
  });
});

test("Put /tasks/:id Update with invalid ID", async () => {
  const body = { title: "Replace Task", completed: false };
  const result = await request(app).put("/tasks/abc").send(body);
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "not vaild ID",
  });
});

test("Put /tasks/:id Update with ID = 0", async () => {
  const body = { title: "Replace Task", completed: false };
  const result = await request(app).put("/tasks/0").send(body);
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "not vaild ID",
  });
});

test("Put /tasks/:id Update with missing title", async () => {
  const newTask = await request(app).post("/tasks").send({ title: "new Task" });
  try {
    const body = { completed: false };
    const result = await request(app)
      .put(`/tasks/${newTask.body.data.id}`)
      .send(body);
    assert.strictEqual(result.statusCode, 400);
    assert.deepStrictEqual(result.body, {
      message: "Title and Completed Required",
    });
  } finally {
    await request(app).delete(`/tasks/${newTask.body.data.id}`);
  }
});

test("Put /tasks/:id Update with missing completed", async () => {
  const newTask = await request(app)
    .post("/tasks")
    .send({ title: "created task" });
  try {
    const body = { title: "Replace Task" };
    const result = await request(app)
      .put(`/tasks/${newTask.body.data.id}`)
      .send(body);
    assert.strictEqual(result.statusCode, 400);
    assert.deepStrictEqual(result.body, {
      message: "Title and Completed Required",
    });
  } finally {
    await request(app).delete(`/tasks/${newTask.body.data.id}`);
  }
});

test("Put /tasks/:id Update with empty title", async () => {
  const newTask = await request(app)
    .post("/tasks")
    .send({ title: "created task" });
  try {
    const body = { title: " ", completed: false };
    const result = await request(app)
      .put(`/tasks/${newTask.body.data.id}`)
      .send(body);
    assert.strictEqual(result.statusCode, 400);
    assert.deepStrictEqual(result.body, {
      message: "Title must be non empty string",
    });
  } finally {
    await request(app).delete(`/tasks/${newTask.body.data.id}`);
  }
});

test("Put /tasks/:id Update with title that isn't a string", async () => {
  const newTask = await request(app)
    .post("/tasks")
    .send({ title: "created task" });
  try {
    const body = { title: 123, completed: false };
    const result = await request(app)
      .put(`/tasks/${newTask.body.data.id}`)
      .send(body);
    assert.strictEqual(result.statusCode, 400);
    assert.deepStrictEqual(result.body, {
      message: "Title must be non empty string",
    });
  } finally {
    await request(app).delete(`/tasks/${newTask.body.data.id}`);
  }
});

test("Put /tasks/:id Update with completed that isn't a boolean", async () => {
  const newTask = await request(app)
    .post("/tasks")
    .send({ title: "created task" });
  try {
    const body = { title: "123", completed: "false" };
    const result = await request(app)
      .put(`/tasks/${newTask.body.data.id}`)
      .send(body);
    assert.strictEqual(result.statusCode, 400);
    assert.deepStrictEqual(result.body, {
      message: "completed must be a boolean",
    });
  } finally {
    await request(app).delete(`/tasks/${newTask.body.data.id}`);
  }
});

test("Put /tasks/:id Update with extra unexpected field", async () => {
  const newTask = await request(app)
    .post("/tasks")
    .send({ title: "created task" });
  try {
    const body = { title: "123", completed: false, name: "Ahmed" };
    const result = await request(app)
      .put(`/tasks/${newTask.body.data.id}`)
      .send(body);
    assert.strictEqual(result.statusCode, 400);
    assert.deepStrictEqual(result.body, {
      message: "body must to have only title and completed",
    });
  } finally {
    await request(app).delete(`/tasks/${newTask.body.data.id}`);
  }
});

test("Put /tasks/:id Update with empty request body", async () => {
  const newTask = await request(app)
    .post("/tasks")
    .send({ title: "created task" });
  try {
    const body = {};
    const result = await request(app)
      .put(`/tasks/${newTask.body.data.id}`)
      .send(body);
    assert.strictEqual(result.statusCode, 400);
    assert.deepStrictEqual(result.body, {
      message: "Title and Completed Required",
    });
  } finally {
    await request(app).delete(`/tasks/${newTask.body.data.id}`);
  }
});

test("Put /tasks/:id Update with invalid request body", async () => {
  const newTask = await request(app)
    .post("/tasks")
    .send({ title: "created task" });
  try {
    let body = [];
    const result = await request(app)
      .put(`/tasks/${newTask.body.data.id}`)
      .send(body);
    assert.strictEqual(result.statusCode, 400);
    assert.deepStrictEqual(result.body, {
      message: "body must to be a object",
    });
  } finally {
    await request(app).delete(`/tasks/${newTask.body.data.id}`);
  }
});

// Patch /tasks/:id tests
test("Patch /tasks/:id Update title successfully", async () => {
  const newTask = await request(app)
    .post("/tasks")
    .send({ title: "created task" });

  try {
    const body = { title: "Updated Title" };
    const result = await request(app)
      .patch(`/tasks/${newTask.body.data.id}`)
      .send(body);
    assert.strictEqual(result.statusCode, 200);
    assert.strictEqual(result.body.data.title, "Updated Title");
    assert.strictEqual(result.body.data.completed, false);
  } finally {
    await request(app).delete(`/tasks/${newTask.body.data.id}`);
  }
});

test("Patch /tasks/:id Update completed successfully", async () => {
  const newTask = await request(app)
    .post("/tasks")
    .send({ title: "created task" });
  try {
    const body = { completed: true };
    const result = await request(app)
      .patch(`/tasks/${newTask.body.data.id}`)
      .send(body);
    assert.strictEqual(result.statusCode, 200);
    assert.strictEqual(result.body.data.title, "created task");
    assert.strictEqual(result.body.data.completed, true);
  } finally {
    await request(app).delete(`/tasks/${newTask.body.data.id}`);
  }
});

test("Patch /tasks/:id Update title and completed together", async () => {
  const newTask = await request(app)
    .post("/tasks")
    .send({ title: "created task" });
  try {
    const body = { title: "Updated Title", completed: true };
    const result = await request(app)
      .patch(`/tasks/${newTask.body.data.id}`)
      .send(body);
    assert.strictEqual(result.statusCode, 200);
    assert.strictEqual(result.body.data.title, "Updated Title");
    assert.strictEqual(result.body.data.completed, true);
  } finally {
    await request(app).delete(`/tasks/${newTask.body.data.id}`);
  }
});

test("Patch /tasks/:id Update task that doesn't exist", async () => {
  const body = { title: "Updated Title" };
  const result = await request(app).patch(`/tasks/100000`).send(body);
  assert.strictEqual(result.statusCode, 404);
  assert.deepStrictEqual(result.body, {
    status: "fail",
    message: "task not found",
  });
});

test("Patch /tasks/:id Update with invalid ID", async () => {
  const body = { title: "Updated Title" };
  const result = await request(app).patch("/tasks/abc").send(body);
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "not vaild ID",
  });
});

test("Patch /tasks/:id Update with ID = 0", async () => {
  const body = { title: "Updated Title" };
  const result = await request(app).patch("/tasks/0").send(body);
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "not vaild ID",
  });
});

test("Patch /tasks/:id Update with negative ID", async () => {
  const body = { title: "Updated Title" };
  const result = await request(app).patch("/tasks/-1").send(body);
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "not vaild ID",
  });
});

test("Patch /tasks/:id Update with empty request body", async () => {
  const body = {};
  const result = await request(app).patch("/tasks/1").send(body);
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "At least one field is required",
  });
});

test("Patch /tasks/:id Update with invalid request body", async () => {
  const body = [];
  const result = await request(app).patch("/tasks/1").send(body);
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "body must to be a object",
  });
});

test("Patch /tasks/:id Update with null request body", async () => {
  const body = null;
  const result = await request(app).patch("/tasks/1").send(body);
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "body must to be a object",
  });
});

test("Patch /tasks/:id Update with empty title", async () => {
  const body = { title: "   " };
  const result = await request(app).patch("/tasks/1").send(body);
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "Title must be non empty string",
  });
});

test("Patch /tasks/:id Update with title that isn't a string", async () => {
  const body = { title: 123 };
  const result = await request(app).patch("/tasks/1").send(body);
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "Title must be non empty string",
  });
});

test("Patch /tasks/:id Update with completed that isn't a boolean", async () => {
  const body = { completed: 123 };
  const result = await request(app).patch("/tasks/1").send(body);
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "completed must to be a boolean",
  });
});

test("Patch /tasks/:id Update with extra unexpected field", async () => {
  const body = { completed: 123, name: "ahmed" };
  const result = await request(app).patch("/tasks/1").send(body);
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "body must to have only title and completed",
  });
});

test("Patch /tasks/:id Update with both title and completed invalid", async () => {
  const body = { completed: 123, title: "  " };
  const result = await request(app).patch("/tasks/1").send(body);
  assert.strictEqual(result.statusCode, 400);
  assert.deepStrictEqual(result.body, {
    message: "Title must be non empty string",
  });
});
