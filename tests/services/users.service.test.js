import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import createUsersService from "../../src/services/users.service.js";

let userResult = null;
let createUserCalls = 0;
let emailSearch = null;
let hashCalls = 0;
let shouldCreateUserErr = false;
let errCodeDB = null;
let DatabaseError = null;
let compareCalls = 0;
let validPass = true;
let plainPassword = null;
let hashPassword = null;
let generateTokenCalls = 0;

beforeEach(() => {
  userResult = null;
  createUserCalls = 0;
  emailSearch = null;
  hashCalls = 0;
  shouldCreateUserErr = false;
  errCodeDB = null;
  DatabaseError = null;
  compareCalls = 0;
  validPass = true;
  plainPassword = null;
  hashPassword = null;
  generateTokenCalls = 0;
});

const repository = {
  getUserByEmail: (email) => {
    emailSearch = email;
    return userResult;
  },

  createUser: (email) => {
    createUserCalls++;
    if (shouldCreateUserErr) {
      const error = new Error("Database error");
      error.code = errCodeDB;
      DatabaseError = error;
      throw error;
    }
    return { email };
  },
};

function fakePasswordHasher() {
  hashCalls++;
  return "hashPasswordddddddddddddddddd";
}

function fakePasswordCompare(plain_password, hash_password) {
  compareCalls++;
  plainPassword = plain_password;
  hashPassword = hash_password;
  return validPass;
}

function fakeGenerateToken() {
  generateTokenCalls++;
  return "fake-access-token";
}

const service = createUsersService(
  repository,
  fakePasswordHasher,
  fakePasswordCompare,
  fakeGenerateToken,
);

// Registration tests
test("Registration successfully test", async () => {
  const result = await service.registerUserService(
    "  aBdo@gm.com  ",
    "password",
  );
  assert.strictEqual(createUserCalls, 1);
  assert.strictEqual(emailSearch, "abdo@gm.com");
  assert.strictEqual(result.email, "abdo@gm.com");
  assert.strictEqual(hashCalls, 1);
  assert.strictEqual(Object.hasOwn(result, "hash_password"), false);
});

test("Registration by exist email", async () => {
  userResult = { email: "abdo@gm.com" };
  await assert.rejects(
    service.registerUserService("aBdo@gm.com", "password"),
    (err) => {
      assert.strictEqual(err.message, "User already exist");
      assert.strictEqual(err.statusCode, 409);
      assert.strictEqual(createUserCalls, 0);
      assert.strictEqual(hashCalls, 0);
      assert.strictEqual(emailSearch, "abdo@gm.com");
      return true;
    },
  );
});

test("Registration should create user return err", async () => {
  shouldCreateUserErr = true;
  await assert.rejects(
    service.registerUserService("  aBdo@gm.com  ", "password"),
    (err) => {
      assert.strictEqual(err.message, "Database error");
      assert.strictEqual(createUserCalls, 1);
      assert.strictEqual(hashCalls, 1);
      assert.strictEqual(emailSearch, "abdo@gm.com");
      return true;
    },
  );
});

test("Registration should create user return err code = 23505", async () => {
  shouldCreateUserErr = true;
  errCodeDB = "23505";
  await assert.rejects(
    service.registerUserService("  aBdo@gm.com  ", "password"),
    (err) => {
      assert.strictEqual(err.message, "User already exist");
      assert.strictEqual(err.statusCode, 409);
      assert.strictEqual(hashCalls, 1);
      assert.strictEqual(emailSearch, "abdo@gm.com");
      return true;
    },
  );
});

test("Registration should create user return err code = 08006", async () => {
  shouldCreateUserErr = true;
  errCodeDB = "08006";
  await assert.rejects(
    service.registerUserService("  aBdo@gm.com  ", "password"),
    (err) => {
      assert.strictEqual(err, DatabaseError);
      assert.strictEqual(err.message, "Database error");
      assert.strictEqual(err.code, "08006");
      assert.strictEqual(hashCalls, 1);
      assert.strictEqual(emailSearch, "abdo@gm.com");
      return true;
    },
  );
});

// login tests
test("Login successfully test", async () => {
  const email = `  test-${crypto.randomUUID()}@gm.com  `;
  const password = "StrongPass@#33";
  const now = new Date().toISOString();
  userResult = {
    id: 1,
    email: email.trim(),
    hash_password: "existing-hashed-password",
    created_at: now,
    updated_at: now,
  };
  const result = await service.loginUserService(email, password);

  assert.strictEqual(emailSearch, email.trim().toLowerCase());
  assert.strictEqual(plainPassword, password);
  assert.strictEqual(hashPassword, "existing-hashed-password");
  assert.strictEqual(result.email, email.trim().toLowerCase());
  assert.strictEqual(compareCalls, 1);
  assert.strictEqual(hashCalls, 0);
  assert.strictEqual(generateTokenCalls, 1);
  assert.strictEqual(result.id, 1);
  assert.strictEqual(result.accessToken, "fake-access-token");
  assert.strictEqual(Object.hasOwn(result, "hash_password"), false);
});

test("login with user not exist", async () => {
  const email = `  test-${crypto.randomUUID()}@gm.com  `;
  const password = "StrongPass@#33";

  await assert.rejects(service.loginUserService(email, password), (err) => {
    assert.strictEqual(emailSearch, email.trim().toLowerCase());
    assert.strictEqual(err.message, "Invalid email or password");
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(compareCalls, 0);
    assert.strictEqual(hashCalls, 0);
    assert.strictEqual(createUserCalls, 0);
    assert.strictEqual(generateTokenCalls, 0);
    return true;
  });
});

test("login with incorrect password", async () => {
  const email = `  test-${crypto.randomUUID()}@gm.com  `;
  const now = new Date().toISOString();
  userResult = {
    id: 1,
    email: email.trim(),
    hash_password: "existing-hashed-password",
    created_at: now,
    updated_at: now,
  };
  validPass = false;
  await assert.rejects(service.loginUserService(email, "password"), (err) => {
    assert.strictEqual(emailSearch, email.trim().toLowerCase());
    assert.strictEqual(err.message, "Invalid email or password");
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(compareCalls, 1);
    assert.strictEqual(plainPassword, "password");
    assert.strictEqual(hashPassword, "existing-hashed-password");
    assert.strictEqual(generateTokenCalls, 0);
    return true;
  });
});
