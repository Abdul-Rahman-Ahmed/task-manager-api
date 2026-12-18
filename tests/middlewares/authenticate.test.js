import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import authenticate from "../../src/middleware/authenticate.js";
import jwt from "jsonwebtoken";
import { generateAccessToken } from "../../src/utils/token.js";
import "dotenv/config";

let nextCalls = 0;
let nextErrorCalls = 0;
let nextErrorObject = null;

function request() {
  const req = {
    headers: {},
  };
  return req;
}
function next(error) {
  if (error === undefined) {
    nextCalls++;
    return;
  }
  nextErrorCalls++;
  nextErrorObject = error;
}

beforeEach(() => {
  nextCalls = 0;
  nextErrorCalls = 0;
  nextErrorObject = null;
});

test("authenticate with non-numeric subject", () => {
  const req = request();
  const token = generateAccessToken({ id: "abc" });
  req.headers.authorization = `Bearer ${token}`;
  authenticate(req, {}, next);
  assert.strictEqual(nextCalls, 0);
  assert.strictEqual(nextErrorCalls, 1);
  assert.strictEqual(nextErrorObject.message, "Invalid Token");
  assert.strictEqual(nextErrorObject.statusCode, 401);
});

test("authenticate with valid token", () => {
  const req = request();
  const token = generateAccessToken({ id: 1 });
  req.headers.authorization = `Bearer ${token}`;
  authenticate(req, {}, next);
  assert.strictEqual(nextCalls, 1);
  assert.strictEqual(req.user.id, 1);
  assert.strictEqual(nextErrorCalls, 0);
  assert.strictEqual(nextErrorObject, null);
});

test("authenticate with wrong payload", () => {
  const req = request();
  const token = generateAccessToken({});
  req.headers.authorization = `Bearer ${token}`;
  authenticate(req, {}, next);
  assert.strictEqual(nextCalls, 0);
  assert.strictEqual(nextErrorCalls, 1);
  assert.strictEqual(nextErrorObject.message, "Invalid Token");
  assert.strictEqual(nextErrorObject.statusCode, 401);
});

test("authenticate with missing token", () => {
  const req = request();
  authenticate(req, {}, next);
  assert.strictEqual(nextErrorCalls, 1);
  assert.strictEqual(nextErrorObject.message, "missing token");
  assert.strictEqual(nextErrorObject.statusCode, 401);
  assert.strictEqual(nextCalls, 0);
});

test("authenticate with only bearer in authorization", () => {
  const req = request();
  req.headers.authorization = `Bearer`;
  authenticate(req, {}, next);
  assert.strictEqual(nextErrorCalls, 1);
  assert.strictEqual(nextErrorObject.message, "Invalid Token");
  assert.strictEqual(nextErrorObject.statusCode, 401);
  assert.strictEqual(nextCalls, 0);
});

test("authenticate with invalid token", () => {
  const req = request();
  req.headers.authorization = `Bearer fake-token`;
  authenticate(req, {}, next);
  assert.strictEqual(nextErrorCalls, 1);
  assert.strictEqual(nextErrorObject.message, "Invalid or expired token");
  assert.strictEqual(nextErrorObject.statusCode, 401);
  assert.strictEqual(nextCalls, 0);
});

test("authenticate without bearer word", () => {
  const req = request();
  req.headers.authorization = `fake-token`;
  authenticate(req, {}, next);
  assert.strictEqual(nextErrorCalls, 1);
  assert.strictEqual(nextErrorObject.message, "Invalid Token");
  assert.strictEqual(nextErrorObject.statusCode, 401);
  assert.strictEqual(nextCalls, 0);
});

test("authenticate with wrong token", () => {
  const req = request();
  req.headers.authorization = `bearer fake token`;
  authenticate(req, {}, next);
  assert.strictEqual(nextErrorCalls, 1);
  assert.strictEqual(nextErrorObject.message, "Invalid Token");
  assert.strictEqual(nextErrorObject.statusCode, 401);
  assert.strictEqual(nextCalls, 0);
});

test("authenticate with space in token", () => {
  const req = request();
  req.headers.authorization = `    `;
  authenticate(req, {}, next);
  assert.strictEqual(nextErrorCalls, 1);
  assert.strictEqual(nextErrorObject.message, "Invalid Token");
  assert.strictEqual(nextErrorObject.statusCode, 401);
  assert.strictEqual(nextCalls, 0);
});

test("authenticate with expired token", () => {
  const req = request();
  const token = jwt.sign({ id: 1 }, process.env.JWT_SECRET, {
    expiresIn: "-1s",
  });
  req.headers.authorization = `Bearer ${token}`;
  authenticate(req, {}, next);
  assert.strictEqual(nextErrorCalls, 1);
  assert.strictEqual(nextErrorObject.message, "Invalid or expired token");
  assert.strictEqual(nextErrorObject.statusCode, 401);
  assert.strictEqual(nextCalls, 0);
});

test("authenticate with wrong jwt secret", () => {
  const req = request();
  const token = jwt.sign({ id: 1 }, "ssssssssssssssssssssssssssssssss", {
    expiresIn: "1h",
  });
  req.headers.authorization = `Bearer ${token}`;
  authenticate(req, {}, next);
  assert.strictEqual(nextErrorCalls, 1);
  assert.strictEqual(nextErrorObject.message, "Invalid or expired token");
  assert.strictEqual(nextErrorObject.statusCode, 401);
  assert.strictEqual(nextCalls, 0);
});
