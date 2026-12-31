import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { pool } from "../helpers/app.js";
import createSessionsRepository from "../../src/repositories/sessions.repository.js";
import {
  generateRefreshToken,
  hashRefreshToken,
} from "../../src/utils/refreshToken.js";

const {
  createSession,
  getSessionByTokenHash,
  revokeSession,
  revokeAllUserSessions,
  refreshTokenRotation,
} = createSessionsRepository(pool);
let user;

before(async () => {
  const email = `test-${crypto.randomUUID()}@gm.com`;
  const testPasswordHash = "hashhashhashhashhashhash";
  const newUser = await pool.query(
    `
      INSERT INTO users (email, hash_password)
      VALUES ($1, $2)
      RETURNING id;
      `,
    [email, testPasswordHash],
  );
  user = newUser.rows[0];
});

after(async () => {
  if (user?.id) {
    await pool.query(
      `
      DELETE FROM users
      WHERE id = $1;
      `,
      [user.id],
    );
  }
  await pool.end();
});

test("create session successfully", async () => {
  const hashRefresh = hashRefreshToken(generateRefreshToken());
  const expiresDay = new Date();
  expiresDay.setDate(expiresDay.getDate() + 2);
  let result;

  try {
    result = await createSession(
      user.id,
      hashRefresh,
      expiresDay.toISOString(),
    );

    assert.ok(result.id);
    assert.strictEqual(result.user_id, user.id);
    assert.strictEqual(result.revoked_at, null);
    assert.ok(result.created_at);
    assert.deepStrictEqual(
      new Date(result.expires_at).getTime(),
      expiresDay.getTime(),
    );

    const hash = await pool.query(
      `
        select refresh_token_hash 
        FROM sessions 
        WHERE id = $1;
        `,
      [result.id],
    );

    assert.strictEqual(hash.rows[0].refresh_token_hash, hashRefresh);
  } finally {
    result &&
      (await pool.query(
        `
        DELETE FROM sessions
        WHERE id = $1;
        `,
        [result.id],
      ));
  }
});

test("get session by token successfully", async () => {
  const hashRefresh = hashRefreshToken(generateRefreshToken());
  const expiresDay = new Date();
  expiresDay.setDate(expiresDay.getDate() + 2);

  const createdSession = await createSession(
    user.id,
    hashRefresh,
    expiresDay.toISOString(),
  );
  try {
    const result = await getSessionByTokenHash(hashRefresh);
    assert.deepStrictEqual(result, createdSession);
    assert.ok(result.id);
    assert.strictEqual(result.user_id, user.id);
    assert.strictEqual(result.revoked_at, null);
    assert.ok(result.created_at);
    assert.deepStrictEqual(
      new Date(result.expires_at).getTime(),
      expiresDay.getTime(),
    );
  } finally {
    createdSession &&
      (await pool.query(
        `
        DELETE FROM sessions
        WHERE id = $1;
        `,
        [createdSession.id],
      ));
  }
});

test("get session by refresh not exist", async () => {
  const result = await getSessionByTokenHash(
    hashRefreshToken(generateRefreshToken()),
  );
  assert.strictEqual(result, null);
});

test("revoke Session successfully", async () => {
  const hashRefresh = hashRefreshToken(generateRefreshToken());
  const expiresDay = new Date();
  expiresDay.setDate(expiresDay.getDate() + 2);

  const createdSession = await createSession(
    user.id,
    hashRefresh,
    expiresDay.toISOString(),
  );
  try {
    const result = await revokeSession(createdSession.id);
    const getResult = await getSessionByTokenHash(hashRefresh);
    assert.deepStrictEqual(result.revoked_at, getResult.revoked_at);
    assert.deepStrictEqual(result, getResult);
  } finally {
    createdSession &&
      (await pool.query(
        `
        DELETE FROM sessions
        WHERE id = $1;
        `,
        [createdSession.id],
      ));
  }
});

test("revoke Session already revoked", async () => {
  const hashRefresh = hashRefreshToken(generateRefreshToken());
  const expiresDay = new Date();
  expiresDay.setDate(expiresDay.getDate() + 2);

  const createdSession = await createSession(
    user.id,
    hashRefresh,
    expiresDay.toISOString(),
  );
  try {
    await revokeSession(createdSession.id);
    const result = await revokeSession(createdSession.id);
    assert.strictEqual(result, null);
  } finally {
    createdSession &&
      (await pool.query(
        `
        DELETE FROM sessions
        WHERE id = $1;
        `,
        [createdSession.id],
      ));
  }
});

