import express from "express";
import createTasksRouter from "./routes/tasks.routes.js";
import createUsersRouter from "./routes/users.routes.js";

export default function createApp(pool, limiters) {
  const app = express();
  app.use(express.json());

  app.use("/tasks", createTasksRouter(pool));
  app.use("/users", createUsersRouter(pool, limiters));

  app.use((req, res) => {
    res.status(404).json({
      status: "fail",
      message: "Route Not Found",
    });
  });

  app.use((err, req, res, next) => {
    return res.status(err.statusCode || err.status || 500).json({
      status: "fail",
      message: err.message || "Internal Server Error",
    });
  });

  return app;
}
