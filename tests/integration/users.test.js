import test, { after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app, { pool } from "../helpers/app.js";
import { comparePassword } from "../../src/utils/password.js";
import jwt from "jsonwebtoken";
import {
  generateRefreshToken,
  hashRefreshToken,
} from "../../src/utils/refreshToken.js";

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
      refreshToken: login.body.refreshToken,
    });
    assert.strictEqual(Object.hasOwn(login.body, "hash_password"), false);
    const session = await pool.query(
      `
      SELECT *
      FROM sessions
      WHERE user_id = $1;
      `,
      [user.body.id],
    );
    assert.strictEqual(session.rows.length, 1);
    assert.strictEqual(
      hashRefreshToken(login.body.refreshToken),
      session.rows[0].refresh_token_hash,
    );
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

test("refresh token successfully", async () => {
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

    const rotate = await request(app)
      .post("/users/refresh")
      .send({ refreshToken: login.body.refreshToken });
    assert.strictEqual(rotate.status, 200);
    assert.ok(rotate.body.accessToken);
    assert.ok(rotate.body.refreshToken);
    assert.notStrictEqual(rotate.body.refreshToken, login.body.refreshToken);
    const decodedAccess = jwt.verify(
      rotate.body.accessToken,
      process.env.JWT_SECRET,
    );
    assert.strictEqual(decodedAccess.sub, user.body.id);
    assert.ok(decodedAccess.exp);

    const session = await pool.query(
      `
      select * from sessions
      where user_id = $1
      ORDER BY id ASC;
      `,
      [user.body.id],
    );
    assert.strictEqual(session.rows.length, 2);
    assert.notStrictEqual(session.rows[0].revoked_at, null);
    assert.strictEqual(session.rows[1].revoked_at, null);
    assert.strictEqual(
      session.rows[0].refresh_token_hash,
      hashRefreshToken(login.body.refreshToken),
    );
    assert.strictEqual(
      session.rows[1].refresh_token_hash,
      hashRefreshToken(rotate.body.refreshToken),
    );
    const testOldRefresh = await request(app)
      .post("/users/refresh")
      .send({ refreshToken: login.body.refreshToken });

    assert.strictEqual(testOldRefresh.status, 401);
    assert.strictEqual(
      testOldRefresh.body.message,
      "Invalid or expired refresh token",
    );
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

test("refresh token with wrong refresh token", async () => {
  const before = await pool.query("SELECT COUNT(*) FROM sessions");
  const rotate = await request(app)
    .post("/users/refresh")
    .send({ refreshToken: "invalid-refresh-token" });
  const after = await pool.query("SELECT COUNT(*) FROM sessions");
  assert.strictEqual(rotate.status, 401);
  assert.strictEqual(rotate.body.status, "fail");
  assert.strictEqual(rotate.body.message, "Invalid or expired refresh token");
  assert.strictEqual(after.rows[0].count, before.rows[0].count);
});

test("refresh token with expires session", async () => {
  const email = `  test-${crypto.randomUUID()}@gmail.com  `;
  const password = "StrongPass@#33";
  const normalizeEmail = email.trim().toLowerCase();

  try {
    const user = await request(app).post("/users").send({ email, password });
    const refreshToken = generateRefreshToken();
    const createdAt = new Date();
    createdAt.setTime(createdAt.getTime() - 60_000);
    const expiresAt = new Date();
    expiresAt.setTime(expiresAt.getTime() - 30_000);

    const expiredSession = await pool.query(
      `
      INSERT INTO sessions (user_id, refresh_token_hash, created_at, expires_at)
      VALUES ($1, $2, $3, $4)
      RETURNING *;
      `,
      [
        user.body.id,
        hashRefreshToken(refreshToken),
        createdAt.toISOString(),
        expiresAt.toISOString(),
      ],
    );
    const rotate = await request(app)
      .post("/users/refresh")
      .send({ refreshToken: refreshToken });

    assert.strictEqual(rotate.status, 401);
    assert.strictEqual(rotate.body.message, "Invalid or expired refresh token");
    assert.strictEqual(rotate.body.status, "fail");

    const session = await pool.query(
      `
      select * from sessions
      where user_id = $1
      ORDER BY id ASC;
      `,
      [user.body.id],
    );
    assert.strictEqual(session.rows.length, 1);
    assert.strictEqual(session.rows[0].revoked_at, null);
    assert.deepStrictEqual(session.rows[0], expiredSession.rows[0]);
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

test("refresh token with revoked session", async () => {
  const email = `  test-${crypto.randomUUID()}@gmail.com  `;
  const password = "StrongPass@#33";
  const normalizeEmail = email.trim().toLowerCase();

  try {
    const user = await request(app).post("/users").send({ email, password });
    const refreshToken = generateRefreshToken();
    const revoked_at = new Date();
    revoked_at.setTime(revoked_at.getTime() - 60_000);
    const expiresAt = new Date();
    expiresAt.setTime(expiresAt.getTime() + 30_000);

    const revokedSession = await pool.query(
      `
      INSERT INTO sessions (user_id, refresh_token_hash, expires_at, revoked_at)
      VALUES ($1, $2, $3, $4)
      RETURNING *;
      `,
      [
        user.body.id,
        hashRefreshToken(refreshToken),
        expiresAt.toISOString(),
        revoked_at.toISOString(),
      ],
    );
    const rotate = await request(app)
      .post("/users/refresh")
      .send({ refreshToken: refreshToken });

    assert.strictEqual(rotate.status, 401);
    assert.strictEqual(rotate.body.message, "Invalid or expired refresh token");
    assert.strictEqual(rotate.body.status, "fail");

    const session = await pool.query(
      `
      select * from sessions
      where user_id = $1
      ORDER BY id ASC;
      `,
      [user.body.id],
    );
    assert.strictEqual(session.rows.length, 1);
    assert.strictEqual(
      new Date(session.rows[0].revoked_at).getTime(),
      revoked_at.getTime(),
    );
    assert.deepStrictEqual(session.rows[0], revokedSession.rows[0]);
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

test("refresh token Concurrent Requests", async () => {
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

    const rotatesRequest = await Promise.all([
      request(app)
        .post("/users/refresh")
        .send({ refreshToken: login.body.refreshToken }),
      request(app)
        .post("/users/refresh")
        .send({ refreshToken: login.body.refreshToken }),
    ]);
    const successedRequest = [];
    const failedRequest = [];

    rotatesRequest.forEach((el) => {
      el.status === 200 && successedRequest.push(el.body);
      el.body.status === "fail" && failedRequest.push(el);
    });

    assert.strictEqual(successedRequest.length, 1);
    assert.strictEqual(failedRequest.length, 1);
    const decodedAccess = jwt.verify(
      successedRequest[0].accessToken,
      process.env.JWT_SECRET,
    );
    assert.strictEqual(decodedAccess.sub, user.body.id);
    assert.ok(decodedAccess.exp);

    const session = await pool.query(
      `
      select * from sessions
      where user_id = $1
      ORDER BY id ASC;
      `,
      [user.body.id],
    );
    assert.strictEqual(session.rows.length, 2);
    assert.notStrictEqual(session.rows[0].revoked_at, null);
    assert.strictEqual(session.rows[1].revoked_at, null);
    assert.strictEqual(
      session.rows[0].refresh_token_hash,
      hashRefreshToken(login.body.refreshToken),
    );
    assert.strictEqual(
      session.rows[1].refresh_token_hash,
      hashRefreshToken(successedRequest[0].refreshToken),
    );

    assert.strictEqual(failedRequest[0].status, 401);
    assert.strictEqual(
      failedRequest[0].body.message,
      "Invalid or expired refresh token",
    );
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

test("logout successfully", async () => {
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

    const logout = await request(app)
      .post("/users/logout")
      .send({ refreshToken: login.body.refreshToken });
    assert.strictEqual(logout.status, 204);

    const session = await pool.query(
      `
      select * from sessions where refresh_token_hash = $1;
      `,
      [hashRefreshToken(login.body.refreshToken)],
    );
    assert.strictEqual(session.rows.length, 1);
    assert.notStrictEqual(session.rows[0].revoked_at, null);

    const rotate = await request(app)
      .post("/users/refresh")
      .send({ refreshToken: login.body.refreshToken });

    assert.strictEqual(rotate.status, 401);
    assert.strictEqual(rotate.body.message, "Invalid or expired refresh token");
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

test("logout with invalid refresh token", async () => {
  const logout = await request(app)
    .post("/users/logout")
    .send({ refreshToken: "wrong-refresh-token" });
  assert.strictEqual(logout.status, 401);
  assert.strictEqual(logout.body.message, "Invalid or expired refresh token");

  const session = await pool.query(
    `
      select * from sessions where refresh_token_hash = $1;
      `,
    [hashRefreshToken("wrong-refresh-token")],
  );
  assert.strictEqual(session.rows.length, 0);
});

test("logout with revoked refresh token", async () => {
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

    const logout = await request(app)
      .post("/users/logout")
      .send({ refreshToken: login.body.refreshToken });
    assert.strictEqual(logout.status, 204);

    const SecondTrylogout = await request(app)
      .post("/users/logout")
      .send({ refreshToken: login.body.refreshToken });
    assert.strictEqual(SecondTrylogout.status, 401);
    assert.strictEqual(
      SecondTrylogout.body.message,
      "Invalid or expired refresh token",
    );

    const session = await pool.query(
      `
      select * from sessions where refresh_token_hash = $1;
      `,
      [hashRefreshToken(login.body.refreshToken)],
    );
    assert.strictEqual(session.rows.length, 1);
    assert.notStrictEqual(session.rows[0].revoked_at, null);

    const rotate = await request(app)
      .post("/users/refresh")
      .send({ refreshToken: login.body.refreshToken });

    assert.strictEqual(rotate.status, 401);
    assert.strictEqual(rotate.body.message, "Invalid or expired refresh token");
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

test("logout from all sessions successfully", async () => {
  const email = `  test-${crypto.randomUUID()}@gmail.com  `;
  const password = "StrongPass@#33";
  const normalizeEmail = email.trim().toLowerCase();
  try {
    const user = await request(app).post("/users").send({ email, password });
    const firstLogin = await request(app)
      .post("/users/login")
      .send({ email, password });

    const secondLogin = await request(app)
      .post("/users/login")
      .send({ email, password });

    assert.strictEqual(user.status, 201);
    assert.strictEqual(user.body.email, normalizeEmail);
    assert.strictEqual(firstLogin.status, 200);
    assert.strictEqual(secondLogin.status, 200);
    assert.ok(firstLogin.body.accessToken);
    assert.ok(secondLogin.body.accessToken);
    const firstDecoded = jwt.verify(
      firstLogin.body.accessToken,
      process.env.JWT_SECRET,
    );
    const secondDecoded = jwt.verify(
      secondLogin.body.accessToken,
      process.env.JWT_SECRET,
    );
    assert.strictEqual(firstDecoded.sub, user.body.id);
    assert.strictEqual(secondDecoded.sub, user.body.id);
    assert.ok(firstDecoded.exp);
    assert.ok(secondDecoded.exp);

    const logout = await request(app)
      .post("/users/logout-all-sessions")
      .set("Authorization", `Bearer ${firstLogin.body.accessToken}`);
    assert.strictEqual(logout.status, 204);

    const sessions = await pool.query(
      `
      select * from sessions where user_id = $1 order by id ASC;
      `,
      [user.body.id],
    );
    assert.strictEqual(sessions.rows.length, 2);
    assert.notStrictEqual(sessions.rows[0].revoked_at, null);
    assert.notStrictEqual(sessions.rows[1].revoked_at, null);

    const firstRotate = await request(app)
      .post("/users/refresh")
      .send({ refreshToken: firstLogin.body.refreshToken });

    assert.strictEqual(firstRotate.status, 401);
    assert.strictEqual(
      firstRotate.body.message,
      "Invalid or expired refresh token",
    );
    const secondRotate = await request(app)
      .post("/users/refresh")
      .send({ refreshToken: secondLogin.body.refreshToken });

    assert.strictEqual(secondRotate.status, 401);
    assert.strictEqual(
      secondRotate.body.message,
      "Invalid or expired refresh token",
    );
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

test("logout from all sessions without access token", async () => {
  const email = `  test-${crypto.randomUUID()}@gmail.com  `;
  const password = "StrongPass@#33";
  const normalizeEmail = email.trim().toLowerCase();
  try {
    const user = await request(app).post("/users").send({ email, password });
    const firstLogin = await request(app)
      .post("/users/login")
      .send({ email, password });

    const secondLogin = await request(app)
      .post("/users/login")
      .send({ email, password });

    assert.strictEqual(user.status, 201);
    assert.strictEqual(user.body.email, normalizeEmail);
    assert.strictEqual(firstLogin.status, 200);
    assert.strictEqual(secondLogin.status, 200);
    assert.ok(firstLogin.body.accessToken);
    assert.ok(secondLogin.body.accessToken);
    const firstDecoded = jwt.verify(
      firstLogin.body.accessToken,
      process.env.JWT_SECRET,
    );
    const secondDecoded = jwt.verify(
      secondLogin.body.accessToken,
      process.env.JWT_SECRET,
    );
    assert.strictEqual(firstDecoded.sub, user.body.id);
    assert.strictEqual(secondDecoded.sub, user.body.id);
    assert.ok(firstDecoded.exp);
    assert.ok(secondDecoded.exp);

    const logout = await request(app).post("/users/logout-all-sessions");
    assert.strictEqual(logout.status, 401);
    assert.strictEqual(logout.body.message, "missing token");

    const sessions = await pool.query(
      `
      select * from sessions where user_id = $1 order by id ASC;
      `,
      [user.body.id],
    );
    assert.strictEqual(sessions.rows.length, 2);
    assert.strictEqual(sessions.rows[0].revoked_at, null);
    assert.strictEqual(sessions.rows[1].revoked_at, null);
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

test("logout from all sessions with invalid access token", async () => {
  const email = `  test-${crypto.randomUUID()}@gmail.com  `;
  const password = "StrongPass@#33";
  const normalizeEmail = email.trim().toLowerCase();
  try {
    const user = await request(app).post("/users").send({ email, password });
    const firstLogin = await request(app)
      .post("/users/login")
      .send({ email, password });

    const secondLogin = await request(app)
      .post("/users/login")
      .send({ email, password });

    assert.strictEqual(user.status, 201);
    assert.strictEqual(user.body.email, normalizeEmail);
    assert.strictEqual(firstLogin.status, 200);
    assert.strictEqual(secondLogin.status, 200);
    assert.ok(firstLogin.body.accessToken);
    assert.ok(secondLogin.body.accessToken);
    const firstDecoded = jwt.verify(
      firstLogin.body.accessToken,
      process.env.JWT_SECRET,
    );
    const secondDecoded = jwt.verify(
      secondLogin.body.accessToken,
      process.env.JWT_SECRET,
    );
    assert.strictEqual(firstDecoded.sub, user.body.id);
    assert.strictEqual(secondDecoded.sub, user.body.id);
    assert.ok(firstDecoded.exp);
    assert.ok(secondDecoded.exp);

    const logout = await request(app)
      .post("/users/logout-all-sessions")
      .set("Authorization", "Bearer invalid-access-token");
    assert.strictEqual(logout.status, 401);
    assert.strictEqual(logout.body.message, "Invalid or expired token");

    const sessions = await pool.query(
      `
      select * from sessions where user_id = $1 order by id ASC;
      `,
      [user.body.id],
    );
    assert.strictEqual(sessions.rows.length, 2);
    assert.strictEqual(sessions.rows[0].revoked_at, null);
    assert.strictEqual(sessions.rows[1].revoked_at, null);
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

test("logout from all sessions with expired access token", async () => {
  const email = `  test-${crypto.randomUUID()}@gmail.com  `;
  const password = "StrongPass@#33";
  const normalizeEmail = email.trim().toLowerCase();
  try {
    const user = await request(app).post("/users").send({ email, password });
    const firstLogin = await request(app)
      .post("/users/login")
      .send({ email, password });

    const secondLogin = await request(app)
      .post("/users/login")
      .send({ email, password });

    assert.strictEqual(user.status, 201);
    assert.strictEqual(user.body.email, normalizeEmail);
    assert.strictEqual(firstLogin.status, 200);
    assert.strictEqual(secondLogin.status, 200);
    assert.ok(firstLogin.body.accessToken);
    assert.ok(secondLogin.body.accessToken);
    const firstDecoded = jwt.verify(
      firstLogin.body.accessToken,
      process.env.JWT_SECRET,
    );
    const secondDecoded = jwt.verify(
      secondLogin.body.accessToken,
      process.env.JWT_SECRET,
    );
    assert.strictEqual(firstDecoded.sub, user.body.id);
    assert.strictEqual(secondDecoded.sub, user.body.id);
    assert.ok(firstDecoded.exp);
    assert.ok(secondDecoded.exp);

    const expiredToken = jwt.sign(
      { sub: user.body.id },
      process.env.JWT_SECRET,
      {
        expiresIn: "-3h",
      },
    );
    const logout = await request(app)
      .post("/users/logout-all-sessions")
      .set("Authorization", `Bearer ${expiredToken}`);
    assert.strictEqual(logout.status, 401);
    assert.strictEqual(logout.body.message, "Invalid or expired token");

    const sessions = await pool.query(
      `
      select * from sessions where user_id = $1 order by id ASC;
      `,
      [user.body.id],
    );
    assert.strictEqual(sessions.rows.length, 2);
    assert.strictEqual(sessions.rows[0].revoked_at, null);
    assert.strictEqual(sessions.rows[1].revoked_at, null);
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
