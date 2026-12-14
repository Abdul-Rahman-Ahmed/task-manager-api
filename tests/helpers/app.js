import pool from "../../src/config/database-testing.js";
import createApp from "../../src/app.js";
const app = createApp(pool);
export default app;
export { pool };