test("revoke all Session successfully", async () => {
  const hashRefresh1 = hashRefreshToken(generateRefreshToken());
  const hashRefresh2 = hashRefreshToken(generateRefreshToken());
  const hashRefresh3 = hashRefreshToken(generateRefreshToken());
  const expiresDay = new Date();
  expiresDay.setDate(expiresDay.getDate() + 2);

  let createdSession1;
  let createdSession2;
  let createdSession3;
  try {
    createdSession1 = await createSession(
      user.id,
      hashRefresh1,
      expiresDay.toISOString(),
    );
    createdSession2 = await createSession(
      user.id,
      hashRefresh2,
      expiresDay.toISOString(),
    );

    createdSession3 = await createSession(
      user.id,
      hashRefresh3,
      expiresDay.toISOString(),
    );
    const revokedSession = await revokeSession(createdSession3.id);
    const result = await revokeAllUserSessions(user.id);
    const getResult1 = await getSessionByTokenHash(hashRefresh1);
    const getResult2 = await getSessionByTokenHash(hashRefresh2);
    const getResult3 = await getSessionByTokenHash(hashRefresh3);
    const resultById = new Map(result.map((session) => [session.id, session]));
    assert.deepStrictEqual(
      resultById.get(createdSession1.id).revoked_at,
      getResult1.revoked_at,
    );
    assert.deepStrictEqual(
      resultById.get(createdSession2.id).revoked_at,
      getResult2.revoked_at,
    );
    assert.deepStrictEqual(getResult3.revoked_at, revokedSession.revoked_at);
    assert.strictEqual(result.length, 2);
    result.forEach((el) => {
      assert.ok([getResult1.id, getResult2.id].includes(el.id));
      assert.notStrictEqual(el.revoked_at, null);
    });
  } finally {
    createdSession1 &&
      (await pool.query(
        `
        DELETE FROM sessions
        WHERE id = $1;
        `,
        [createdSession1.id],
      ));
    createdSession2 &&
      (await pool.query(
        `
        DELETE FROM sessions
        WHERE id = $1;
        `,
        [createdSession2.id],
      ));
    createdSession3 &&
      (await pool.query(
        `
        DELETE FROM sessions
        WHERE id = $1;
        `,
        [createdSession3.id],
      ));
  }
});

test("revoke all Session for user from 2", async () => {
  const email = `test-${crypto.randomUUID()}@gm.com`;
  const testPasswordHash = "hashhashhashhashhashhash";
  let secondUser;

  const hashRefresh1 = hashRefreshToken(generateRefreshToken());
  const hashRefresh2 = hashRefreshToken(generateRefreshToken());
  const hashRefresh3 = hashRefreshToken(generateRefreshToken());
  const expiresDay = new Date();
  expiresDay.setDate(expiresDay.getDate() + 2);

  let createdSession1;
  let createdSession2;
  let createdSessionforSecondUser;
  try {
    const newUser = await pool.query(
      `
        INSERT INTO users (email, hash_password)
        VALUES ($1, $2)
        RETURNING id;
        `,
      [email, testPasswordHash],
    );
    secondUser = newUser.rows[0];

    createdSession1 = await createSession(
      user.id,
      hashRefresh1,
      expiresDay.toISOString(),
    );
    createdSession2 = await createSession(
      user.id,
      hashRefresh2,
      expiresDay.toISOString(),
    );
    createdSessionforSecondUser = await createSession(
      secondUser.id,
      hashRefresh3,
      expiresDay.toISOString(),
    );

    const result = await revokeAllUserSessions(user.id);
    const getResult1 = await getSessionByTokenHash(hashRefresh1);
    const getResult2 = await getSessionByTokenHash(hashRefresh2);
    const getResult3 = await getSessionByTokenHash(hashRefresh3);
    const resultById = new Map(result.map((session) => [session.id, session]));
    assert.deepStrictEqual(
      resultById.get(createdSession1.id).revoked_at,
      getResult1.revoked_at,
    );
    assert.deepStrictEqual(
      resultById.get(createdSession2.id).revoked_at,
      getResult2.revoked_at,
    );
    assert.strictEqual(getResult3.revoked_at, null);
    assert.strictEqual(result.length, 2);
    result.forEach((el) => {
      assert.ok([getResult1.id, getResult2.id].includes(el.id));
      assert.notStrictEqual(el.revoked_at, null);
    });
  } finally {
    createdSession1 &&
      (await pool.query(
        `
        DELETE FROM sessions
        WHERE id = $1;
        `,
        [createdSession1.id],
      ));
    createdSessionforSecondUser &&
      (await pool.query(
        `
        DELETE FROM sessions
        WHERE id = $1;
        `,
        [createdSessionforSecondUser.id],
      ));
    createdSession2 &&
      (await pool.query(
        `
        DELETE FROM sessions
        WHERE id = $1;
        `,
        [createdSession2.id],
      ));
    secondUser?.id &&
      (await pool.query(
        `
      DELETE FROM users
      WHERE id = $1;
      `,
        [secondUser.id],
      ));
  }
});

