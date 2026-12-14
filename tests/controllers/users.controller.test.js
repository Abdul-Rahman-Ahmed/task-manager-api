import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import createUsersController from "../../src/controllers/users.controller.js";

let statusCode = null;
let responseData = null;
let resCalled = 0;
let nextCalled = 0;
let nextError = null;
let userResult = null;
let serviceEmail = null;
let servicePassword = null;
let shouldServiceErr = false;
let req = {
  params: {},
  body: {},
};

const res = {
  status(code) {
    statusCode = code;
    return this;
  },

  json(data) {
    resCalled++;
    return (responseData = data);
  },
};

function next(err) {
  nextCalled++;
  return (nextError = err);
}

const service = {
  registerUserService: async (email, password) => {
    if (shouldServiceErr) throw new Error("Service Error");
    serviceEmail = email;
    servicePassword = password;
    return userResult;
  },
};

const controller = createUsersController(service);

beforeEach(() => {
  statusCode = null;
  responseData = null;
  resCalled = 0;
  nextCalled = 0;
  nextError = null;
  userResult = null;
  serviceEmail = null;
  servicePassword = null;
  shouldServiceErr = false;

  req = {
    params: {},
    body: {},
  };
});

test("Registration successfully", async () => {
  req.body = { email: "abdo@gm.com", password: "password" };
  const now = new Date().toISOString();
  userResult = {
    id: 1,
    email: req.body.email,
    created_at: now,
    updated_at: now,
  };
  await controller.registerUser(req, res, next);
  assert.strictEqual(serviceEmail, req.body.email);
  assert.strictEqual(servicePassword, req.body.password);
  assert.strictEqual(statusCode, 201);
  assert.strictEqual(responseData, userResult);
  assert.ok(!Object.hasOwn(responseData, "hash_password"));
  assert.strictEqual(resCalled, 1);
  assert.strictEqual(nextCalled, 0);
});

test("Registration Failed", async () => {
  shouldServiceErr = true;
  req.body = { email: "abdo@gm.com", password: "password" };
  await controller.registerUser(req, res, next);
  assert.strictEqual(nextCalled, 1);
  assert.strictEqual(nextError.message, "Service Error");
  assert.strictEqual(statusCode, null);
  assert.strictEqual(resCalled, 0);
});
