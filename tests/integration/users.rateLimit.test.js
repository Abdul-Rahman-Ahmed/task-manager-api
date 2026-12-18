import test, { after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { pool } from "../helpers/app.js";
import createApp from "../../src/app.js";
import {
  registerLimiter,
  loginLimiter,
} from "../../src/middleware/rateLimit.js";

const app = createApp(pool, { registerLimiter, loginLimiter });

after(() => pool.end());

test("login more than 5 times", async () => {
  const result1 = await request(app).post("/users/login").send();
  const result2 = await request(app).post("/users/login").send();
  const result3 = await request(app).post("/users/login").send();
  const result4 = await request(app).post("/users/login").send();
  const result5 = await request(app).post("/users/login").send();
  const result = await request(app).post("/users/login").send();

  assert.strictEqual(result1.status, 400);
  assert.deepStrictEqual(result1.body, {
    status: "fail",
    message: "Invalid input: expected object, received undefined",
  });
  assert.strictEqual(result2.status, 400);
  assert.deepStrictEqual(result2.body, {
    status: "fail",
    message: "Invalid input: expected object, received undefined",
  });
  assert.strictEqual(result3.status, 400);
  assert.deepStrictEqual(result3.body, {
    status: "fail",
    message: "Invalid input: expected object, received undefined",
  });
  assert.strictEqual(result4.status, 400);
  assert.deepStrictEqual(result4.body, {
    status: "fail",
    message: "Invalid input: expected object, received undefined",
  });
  assert.strictEqual(result5.status, 400);
  assert.deepStrictEqual(result5.body, {
    status: "fail",
    message: "Invalid input: expected object, received undefined",
  });
  assert.strictEqual(result.status, 429);
  assert.deepStrictEqual(result.body, {
    status: "fail",
    message: "Too many login attempts. Please try again later.",
  });
});

test("register more than 10 times", async () => {
  const result1 = await request(app).post("/users").send();
  const result2 = await request(app).post("/users").send();
  const result3 = await request(app).post("/users").send();
  const result4 = await request(app).post("/users").send();
  const result5 = await request(app).post("/users").send();
  const result6 = await request(app).post("/users").send();
  const result7 = await request(app).post("/users").send();
  const result8 = await request(app).post("/users").send();
  const result9 = await request(app).post("/users").send();
  const result10 = await request(app).post("/users").send();
  const result = await request(app).post("/users").send();

  assert.strictEqual(result1.status, 400);
  assert.deepStrictEqual(result1.body, {
    status: "fail",
    message: "Invalid input: expected object, received undefined",
  });
  assert.strictEqual(result2.status, 400);
  assert.deepStrictEqual(result2.body, {
    status: "fail",
    message: "Invalid input: expected object, received undefined",
  });
  assert.strictEqual(result3.status, 400);
  assert.deepStrictEqual(result3.body, {
    status: "fail",
    message: "Invalid input: expected object, received undefined",
  });
  assert.strictEqual(result4.status, 400);
  assert.deepStrictEqual(result4.body, {
    status: "fail",
    message: "Invalid input: expected object, received undefined",
  });
  assert.strictEqual(result5.status, 400);
  assert.deepStrictEqual(result5.body, {
    status: "fail",
    message: "Invalid input: expected object, received undefined",
  });
  assert.strictEqual(result6.status, 400);
  assert.deepStrictEqual(result6.body, {
    status: "fail",
    message: "Invalid input: expected object, received undefined",
  });
  assert.strictEqual(result7.status, 400);
  assert.deepStrictEqual(result7.body, {
    status: "fail",
    message: "Invalid input: expected object, received undefined",
  });
  assert.strictEqual(result8.status, 400);
  assert.deepStrictEqual(result8.body, {
    status: "fail",
    message: "Invalid input: expected object, received undefined",
  });
  assert.strictEqual(result9.status, 400);
  assert.deepStrictEqual(result9.body, {
    status: "fail",
    message: "Invalid input: expected object, received undefined",
  });
  assert.strictEqual(result10.status, 400);
  assert.deepStrictEqual(result10.body, {
    status: "fail",
    message: "Invalid input: expected object, received undefined",
  });
  assert.strictEqual(result.status, 429);
  assert.deepStrictEqual(result.body, {
    status: "fail",
    message: "Too many register attempts. Please try again later.",
  });
});