test("revoke all Session twice", async () => {
  const hashRefresh = hashRefreshToken(generateRefreshToken());
  const expiresDay = new Date();
  expiresDay.setDate(expiresDay.getDate() + 2);

  let createdSession;
  try {
    createdSession = await createSession(
      user.id,
      hashRefresh,
      expiresDay.toISOString(),
    );

    const firstGetSession = await getSessionByTokenHash(hashRefresh);
    assert.deepStrictEqual(createdSession, firstGetSession);

    const firstRevokedAllSessionsResult = await revokeAllUserSessions(user.id);
    assert.strictEqual(firstRevokedAllSessionsResult.length, 1);
    assert.strictEqual(firstRevokedAllSessionsResult[0].id, firstGetSession.id);
    assert.notStrictEqual(firstRevokedAllSessionsResult[0].revoked_at, null);
    assert.deepStrictEqual(firstRevokedAllSessionsResult, [
      {
        ...firstGetSession,
        revoked_at: firstRevokedAllSessionsResult[0].revoked_at,
      },
    ]);

    const secondRevokedAllSessionsResult = await revokeAllUserSessions(user.id);
    assert.strictEqual(secondRevokedAllSessionsResult.length, 0);

    const secondGetSssion = await getSessionByTokenHash(hashRefresh);
    assert.deepStrictEqual(secondGetSssion, firstRevokedAllSessionsResult[0]);
  } finally {
    createdSession &&
      (await pool.query(
        `
        DELETE FROM sessions
        WHERE id = $1;
        `,
        [createdSession.id],
      ));
  }
});

test("refresh token rotation successfully", async () => {
  const refreshToken = generateRefreshToken();
  const expiresAt = new Date();
  expiresAt.setTime(expiresAt.getTime() + 60_000);
  let session;
  let result;
  try {
    session = await createSession(
      user.id,
      hashRefreshToken(refreshToken),
      expiresAt.toISOString(),
    );
    const newExpiresAt = new Date();
    newExpiresAt.setTime(newExpiresAt.getTime() + 60_000);

    const newRefreshTokenHash = hashRefreshToken(generateRefreshToken());
    result = await refreshTokenRotation(
      hashRefreshToken(refreshToken),
      newRefreshTokenHash,
      newExpiresAt.toISOString(),
    );
    assert.strictEqual(result.status, "success");
    assert.strictEqual(result.data.user_id, session.user_id);
    assert.strictEqual(result.data.revoked_at, null);
    assert.notStrictEqual(result.data.id, session.id);
    assert.strictEqual(
      new Date(result.data.expires_at).getTime(),
      newExpiresAt.getTime(),
    );
    const newSession = await pool.query(
      `
        select refresh_token_hash
        FROM sessions
        WHERE id = $1;
        `,
      [result.data.id],
    );
    assert.strictEqual(
      newSession.rows[0].refresh_token_hash,
      newRefreshTokenHash,
    );

    const oldSession = await getSessionByTokenHash(
      hashRefreshToken(refreshToken),
    );
    assert.notStrictEqual(oldSession.revoked_at, null);
  } finally {
    session &&
      (await pool.query(
        `
        DELETE FROM sessions
        WHERE id = $1;
        `,
        [session.id],
      ));
    result?.data?.id &&
      (await pool.query(
        `
        DELETE FROM sessions
        WHERE id = $1;
        `,
        [result.data.id],
      ));
  }
});

