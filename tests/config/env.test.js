import test from "node:test";
import assert from "node:assert/strict";
import validateEnv from "../../src/config/env.js";

const variables = {
  DB_HOST: "localhost",
  DB_PORT: "5432",
  DB_USER: "postgres",
  DB_PASSWORD: "aaaaaaaaa",
  DB_NAME: "task_manager",
  SALT_ROUND: "5",
  JWT_SECRET:
    "250c450d250c450d250c450d250c450d250c450d250c450d250c450d250c450d",
  JWT_EXPIRES_IN: "1h",
  REFRESH_TOKEN_EXPIRES_IN: "7d",
};

test("wrong JWT_SECRET", () => {
  assert.throws(
    () => validateEnv({ ...variables, JWT_SECRET: "250c450d" }),
    (err) => {
      assert.strictEqual(
        err.message,
        "Invalid environment configuration: JWT_SECRET",
      );
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );
});

test("JWT_SECRET is not a string", () => {
  assert.throws(
    () => validateEnv({ ...variables, JWT_SECRET: 123456789 }),
    (err) => {
      assert.strictEqual(
        err.message,
        "Invalid environment configuration: JWT_SECRET",
      );
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );
});

test("wrong empty REFRESH_TOKEN_EXPIRES_IN", () => {
  assert.throws(
    () => validateEnv({ ...variables, REFRESH_TOKEN_EXPIRES_IN: "  " }),
    (err) => {
      assert.strictEqual(
        err.message,
        "Invalid environment configuration: REFRESH_TOKEN_EXPIRES_IN",
      );
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );
});

test("wrong REFRESH_TOKEN_EXPIRES_IN", () => {
  assert.throws(
    () => validateEnv({ ...variables, REFRESH_TOKEN_EXPIRES_IN: "abc" }),
    (err) => {
      assert.strictEqual(
        err.message,
        "Invalid environment configuration: REFRESH_TOKEN_EXPIRES_IN",
      );
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );
});

test("wrong empty JWT_SECRET", () => {
  assert.throws(
    () => validateEnv({ ...variables, JWT_SECRET: " " }),
    (err) => {
      assert.strictEqual(
        err.message,
        "Invalid environment configuration: JWT_SECRET",
      );
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );
});

test("wrong JWT_EXPIRES_IN", () => {
  assert.throws(
    () => validateEnv({ ...variables, JWT_EXPIRES_IN: "abc" }),
    (err) => {
      assert.strictEqual(
        err.message,
        "Invalid environment configuration: JWT_EXPIRES_IN",
      );
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );
});

test("wrong DB_PORT", () => {
  assert.throws(
    () => validateEnv({ ...variables, DB_PORT: "-5432" }),
    (err) => {
      assert.strictEqual(
        err.message,
        "Invalid environment configuration: DB_PORT",
      );
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );
});

test("DB_PORT = 0", () => {
  assert.throws(
    () => validateEnv({ ...variables, DB_PORT: "0" }),
    (err) => {
      assert.strictEqual(
        err.message,
        "Invalid environment configuration: DB_PORT",
      );
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );
});

test("wrong DB_PORT type", () => {
  assert.throws(
    () => validateEnv({ ...variables, DB_PORT: "abc" }),
    (err) => {
      assert.strictEqual(
        err.message,
        "Invalid environment configuration: DB_PORT",
      );
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );
});

test("DB_PORT > 65535", () => {
  assert.throws(
    () => validateEnv({ ...variables, DB_PORT: "65536" }),
    (err) => {
      assert.strictEqual(
        err.message,
        "Invalid environment configuration: DB_PORT",
      );
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );
});

test("wrong SALT_ROUND", () => {
  assert.throws(
    () => validateEnv({ ...variables, SALT_ROUND: "1" }),
    (err) => {
      assert.strictEqual(
        err.message,
        "Invalid environment configuration: SALT_ROUND",
      );
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );
});

test("SALT_ROUND > 31", () => {
  assert.throws(
    () => validateEnv({ ...variables, SALT_ROUND: "32" }),
    (err) => {
      assert.strictEqual(
        err.message,
        "Invalid environment configuration: SALT_ROUND",
      );
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );
});

test("DB_HOST empty", () => {
  assert.throws(
    () => validateEnv({ ...variables, DB_HOST: "  " }),
    (err) => {
      assert.strictEqual(
        err.message,
        "Invalid environment configuration: DB_HOST",
      );
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );
});

test("DB_PASSWORD empty", () => {
  assert.throws(
    () => validateEnv({ ...variables, DB_PASSWORD: "  " }),
    (err) => {
      assert.strictEqual(
        err.message,
        "Invalid environment configuration: DB_PASSWORD",
      );
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );
});

test("DB_NAME empty", () => {
  assert.throws(
    () => validateEnv({ ...variables, DB_NAME: "  " }),
    (err) => {
      assert.strictEqual(
        err.message,
        "Invalid environment configuration: DB_NAME",
      );
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );
});

test("DB_USER empty", () => {
  assert.throws(
    () => validateEnv({ ...variables, DB_USER: "  " }),
    (err) => {
      assert.strictEqual(
        err.message,
        "Invalid environment configuration: DB_USER",
      );
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );
});

test("JWT_EXPIRES_IN empty", () => {
  assert.throws(
    () => validateEnv({ ...variables, JWT_EXPIRES_IN: "  " }),
    (err) => {
      assert.strictEqual(
        err.message,
        "Invalid environment configuration: JWT_EXPIRES_IN",
      );
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );
});

test("correct configuration", () => {
  validateEnv(variables);
});
