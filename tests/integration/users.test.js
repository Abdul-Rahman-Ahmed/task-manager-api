import test, { after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app, { pool } from "../helpers/app.js";
import { comparePassword } from "../../src/utils/password.js";
import jwt from "jsonwebtoken";

after(() => pool.end());

test("Registration successfully", async () => {
  const email = `test-${crypto.randomUUID()}@gmail.com`;
  const password = "Password@#33";
  try {
    const result = await request(app).post("/users").send({
      email: email,
      password,
    });
    const existUser = await pool.query(
      `
      SELECT *
      FROM users
      WHERE email = $1;
      `,
      [email],
    );
    assert.strictEqual(result.status, 201);
    assert.strictEqual(result.body.email, email);
    assert.ok(result.body.id);
    assert.strictEqual(existUser.rowCount, 1);
    assert.strictEqual(Object.hasOwn(result.body, "hash_password"), false);
    assert.ok(Object.hasOwn(existUser.rows[0], "hash_password"));
    assert.strictEqual(
      await comparePassword(password, existUser.rows[0].hash_password),
      true,
    );
  } finally {
    await pool.query(
      `
      DELETE FROM users
      WHERE email = $1;
      `,
      [email],
    );
  }
});

test("Duplicate Registration", async () => {
  const email = `test-${crypto.randomUUID()}@gmail.com`;
  const password = "Password@#33";
  try {
    const firstResult = await request(app).post("/users").send({
      email: email,
      password,
    });
    const result = await request(app).post("/users").send({
      email: email,
      password,
    });

    const existUser = await pool.query(
      `
      SELECT *
      FROM users
      WHERE email = $1;
      `,
      [email],
    );

    assert.strictEqual(firstResult.status, 201);
    assert.strictEqual(result.status, 409);
    assert.strictEqual(result.body.status, "fail");
    assert.strictEqual(result.body.message, "User already exist");
    assert.strictEqual(existUser.rowCount, 1);
  } finally {
    await pool.query(
      `
      DELETE FROM users
      WHERE email = $1;
      `,
      [email],
    );
  }
});

test("Register with invalid email", async () => {
  const email = `wrongemail`;
  const password = "Password@#33";
  const result = await request(app).post("/users").send({
    email,
    password,
  });
  const existUser = await pool.query(
    `
    SELECT *
    FROM users
    WHERE email = $1;
    `,
    [email],
  );
  assert.strictEqual(existUser.rowCount, 0);
  assert.strictEqual(result.status, 400);
  assert.strictEqual(result.body.status, "fail");
});

test("Register with password less than 8 character", async () => {
  const email = `test-${crypto.randomUUID()}@gm.com`;
  const password = "pass";
  const result = await request(app).post("/users").send({
    email,
    password,
  });
  const existUser = await pool.query(
    `
    SELECT *
    FROM users
    WHERE email = $1;
    `,
    [email],
  );
  assert.strictEqual(existUser.rowCount, 0);
  assert.strictEqual(result.status, 400);
  assert.strictEqual(result.body.status, "fail");
  assert.strictEqual(
    result.body.message,
    "Password must be at least 8 characters long",
  );
});

test("Register with password not include uppercase letter", async () => {
  const email = `test${crypto.randomUUID()}@gm.com`;
  const password = "password";
  const result = await request(app).post("/users").send({
    email,
    password,
  });
  const existUser = await pool.query(
    `
    SELECT *
    FROM users
    WHERE email = $1;
    `,
    [email],
  );
  assert.strictEqual(existUser.rowCount, 0);
  assert.strictEqual(result.status, 400);
  assert.strictEqual(result.body.status, "fail");
  assert.strictEqual(
    result.body.message,
    "Must contain at least one uppercase letter",
  );
});

test("Register with password not include lowercase letter", async () => {
  const email = `test${crypto.randomUUID()}@gm.com`;
  const password = "PASSWORD";
  const result = await request(app).post("/users").send({
    email,
    password,
  });
  const existUser = await pool.query(
    `
    SELECT *
    FROM users
    WHERE email = $1;
    `,
    [email],
  );
  assert.strictEqual(existUser.rowCount, 0);
  assert.strictEqual(result.status, 400);
  assert.strictEqual(result.body.status, "fail");
  assert.strictEqual(
    result.body.message,
    "Must contain at least one lowercase letter",
  );
});

test("Register with password not include number", async () => {
  const email = `test${crypto.randomUUID()}@gm.com`;
  const password = "Password@@";
  const result = await request(app).post("/users").send({
    email,
    password,
  });
  const existUser = await pool.query(
    `
    SELECT *
    FROM users
    WHERE email = $1;
    `,
    [email],
  );
  assert.strictEqual(existUser.rowCount, 0);
  assert.strictEqual(result.status, 400);
  assert.strictEqual(result.body.status, "fail");
  assert.strictEqual(result.body.message, "Must contain at least one number");
});

test("Register with password not include special character", async () => {
  const email = `test${crypto.randomUUID()}@gm.com`;
  const password = "Password33";
  const result = await request(app).post("/users").send({
    email,
    password,
  });
  const existUser = await pool.query(
    `
    SELECT *
    FROM users
    WHERE email = $1;
    `,
    [email],
  );
  assert.strictEqual(existUser.rowCount, 0);
  assert.strictEqual(result.status, 400);
  assert.strictEqual(result.body.status, "fail");
  assert.strictEqual(
    result.body.message,
    "Must contain at least one special character",
  );
});

test("Login successfully", async () => {
  const email = `  test-${crypto.randomUUID()}@gmail.com  `;
  const password = "StrongPass@#33";
  const normalizeEmail = email.trim().toLowerCase();
  try {
    const user = await request(app).post("/users").send({ email, password });
    const login = await request(app)
      .post("/users/login")
      .send({ email, password });
    assert.strictEqual(user.status, 201);
    assert.strictEqual(user.body.email, normalizeEmail);
    assert.strictEqual(login.status, 200);
    assert.ok(login.body.accessToken);
    const decoded = jwt.verify(login.body.accessToken, process.env.JWT_SECRET);
    assert.strictEqual(decoded.sub, user.body.id);
    assert.ok(decoded.exp);
    assert.deepStrictEqual(login.body, {
      ...user.body,
      accessToken: login.body.accessToken,
    });
    assert.strictEqual(Object.hasOwn(login.body, "hash_password"), false);
  } finally {
    await pool.query(
      `
      DELETE FROM users
      WHERE email = $1;
      `,
      [normalizeEmail],
    );
  }
});

test("login with user not exist", async () => {
  const email = `test-${crypto.randomUUID()}@gm.com`;
  const password = "StrongPass@#33";
  const result = await request(app).post("/users/login").send({
    email,
    password,
  });
  assert.strictEqual(result.status, 401);
  assert.deepStrictEqual(result.body, {
    status: "fail",
    message: "Invalid email or password",
  });
});

test("login with wrong password", async () => {
  const email = `test-${crypto.randomUUID()}@gm.com`;
  const password = "StrongPass@#33";
  try {
    const register = await request(app)
      .post("/users")
      .send({ email, password });

    assert.strictEqual(register.status, 201);
    const login = await request(app)
      .post("/users/login")
      .send({ email, password: "password" });
    assert.strictEqual(login.status, 401);
    assert.deepStrictEqual(login.body, {
      status: "fail",
      message: "Invalid email or password",
    });
  } finally {
    await pool.query(
      `
      DELETE FROM users
      WHERE email = $1;
      `,
      [email.trim().toLowerCase()],
    );
  }
});
