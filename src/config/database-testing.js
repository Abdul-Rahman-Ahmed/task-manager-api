import { Pool } from "pg";
import dotenv from "dotenv";
dotenv.config({ path: ".env.test" });

const pool = new Pool({
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

pool.on("connect", () => {
  console.log("test Database connected successfully");
});

pool.on("error", (err) => {
  console.error("Unexpected database error:", err);
});

export default pool;
