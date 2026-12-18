import validateEnv from "./config/env.js";
import dotenv from "dotenv";

dotenv.config({ path: ".env" });
validateEnv();

const { default: pool } = await import("./config/database.js");
const { default: createApp } = await import("./app.js");

const app = createApp(pool);
const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`server running at http://localhost:${port}`);
});
