import createTasksRepository from "./../../src/repositories/tasks.repository.js";
import { pool } from "../helpers/app.js";
import assert from "node:assert/strict";
import test, { after, before } from "node:test";

const { getAllTasks, getTaskById, createTask, updateTask, deleteTask } =
  createTasksRepository(pool);

let userAId;
let userBId;
before(async () => {
  const userA = await pool.query(`
        INSERT INTO users (email, hash_password)
        VALUES ('test-${crypto.randomUUID()}@gm.com', 'passssssssssssssssssssssssssssssss')
        RETURNING *;
        `);

  const userB = await pool.query(`
        INSERT INTO users (email, hash_password)
        VALUES ('test-${crypto.randomUUID()}@gm.com', 'passssssssssssssssssssssssssssssss')
        RETURNING *;
        `);

  userAId = userA.rows[0].id;
  userBId = userB.rows[0].id;
});

// get tasks tests
test("getAllTasks", async () => {
  const task = await createTask("Test getAllTasks", userAId);
  try {
    const result = await getAllTasks(userAId);
    assert.ok(Array.isArray(result));
    assert.ok(result.some((el) => el.id === task.id));
  } finally {
    await deleteTask(task.id, userAId);
  }
});

test("getAllTasks for another user", async () => {
  const task = await createTask("Test getAllTasks", userAId);
  try {
    const result = await getAllTasks(userBId);
    assert.strictEqual(result.length, 0);
  } finally {
    await deleteTask(task.id, userAId);
  }
});

// create task tests
test("create task successfully", async () => {
  const result = await createTask("Learn PostgreSQL", userAId);
  try {
    assert.ok(result);
    assert.equal(typeof result, "object");
    assert.strictEqual(result.title, "Learn PostgreSQL");
    assert.strictEqual(result.completed, false);
    assert.ok(result.id);
  } finally {
    await deleteTask(result.id, userAId);
  }
});

// get task by id tests
test("get task by id exists", async () => {
  const task = await createTask("created Task", userAId);
  try {
    const result = await getTaskById(task.id, userAId);
    assert.deepStrictEqual(result, task);
  } finally {
    await deleteTask(task.id, userAId);
  }
});

test("get task by id for another user", async () => {
  const task = await createTask("title", userAId);
  try {
    const result = await getTaskById(task.id, userBId);
    assert.equal(result, null);
  } finally {
    await deleteTask(task.id, userAId);
  }
});

test("get task by id not exists", async () => {
  const result = await getTaskById(-1, userAId);
  assert.equal(result, null);
});

// update task tests
test("update existing task", async () => {
  const task = await createTask("New Task", userAId);
  try {
    const result = await updateTask(task.id, "Updated Task", true, userAId);
    assert.strictEqual(task.id, result.id);
    assert.strictEqual(result.title, "Updated Task");
    assert.strictEqual(result.completed, true);
  } finally {
    await deleteTask(task.id, userAId);
  }
});

test("Update task by id for another user", async () => {
  const task = await createTask("title", userAId);
  try {
    const result = await updateTask(task.id, "Updated Task", true, userBId);
    assert.equal(result, null);
  } finally {
    await deleteTask(task.id, userAId);
  }
});

test("update non-existing task", async () => {
  const result = await updateTask(-1, "Updated Task", true, userAId);
  assert.strictEqual(result, null);
});

// delete task tests
test("delete existing task", async () => {
  const task = await createTask("New Task", userAId);
  const result = await deleteTask(task.id, userAId);
  const getTask = await getTaskById(task.id, userAId);
  assert.deepStrictEqual(task, result);
  assert.strictEqual(getTask, null);
});

test("delete task by id for another user", async () => {
  const task = await createTask("title", userAId);
  try {
    const result = await deleteTask(task.id, userBId);
    assert.equal(result, null);
  } finally {
    await deleteTask(task.id, userAId);
  }
});

test("delete non-existing task", async () => {
  const result = await deleteTask(-1, userAId);
  assert.strictEqual(result, null);
});

after(async () => {
  await pool.query(
    `
    DELETE FROM users
    WHERE id = $1;
    `,
    [userAId],
  );
  await pool.query(
    `
    DELETE FROM users
    WHERE id = $1;
    `,
    [userBId],
  );
  await pool.end();
});
