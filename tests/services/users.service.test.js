import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import createUsersService from "../../src/services/users.service.js";
import createSessionsService from "../../src/services/sessions.service.js";
import dotenv from "dotenv";
import { hashRefreshToken } from "../../src/utils/refreshToken.js";

dotenv.config({ path: ".env.test" });

let userResult;
let createUserCalls;
let emailSearch;
let hashCalls;
let shouldCreateUserErr;
let errCodeDB;
let DatabaseError;
let compareCalls;
let validPass;
let plainPassword;
let hashPassword;
let generateTokenCalls;
let receivedUserId;
let receivedHashedRefreshToken;
let receivedRefreshTokenHash;
let receivedExpiresAt;
let receivedId;
let shouldNotExistSession;
let shouldSessionRevoked;
let shouldSessionExpired;
let receivedOldRefreshToken;
let receivedNewRefreshToken;
let shouldFailRotation;
let shouldUnexpectedStatus;
let shouldError;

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
  receivedHashedRefreshToken = null;
  receivedExpiresAt = null;
  receivedUserId = null;
  receivedRefreshTokenHash = null;
  receivedId = null;
  shouldNotExistSession = false;
  shouldSessionRevoked = false;
  shouldSessionExpired = false;
  receivedOldRefreshToken = null;
  receivedNewRefreshToken = null;
  shouldFailRotation = false;
  shouldUnexpectedStatus = false;
  shouldError = false;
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

const SessionRepository = {
  createSession: async (userId, hashedRefreshToken, expires_at) => {
    if (shouldError) {
      const error = new Error("error from database");
      error.statusCode = 500;
      throw error;
    }
    receivedUserId = userId;
    receivedHashedRefreshToken = hashedRefreshToken;
    receivedExpiresAt = expires_at;
    return { user_id: userId, expires_at };
  },

  getSessionByTokenHash: async (refreshTokenHash) => {
    if (shouldNotExistSession) {
      return null;
    }
    receivedRefreshTokenHash = refreshTokenHash;
    if (shouldSessionRevoked)
      return {
        refreshTokenHash,
        revoked_at: new Date(Date.now() - 60_000).toISOString(),
      };

    if (shouldSessionExpired)
      return {
        refreshTokenHash,
        expires_at: new Date(Date.now() - 60_000).toISOString(),
      };
    return {
      id: 1,
      user_id: 1,
      refreshTokenHash,
      revoked_at: null,
      expires_at: new Date(Date.now() + 60_000).toISOString(),
    };
  },

  revokeSession: async (id) => {
    receivedId = id;
    return { id };
  },

  revokeAllUserSessions: async (userId) => {
    receivedUserId = userId;
    return [{ user_id: userId }];
  },

  refreshTokenRotation: async (oldRefreshToken, newRefreshToken, expiresAt) => {
    receivedOldRefreshToken = oldRefreshToken;
    receivedNewRefreshToken = newRefreshToken;
    receivedExpiresAt = expiresAt;
    if (shouldError) {
      const error = new Error("error from database");
      error.statusCode = 500;
      throw error;
    }
    if (shouldUnexpectedStatus) {
      return { status: "unknown" };
    }
    if (shouldFailRotation) {
      return { status: "fail" };
    }
    const data = { id: 2, user_id: 1, expires_at: expiresAt, revoked_at: null };
    return { status: "success", data };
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

const sessionsService = createSessionsService(
  SessionRepository,
  process.env.REFRESH_TOKEN_EXPIRES_IN,
);

const service = createUsersService(
  repository,
  sessionsService,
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
  assert.strictEqual(receivedUserId, 1);
  assert.strictEqual(receivedHashedRefreshToken.length, 64);
  assert.ok(result.refreshToken);
  assert.notStrictEqual(result.refreshToken, receivedHashedRefreshToken);
  assert.strictEqual(
    hashRefreshToken(result.refreshToken),
    receivedHashedRefreshToken,
  );
});

test("login with error in create session", async () => {
  shouldError = true;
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

  await assert.rejects(service.loginUserService(email, password), (err) => {
    assert.strictEqual(emailSearch, email.trim().toLowerCase());
    assert.strictEqual(err.message, "error from database");
    assert.strictEqual(err.statusCode, 500);
    assert.strictEqual(generateTokenCalls, 1);
    return true;
  });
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
