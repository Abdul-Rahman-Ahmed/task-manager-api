import crypto from "node:crypto";

export function generateRefreshToken() {
  return crypto.randomBytes(32).toString("base64url");
}
export function hashRefreshToken(token) {
  if (!token || typeof token !== "string" || !token.trim()) {
    const error = new Error("Wrong Token");
    error.statusCode = 500;
    throw error;
  }
  return crypto.createHash("sha256").update(token).digest("hex");
}
