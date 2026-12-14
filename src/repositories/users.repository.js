export default function createUsersRepository(pool) {
  async function getUserByEmail(email) {
    const result = await pool.query(
      `
      SELECT id, email, hash_password, created_at, updated_at
      FROM users
      WHERE email = $1;
      `,
      [email],
    );
    return result.rows[0] || null;
  }

  async function createUser(email, hashedPassword) {
    const result = await pool.query(
      `
      INSERT INTO users (email, hash_password)
      VALUES ($1, $2)
      RETURNING id, email, created_at, updated_at;
      `,
      [email, hashedPassword],
    );
    return result.rows[0];
  }

  return {
    getUserByEmail,
    createUser,
  };
}