test("Refresh token rotation with expired session", async () => {
  const refreshToken = generateRefreshToken();
  const createdAt = new Date();
  createdAt.setTime(createdAt.getTime() - 60_000);
  const expiresAt = new Date();
  expiresAt.setTime(expiresAt.getTime() - 30_000);
  let session;
  let result;
  let newRefreshTokenHash;
  try {
    session = await pool.query(
      `
        INSERT INTO sessions (user_id, refresh_token_hash, created_at, expires_at)
        VALUES ($1, $2, $3, $4)
        RETURNING id, user_id, created_at, expires_at, revoked_at;
        `,
      [
        user.id,
        hashRefreshToken(refreshToken),
        createdAt.toISOString(),
        expiresAt.toISOString(),
      ],
    );

    const newExpiresAt = new Date();
    newExpiresAt.setTime(newExpiresAt.getTime() + 60_000);

    newRefreshTokenHash = hashRefreshToken(generateRefreshToken());
    result = await refreshTokenRotation(
      hashRefreshToken(refreshToken),
      newRefreshTokenHash,
      newExpiresAt.toISOString(),
    );

    assert.strictEqual(result.status, "fail");

    const oldSession = await getSessionByTokenHash(
      hashRefreshToken(refreshToken),
    );
    assert.deepStrictEqual(oldSession, session.rows[0]);
    const sessions = await pool.query(
      `
        SELECT id, user_id, created_at, expires_at, revoked_at
        FROM sessions WHERE user_id = $1
        AND refresh_token_hash = $2;
        `,
      [session.rows[0].user_id, hashRefreshToken(refreshToken)],
    );
    assert.strictEqual(sessions.rowCount, 1);
    assert.deepStrictEqual(sessions.rows[0], session.rows[0]);

    const newSession = await getSessionByTokenHash(newRefreshTokenHash);
    assert.strictEqual(newSession, null);
  } finally {
    session?.rows[0]?.id &&
      (await pool.query(
        `
        DELETE FROM sessions
        WHERE id = $1;
        `,
        [session.rows[0].id],
      ));

    newRefreshTokenHash &&
      (await pool.query(
        `
      DELETE FROM sessions
      WHERE refresh_token_hash = $1;
      `,
        [newRefreshTokenHash],
      ));
  }
});

test("Refresh token rotation with revoked session", async () => {
  const refreshToken = generateRefreshToken();
  const expiresAt = new Date();
  expiresAt.setTime(expiresAt.getTime() + 30_000);
  let session;
  let result;
  let newRefreshTokenHash;
  try {
    session = await createSession(
      user.id,
      hashRefreshToken(refreshToken),
      expiresAt.toISOString(),
    );
    const revokedSession = await revokeSession(session.id);

    const newExpiresAt = new Date();
    newExpiresAt.setTime(newExpiresAt.getTime() + 60_000);

    newRefreshTokenHash = hashRefreshToken(generateRefreshToken());
    result = await refreshTokenRotation(
      hashRefreshToken(refreshToken),
      newRefreshTokenHash,
      newExpiresAt.toISOString(),
    );

    assert.strictEqual(result.status, "fail");

    const oldSession = await getSessionByTokenHash(
      hashRefreshToken(refreshToken),
    );
    assert.deepStrictEqual(oldSession, revokedSession);
    const sessions = await pool.query(
      `
        SELECT id, user_id, created_at, expires_at, revoked_at
        FROM sessions WHERE user_id = $1
        AND refresh_token_hash = $2;
        `,
      [revokedSession.user_id, hashRefreshToken(refreshToken)],
    );
    assert.strictEqual(sessions.rowCount, 1);
    assert.deepStrictEqual(sessions.rows[0], revokedSession);

    const newSession = await getSessionByTokenHash(newRefreshTokenHash);
    assert.strictEqual(newSession, null);
  } finally {
    session &&
      (await pool.query(
        `
        DELETE FROM sessions
        WHERE id = $1;
        `,
        [session.id],
      ));

    newRefreshTokenHash &&
      (await pool.query(
        `
      DELETE FROM sessions
      WHERE refresh_token_hash = $1;
      `,
        [newRefreshTokenHash],
      ));
  }
});

test("Refresh token rotation with error in create new session", async () => {
  const refreshToken = generateRefreshToken();
  const expiresAt = new Date();
  expiresAt.setTime(expiresAt.getTime() + 30_000);
  let session;
  let result;
  try {
    session = await createSession(
      user.id,
      hashRefreshToken(refreshToken),
      expiresAt.toISOString(),
    );

    const newExpiresAt = new Date();
    newExpiresAt.setTime(newExpiresAt.getTime() + 60_000);

    await assert.rejects(
      refreshTokenRotation(
        hashRefreshToken(refreshToken),
        null,
        newExpiresAt.toISOString(),
      ),
      (err) => {
        assert.strictEqual(err.code, `23502`);
        return true;
      },
    );

    const oldSession = await getSessionByTokenHash(
      hashRefreshToken(refreshToken),
    );
    assert.deepStrictEqual(oldSession, session);
    const sessions = await pool.query(
      `
        SELECT id, user_id, created_at, expires_at, revoked_at
        FROM sessions WHERE user_id = $1
        AND refresh_token_hash = $2;
        `,
      [session.user_id, hashRefreshToken(refreshToken)],
    );
    assert.strictEqual(sessions.rowCount, 1);
    assert.deepStrictEqual(sessions.rows[0], session);
  } finally {
    session &&
      (await pool.query(
        `
        DELETE FROM sessions
        WHERE id = $1;
        `,
        [session.id],
      ));
  }
});

