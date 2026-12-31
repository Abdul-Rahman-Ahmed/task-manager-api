import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import createSessionsService from "../../src/services/sessions.service.js";
import dotenv from "dotenv";
import { hashRefreshToken } from "../../src/utils/refreshToken.js";
import ms from "ms";

dotenv.config({ path: ".env.test" });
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
  createSession: async (userId, hashedRefreshToken, expires_at) => {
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

const service = createSessionsService(
  repository,
  process.env.REFRESH_TOKEN_EXPIRES_IN,
);

test("create session successfully", async () => {
  const before = Date.now();
  const result = await service.createSession(1);
  const after = Date.now();
  const expiresIn = ms(process.env.REFRESH_TOKEN_EXPIRES_IN);
  const earliestExpiration = before + expiresIn;
  const latestExpiration = after + expiresIn;
  const actualExpiration = new Date(receivedExpiresAt).getTime();

  assert.strictEqual(result.user_id, 1);
  assert.strictEqual(receivedUserId, 1);
  assert.strictEqual(result.expires_at, receivedExpiresAt);
  assert.strictEqual(receivedHashedRefreshToken.length, 64);
  assert.ok(actualExpiration >= earliestExpiration);
  assert.ok(actualExpiration <= latestExpiration);
  assert.notStrictEqual(result.refreshToken, receivedHashedRefreshToken);
  assert.strictEqual(
    hashRefreshToken(result.refreshToken),
    receivedHashedRefreshToken,
  );
});

test("get session by refresh token successfully", async () => {
  const result = await service.getSessionByRefreshToken("fake-refresh-token");
  assert.strictEqual(result.refreshTokenHash, receivedRefreshTokenHash);
  assert.strictEqual(
    receivedRefreshTokenHash,
    hashRefreshToken("fake-refresh-token"),
  );
  assert.strictEqual(result.revoked_at, null);
  assert.ok(new Date(result.expires_at).getTime() > Date.now());
});

test("get session without refresh token", async () => {
  await assert.rejects(service.getSessionByRefreshToken(), (err) => {
    assert.strictEqual(err.message, "wrong refreshToken");
    assert.strictEqual(err.statusCode, 401);
    return true;
  });
});

test("get session with spaces as refresh token", async () => {
  await assert.rejects(service.getSessionByRefreshToken(" "), (err) => {
    assert.strictEqual(err.message, "wrong refreshToken");
    assert.strictEqual(err.statusCode, 401);
    return true;
  });
});

test("get session with null as refresh token", async () => {
  await assert.rejects(service.getSessionByRefreshToken(null), (err) => {
    assert.strictEqual(err.message, "wrong refreshToken");
    assert.strictEqual(err.statusCode, 401);
    return true;
  });
});

test("get session with wrong type for refresh token", async () => {
  await assert.rejects(service.getSessionByRefreshToken(1), (err) => {
    assert.strictEqual(err.message, "wrong refreshToken");
    assert.strictEqual(err.statusCode, 401);
    return true;
  });
});

test("get session with session not exist", async () => {
  shouldNotExistSession = true;
  await assert.rejects(service.getSessionByRefreshToken("aaa"), (err) => {
    assert.strictEqual(err.message, "session not found");
    assert.strictEqual(err.statusCode, 401);
    return true;
  });
});

test("get session with revoked session", async () => {
  shouldSessionRevoked = true;
  await assert.rejects(service.getSessionByRefreshToken("aaa"), (err) => {
    assert.strictEqual(err.message, "session is revoked");
    assert.strictEqual(err.statusCode, 401);
    return true;
  });
});

test("get session with expired session", async () => {
  shouldSessionExpired = true;
  await assert.rejects(service.getSessionByRefreshToken("aaa"), (err) => {
    assert.strictEqual(err.message, "session is expired");
    assert.strictEqual(err.statusCode, 401);
    return true;
  });
});

test("revoke session successfully", async () => {
  const result = await service.revokeSession(1);
  assert.strictEqual(result.id, 1);
  assert.strictEqual(receivedId, 1);
});

test("revoke all user sessions successfully", async () => {
  const result = await service.revokeAllUserSessions(2);
  assert.strictEqual(result[0].user_id, 2);
  assert.strictEqual(receivedUserId, 2);
});

test("invalid expiresIn", () => {
  assert.throws(
    () => {
      createSessionsService(repository, "nnnnnnnnn");
    },
    (err) => {
      assert.strictEqual(err.statusCode, 500);
      assert.strictEqual(err.message, "wrong expiresIn");
      return true;
    },
  );
});

test("rotate refresh token successfully", async () => {
  const oldRefreshToken = "oldrefreshtoken";
  const result = await service.rotateRefreshToken(oldRefreshToken);
  assert.strictEqual(
    hashRefreshToken(oldRefreshToken),
    receivedOldRefreshToken,
  );
  assert.strictEqual(result.expires_at, receivedExpiresAt);
  assert.strictEqual(
    hashRefreshToken(result.refreshToken),
    receivedNewRefreshToken,
  );
  assert.notStrictEqual(result.refreshToken, receivedNewRefreshToken);
  assert.strictEqual(typeof result.refreshToken, "string");
  assert.strictEqual(result.refreshToken.length, 43);
  assert.strictEqual(
    receivedRefreshTokenHash,
    hashRefreshToken(oldRefreshToken),
  );
  assert.notStrictEqual(result.refreshToken, oldRefreshToken);
});

test("rotate refresh token failed", async () => {
  shouldFailRotation = true;
  await assert.rejects(service.rotateRefreshToken("old"), (err) => {
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.message, "Invalid or expired refresh token");
    return true;
  });
});

