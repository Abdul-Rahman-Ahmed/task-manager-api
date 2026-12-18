import dotenv from "dotenv";
import validateEnv from "../../src/config/env.js";
dotenv.config({ path: ".env.test" });
validateEnv();

const { default: pool } = await import("../../src/config/database.js");
const { default: createApp } = await import("../../src/app.js");

const app = createApp(pool, {
  registerLimiter: (req, res, next) => next(),
  loginLimiter: (req, res, next) => next(),
});
export default app;
export { pool };