test("Refresh token rotation with non-existing session", async () => {
  let result;
  let newRefreshTokenHash;
  try {
    const newExpiresAt = new Date();
    newExpiresAt.setTime(newExpiresAt.getTime() + 60_000);

    newRefreshTokenHash = hashRefreshToken(generateRefreshToken());
    result = await refreshTokenRotation(
      hashRefreshToken(generateRefreshToken()),
      newRefreshTokenHash,
      newExpiresAt.toISOString(),
    );
    assert.strictEqual(result.status, "fail");

    const newSession = await getSessionByTokenHash(newRefreshTokenHash);
    assert.strictEqual(newSession, null);
  } finally {
    newRefreshTokenHash &&
      (await pool.query(
        `
      DELETE FROM sessions
      WHERE refresh_token_hash = $1;
      `,
        [newRefreshTokenHash],
      ));
  }
});

test("Concurrent Refresh Token Rotation", async () => {
  const refreshToken = generateRefreshToken();
  const expiresAt = new Date();
  expiresAt.setTime(expiresAt.getTime() + 30_000);
  let session;
  let results;
  let newRefreshTokenHash1;
  let newRefreshTokenHash2;
  try {
    session = await createSession(
      user.id,
      hashRefreshToken(refreshToken),
      expiresAt.toISOString(),
    );

    const newExpiresAt = new Date();
    newExpiresAt.setTime(newExpiresAt.getTime() + 60_000);

    newRefreshTokenHash1 = hashRefreshToken(generateRefreshToken());
    newRefreshTokenHash2 = hashRefreshToken(generateRefreshToken());
    results = await Promise.all([
      refreshTokenRotation(
        hashRefreshToken(refreshToken),
        newRefreshTokenHash1,
        newExpiresAt.toISOString(),
      ),
      refreshTokenRotation(
        hashRefreshToken(refreshToken),
        newRefreshTokenHash2,
        newExpiresAt.toISOString(),
      ),
    ]);

    const resultsObject = new Map();
    results.forEach((el) => resultsObject.set(el.status, el.data));
    assert.ok(Array(...resultsObject.keys()).includes("fail"));
    assert.ok(Array(...resultsObject.keys()).includes("success"));

    const oldSession = await getSessionByTokenHash(
      hashRefreshToken(refreshToken),
    );
    assert.notStrictEqual(oldSession.revoked_at, null);

    const sessions = await pool.query(
      `
        SELECT id, user_id, created_at, expires_at, revoked_at
        FROM sessions WHERE user_id = $1
        AND refresh_token_hash = $2;
        `,
      [resultsObject.get("success").user_id, hashRefreshToken(refreshToken)],
    );
    assert.strictEqual(sessions.rowCount, 1);
    assert.deepStrictEqual(sessions.rows[0], oldSession);

    const newSessions = await Promise.all([
      getSessionByTokenHash(newRefreshTokenHash1),
      getSessionByTokenHash(newRefreshTokenHash2),
    ]);
    const failedSessions = new Map();
    const successfullySessions = new Map();
    newSessions.forEach((el) => {
      if (el) {
        successfullySessions.set(el.id, el);
      } else {
        failedSessions.set(null, el);
      }
    });
    assert.strictEqual(failedSessions.size, 1);
    assert.strictEqual(successfullySessions.size, 1);
    assert.deepStrictEqual(
      successfullySessions.get(resultsObject.get("success").id),
      resultsObject.get("success"),
    );
  } finally {
    session &&
      (await pool.query(
        `
        DELETE FROM sessions
        WHERE id = $1;
        `,
        [session.id],
      ));

    newRefreshTokenHash1 &&
      (await pool.query(
        `
      DELETE FROM sessions
      WHERE refresh_token_hash = $1;
      `,
        [newRefreshTokenHash1],
      ));

    newRefreshTokenHash2 &&
      (await pool.query(
        `
      DELETE FROM sessions
      WHERE refresh_token_hash = $1;
      `,
        [newRefreshTokenHash2],
      ));
  }
});