test("rotate refresh token by token not exist", async () => {
  shouldNotExistSession = true;
  await assert.rejects(service.rotateRefreshToken("old"), (err) => {
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.message, "Invalid or expired refresh token");
    assert.strictEqual(receivedNewRefreshToken, null);
    assert.strictEqual(receivedOldRefreshToken, null);
    assert.strictEqual(receivedExpiresAt, null);
    return true;
  });
});

test("rotate refresh token by revoked token", async () => {
  shouldSessionRevoked = true;
  await assert.rejects(service.rotateRefreshToken("old"), (err) => {
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.message, "Invalid or expired refresh token");
    assert.strictEqual(receivedNewRefreshToken, null);
    assert.strictEqual(receivedOldRefreshToken, null);
    assert.strictEqual(receivedExpiresAt, null);
    return true;
  });
});

test("rotate refresh token by expired token", async () => {
  shouldSessionExpired = true;
  await assert.rejects(service.rotateRefreshToken("old"), (err) => {
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.message, "Invalid or expired refresh token");
    assert.strictEqual(receivedNewRefreshToken, null);
    assert.strictEqual(receivedOldRefreshToken, null);
    assert.strictEqual(receivedExpiresAt, null);
    return true;
  });
});

test("rotate refresh token with unexpected repository status", async () => {
  shouldUnexpectedStatus = true;
  await assert.rejects(service.rotateRefreshToken("old"), (err) => {
    assert.strictEqual(err.statusCode, 500);
    assert.strictEqual(err.message, "Internal Error");
    return true;
  });
});

test("rotate refresh token by wrong type token", async () => {
  await assert.rejects(service.rotateRefreshToken(null), (err) => {
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.message, "Invalid or expired refresh token");
    return true;
  });
});

test("rotate refresh token by empty", async () => {
  await assert.rejects(service.rotateRefreshToken(), (err) => {
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.message, "Invalid or expired refresh token");
    return true;
  });
});

test("rotate refresh token by spaces", async () => {
  await assert.rejects(service.rotateRefreshToken("     "), (err) => {
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.message, "Invalid or expired refresh token");
    return true;
  });
});

test("rotate refresh token by number", async () => {
  await assert.rejects(service.rotateRefreshToken(1), (err) => {
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.message, "Invalid or expired refresh token");
    return true;
  });
});

test("rotate refresh token with error from database", async () => {
  shouldError = true;
  await assert.rejects(service.rotateRefreshToken("old"), (err) => {
    assert.strictEqual(err.message, "error from database");
    assert.strictEqual(err.statusCode, 500);
    return true;
  });
});
