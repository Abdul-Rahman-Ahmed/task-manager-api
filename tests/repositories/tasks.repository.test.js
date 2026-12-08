import { createTasksRepository } from "./../../src/repositories/tasks.repository.js";
import pool from "../../src/config/database-testing.js";
import assert from "node:assert/strict";
import test, { after } from "node:test";

const { getAllTasks, getTaskById, createTask, updateTask, deleteTask } =
  createTasksRepository(pool);

// get tasks tests
test("getAllTasks", async () => {
  const task = await createTask("Test getAllTasks");
  try {
    const result = await getAllTasks();
    assert.ok(Array.isArray(result));
    assert.ok(result.some((el) => el.id === task.id));
  } finally {
    await deleteTask(task.id);
  }
});

// create task tests
test("create task successfully", async () => {
  const result = await createTask("Learn PostgreSQL");
  try {
    assert.ok(result);
    assert.equal(typeof result, "object");
    assert.strictEqual(result.title, "Learn PostgreSQL");
    assert.strictEqual(result.completed, false);
    assert.ok(result.id);
  } finally {
    await deleteTask(result.id);
  }
});

// get task by id tests
test("get task by id exists", async () => {
  const task = await createTask("created Task");
  try {
    const result = await getTaskById(task.id);
    assert.deepStrictEqual(result, task);
  } finally {
    await deleteTask(task.id);
  }
});

test("get task by id not exists", async () => {
  const result = await getTaskById(-1);
  assert.equal(result, null);
});

// update task tests
test("update existing task", async () => {
  const task = await createTask("New Task");
  try {
    const result = await updateTask(task.id, "Updated Task", true);
    assert.strictEqual(task.id, result.id);
    assert.strictEqual(result.title, "Updated Task");
    assert.strictEqual(result.completed, true);
  } finally {
    await deleteTask(task.id);
  }
});

test("update non-existing task", async () => {
  const result = await updateTask(-1, "Updated Task", true);
  assert.strictEqual(result, null);
});

// delete task tests
test("delete existing task", async () => {
  const task = await createTask("New Task");
  const result = await deleteTask(task.id);
  const getTask = await getTaskById(task.id);
  assert.deepStrictEqual(task, result);
  assert.strictEqual(getTask, null);
});

test("delete non-existing task", async () => {
  const result = await deleteTask(-1);
  assert.strictEqual(result, null);
});

after(async () => await pool.end());
