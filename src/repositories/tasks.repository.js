export default function createTasksRepository(pool) {
  async function getAllTasks(userId) {
    const result = await pool.query(
      `
      SELECT *
      FROM tasks
      WHERE user_id = $1
      ORDER BY id ASC;
      `,
      [userId],
    );
    return result.rows;
  }

  async function getTaskById(id, userId) {
    const result = await pool.query(
      `
      SELECT *
      FROM tasks
      WHERE id = $1
      AND user_id = $2;
      `,
      [id, userId],
    );
    return result.rows[0] || null;
  }

  async function createTask(title, userId) {
    const result = await pool.query(
      `
    INSERT INTO tasks (title, user_id)
    VALUES ($1, $2)
    RETURNING *;
    `,
      [title, userId],
    );

    return result.rows[0];
  }

  async function updateTask(id, title, completed, userId) {
    const result = await pool.query(
      `
    UPDATE tasks
    SET title = $2,
    completed = $3
    WHERE id = $1
    AND user_id = $4
    RETURNING *;
    `,
      [id, title, completed, userId],
    );

    return result.rows[0] || null;
  }

  async function deleteTask(id, userId) {
    const result = await pool.query(
      `
    DELETE
    FROM tasks
    WHERE id = $1
    AND user_id = $2
    RETURNING *;
    `,
      [id, userId],
    );

    return result.rows[0] || null;
  }
  return {
    getAllTasks,
    getTaskById,
    createTask,
    updateTask,
    deleteTask,
  };
}
