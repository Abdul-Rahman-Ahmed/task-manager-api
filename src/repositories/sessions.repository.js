export default function createSessionsRepository(pool) {
  async function createSession(userId, refreshTokenHash, expiresAt) {
    const result = await pool.query(
      `
      INSERT INTO sessions (user_id, refresh_token_hash, expires_at)
      VALUES ($1, $2, $3)
      RETURNING id, user_id, created_at, expires_at, revoked_at;
      `,
      [userId, refreshTokenHash, expiresAt],
    );
    return result.rows[0];
  }

  async function getSessionByTokenHash(refreshTokenHash) {
    const result = await pool.query(
      `
      SELECT id, user_id, created_at, expires_at, revoked_at
      FROM sessions
      WHERE refresh_token_hash = $1;
      `,
      [refreshTokenHash],
    );
    return result.rows[0] || null;
  }

  async function revokeSession(sessionId) {
    const result = await pool.query(
      `
      UPDATE sessions
      SET revoked_at = clock_timestamp()
      WHERE id = $1
      AND revoked_at IS NULL
      RETURNING id, user_id, created_at, expires_at, revoked_at;
      `,
      [sessionId],
    );
    return result.rows[0] || null;
  }

  async function revokeAllUserSessions(userId) {
    const result = await pool.query(
      `
      UPDATE sessions
      SET revoked_at = clock_timestamp()
      WHERE user_id = $1
      AND revoked_at IS NULL
      RETURNING id, user_id, created_at, expires_at, revoked_at;
      `,
      [userId],
    );
    return result.rows;
  }

  async function refreshTokenRotation(
    oldRefreshTokenHash,
    newRefreshTokenHash,
    expiresAt,
  ) {
    const client = await pool.connect();

    try {
      await client.query(`BEGIN;`);
      const session = await client.query(
        `
        SELECT id, user_id, created_at, expires_at, revoked_at,
          (expires_at <= clock_timestamp()) AS is_expired
        FROM sessions
        WHERE refresh_token_hash = $1
        FOR UPDATE;
        `,
        [oldRefreshTokenHash],
      );
      if (session.rows[0]?.revoked_at !== null || session.rows[0]?.is_expired) {
        await client.query(`ROLLBACK;`);
        return { status: "fail" };
      }

      const revokedOldSession = await client.query(
        `
        UPDATE sessions
        SET revoked_at  = clock_timestamp()
        WHERE id = $1
        AND revoked_at IS NULL;
        `,
        [session.rows[0].id],
      );

      if (revokedOldSession.rowCount !== 1) {
        await client.query(`ROLLBACK;`);
        return { status: "fail" };
      }

      const newSession = await client.query(
        `
      INSERT INTO sessions (user_id, refresh_token_hash, expires_at)
      VALUES ($1, $2, $3)
      RETURNING id, user_id, created_at, expires_at, revoked_at;
      `,
        [session.rows[0].user_id, newRefreshTokenHash, expiresAt],
      );

      await client.query(`COMMIT;`);
      return { status: "success", data: newSession.rows[0] };
    } catch (err) {
      try {
        await client.query(`ROLLBACK;`);
      } catch (error) {
        // Preserve the original error.
      }
      throw err;
    } finally {
      client.release();
    }
  }
  return {
    createSession,
    getSessionByTokenHash,
    revokeSession,
    revokeAllUserSessions,
    refreshTokenRotation,
  };
}
