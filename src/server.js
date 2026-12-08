import "dotenv/config";
import createApp from "./app.js";
import pool from "./config/database.js";

const app = createApp(pool);
const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`server running at http://localhost:${port}`);
});
