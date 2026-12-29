import test from "node:test";
import assert from "node:assert/strict";
import {
  generateRefreshToken,
  hashRefreshToken,
} from "../../src/utils/refreshToken.js";

test("refresh token successfully", () => {
  const refreshToken1 = generateRefreshToken();
  const refreshToken2 = generateRefreshToken();
  assert.strictEqual(typeof refreshToken1, "string");
  assert.strictEqual(refreshToken1.length, 43);
  assert.notStrictEqual(refreshToken1, refreshToken2);
  const hashRefresh = hashRefreshToken(refreshToken1);
  assert.strictEqual(hashRefresh.length, 64);
  assert.strictEqual(
    hashRefreshToken(refreshToken1),
    hashRefreshToken(refreshToken1),
  );
});

test("hash refresh token with empty token", () => {
  assert.throws(
    () => hashRefreshToken(""),
    (err) => {
      assert.strictEqual(err.message, "Wrong Token");
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );
});

test("hash refresh token", () => {
  assert.throws(
    () => hashRefreshToken("  "),
    (err) => {
      assert.strictEqual(err.message, "Wrong Token");
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );

  assert.throws(
    () => hashRefreshToken(123),
    (err) => {
      assert.strictEqual(err.message, "Wrong Token");
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );

  assert.throws(
    () => hashRefreshToken(null),
    (err) => {
      assert.strictEqual(err.message, "Wrong Token");
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );

  assert.throws(
    () => hashRefreshToken(),
    (err) => {
      assert.strictEqual(err.message, "Wrong Token");
      assert.strictEqual(err.statusCode, 500);
      return true;
    },
  );
});
