import { hashPassword, comparePassword } from "../../src/utils/password.js";
import test from "node:test";
import assert from "node:assert/strict";

test("hashed password", async () => {
  const hashedPassword = await hashPassword("password");
  const hashedPassword1 = await hashPassword("password");
  assert.equal(typeof hashedPassword, "string");
  assert.notStrictEqual(hashedPassword, hashedPassword1);
  assert.notStrictEqual(hashedPassword, "password");
});

test("compare correct password", async () => {
  const password = "password1234";
  const hashedPassword = await hashPassword(password);
  const comparedPassword = await comparePassword(password, hashedPassword);
  assert.ok(comparedPassword);
});

test("compare wrong password", async () => {
  const password = "password1234";
  const hashedPassword = await hashPassword(password);
  const comparedPassword = await comparePassword("password", hashedPassword);
  assert.ok(!comparedPassword);
});
