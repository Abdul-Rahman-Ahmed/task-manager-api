import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import authSchema, {
  loginValidation,
  refreshTokenValidation,
  registerValidation,
} from "../../src/middleware/users.validate.js";

let nextErrorCalled;
let nextCalled;
let errorFromNext;

function req() {
  const request = {
    body: {},
  };

  return request;
}

function next(error) {
  if (error !== undefined) {
    errorFromNext = error;
    nextErrorCalled++;
    return;
  }
  nextCalled++;
}

beforeEach(() => {
  nextErrorCalled = 0;
  nextCalled = 0;
  errorFromNext = null;
});

// register tests
test("register with Valid email & valid password", () => {
  const request = req();
  request.body = {
    email: " abdo@gm.com ",
    password: "StrongPass@#33",
  };
  authSchema(registerValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 0);
  assert.strictEqual(nextCalled, 1);
  assert.strictEqual(request.body.email, "abdo@gm.com");
  assert.strictEqual(request.body.password, "StrongPass@#33");
});

test("register Invalid email", () => {
  const request = req();
  request.body = {
    email: " abdo ",
    password: "StrongPass@#33",
  };
  authSchema(registerValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
});

test("register password less than 8 characters", () => {
  const request = req();
  request.body = {
    email: " abdo@gm.com ",
    password: "Strong",
  };
  authSchema(registerValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
  assert.strictEqual(
    errorFromNext.message,
    "Password must be at least 8 characters long",
  );
});

test("register password without uppercase", () => {
  const request = req();
  request.body = {
    email: " abdo@gm.com ",
    password: "strongpass@#33",
  };
  authSchema(registerValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
  assert.strictEqual(
    errorFromNext.message,
    "Must contain at least one uppercase letter",
  );
});

test("register password without lowercase", () => {
  const request = req();
  request.body = {
    email: " abdo@gm.com ",
    password: "STRONG@#33",
  };

  authSchema(registerValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
  assert.strictEqual(
    errorFromNext.message,
    "Must contain at least one lowercase letter",
  );
});

test("register password without numbers", () => {
  const request = req();
  request.body = {
    email: " abdo@gm.com ",
    password: "STRONGd@#",
  };

  authSchema(registerValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
  assert.strictEqual(errorFromNext.message, "Must contain at least one number");
});

test("register password without special character", () => {
  const request = req();
  request.body = {
    email: " abdo@gm.com ",
    password: "STRONGd33",
  };

  authSchema(registerValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
  assert.strictEqual(
    errorFromNext.message,
    "Must contain at least one special character",
  );
});

test("register password with more than 72 bytes as UTF-8", () => {
  const request = req();
  request.body = {
    email: " abdo@gm.com ",
    password: "SrRباسوردSrRباسوردSrRباسوردSrRباسوردSrRباسورد@#33",
  };
  authSchema(registerValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
  assert.strictEqual(errorFromNext.message, "password is too long");
});

test("register without email", () => {
  const request = req();
  request.body = {
    password: "StrongPass@#33",
  };
  authSchema(registerValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
});

test("register without password", () => {
  const request = req();
  request.body = {
    email: "StrongPass@gm.com",
  };
  authSchema(registerValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
});

test("register with wrong request body like null", () => {
  const request = req();
  request.body = null;
  authSchema(registerValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
});

test("register with wrong email type", () => {
  const request = req();
  request.body = {
    email: 123,
    password: "StrongPass@#33",
  };
  authSchema(registerValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
});

test("register with wrong password type", () => {
  const request = req();
  request.body = {
    email: "Strong@em.com",
    password: 33,
  };
  authSchema(registerValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
});

test("register with unknown fields", () => {
  const request = req();
  request.body = {
    email: "Strong@em.com",
    password: "StrongPass@#33",
    age: 14,
  };
  authSchema(registerValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
});

// login tests
test("login with valid email and password", () => {
  const request = req();
  request.body = {
    email: " abdo@gm.com ",
    password: "StrongPass@#33",
  };
  authSchema(loginValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 0);
  assert.strictEqual(nextCalled, 1);
  assert.strictEqual(request.body.email, "abdo@gm.com");
  assert.strictEqual(request.body.password, "StrongPass@#33");
});

test("login with invalid email", () => {
  const request = req();
  request.body = {
    email: " abdoabdo ",
    password: "StrongPass@#33",
  };
  authSchema(loginValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
});

test("login with invalid password type", () => {
  const request = req();
  request.body = {
    email: " abdoabdo@gm.com ",
    password: 33,
  };
  authSchema(loginValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
});

test("login without email", () => {
  const request = req();
  request.body = {
    password: "StrongPass@#33",
  };
  authSchema(loginValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
});

test("login without password", () => {
  const request = req();
  request.body = {
    email: "StrongPass@gm.com",
  };
  authSchema(loginValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
});

test("login with empty password", () => {
  const request = req();
  request.body = {
    email: "StrongPass@gm.com",
    password: "",
  };
  authSchema(loginValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
  assert.strictEqual(errorFromNext.message, "Password is required");
});

test("login with unknown fields", () => {
  const request = req();
  request.body = {
    email: "Strong@em.com",
    password: "StrongPass@#33",
    age: 14,
  };
  authSchema(loginValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
});

test("login password with more than 72 bytes as UTF-8", () => {
  const request = req();
  request.body = {
    email: " abdo@gm.com ",
    password: "SrRباسوردSrRباسوردSrRباسوردSrRباسوردSrRباسورد@#33",
  };
  authSchema(loginValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
  assert.strictEqual(errorFromNext.message, "password is too long");
});

test("refresh token valid", () => {
  const request = req();
  request.body = {
    refreshToken: " refresh token ",
  };
  authSchema(refreshTokenValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 0);
  assert.strictEqual(nextCalled, 1);
  assert.strictEqual(request.body.refreshToken, "refresh token");
});

test("refresh token with invalid refresh token", () => {
  const request = req();
  request.body = {
    refreshToken: " ",
  };
  authSchema(refreshTokenValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
});

test("refresh token without refresh token", () => {
  const request = req();
  request.body = {};
  authSchema(refreshTokenValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
});

test("refresh token with wrong type refresh token", () => {
  const request = req();
  request.body = {
    refreshToken: 1,
  };
  authSchema(refreshTokenValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
});

test("refresh token with invalid property in body", () => {
  const request = req();
  request.body = {
    refreshToken: 1,
    wrong: "yes",
  };
  authSchema(refreshTokenValidation)(request, {}, next);
  assert.strictEqual(nextErrorCalled, 1);
  assert.strictEqual(nextCalled, 0);
  assert.strictEqual(errorFromNext.statusCode, 400);
});
