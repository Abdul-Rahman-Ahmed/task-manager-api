export function createTasksRepository(pool) {
  async function getAllTasks() {
    const result = await pool.query(
      `
      SELECT *
      FROM tasks
      ORDER BY id ASC
      `,
    );
    return result.rows;
  }

  async function getTaskById(id) {
    const result = await pool.query(
      `
      SELECT *
      FROM tasks
      WHERE id = $1
      `,
      [id],
    );
    return result.rows[0] || null;
  }

  async function createTask(title) {
    const result = await pool.query(
      `
    INSERT INTO tasks (title)
    VALUES ($1)
    RETURNING *;
    `,
      [title],
    );

    return result.rows[0];
  }

  async function updateTask(id, title, completed) {
    const result = await pool.query(
      `
    UPDATE tasks
    SET title = $2,
    completed = $3
    WHERE id = $1
    RETURNING *;
    `,
      [id, title, completed],
    );

    return result.rows[0] || null;
  }

  async function deleteTask(id) {
    const result = await pool.query(
      `
    DELETE
    FROM tasks
    WHERE id = $1
    RETURNING *;
    `,
      [id],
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
