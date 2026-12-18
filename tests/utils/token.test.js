import { generateAccessToken } from "../../src/utils/token.js";
import assert from "node:assert/strict";
import test from "node:test";
import jwt from "jsonwebtoken";
import "dotenv/config";

test("generate token successfully", () => {
  const now = new Date().toISOString();
  const user = {
    id: 1,
    email: "abdo@gm.com",
    created_at: now,
    updated_at: now,
  };
  const token = generateAccessToken(user);
  assert.strictEqual(typeof token, "string");
  const compare = jwt.verify(token, process.env.JWT_SECRET);
  assert.strictEqual(compare.sub, user.id);
  assert.ok(compare.exp);
});
