import jwt from "jsonwebtoken";
import ms from "ms";

export default function validateEnv(variables = process.env) {
  const invalidVariables = [];
  const DB_PORT = Number(variables.DB_PORT);
  const SALT_ROUND = Number(variables.SALT_ROUND);

  if (
    !variables.JWT_SECRET ||
    typeof variables.JWT_SECRET !== "string" ||
    variables.JWT_SECRET.trim().length < 32
  ) {
    invalidVariables.push("JWT_SECRET");
  }

  if (
    !variables.JWT_EXPIRES_IN ||
    typeof variables.JWT_EXPIRES_IN !== "string" ||
    !variables.JWT_EXPIRES_IN.trim()
  ) {
    invalidVariables.push("JWT_EXPIRES_IN");
  }

  try {
    variables.JWT_EXPIRES_IN &&
      typeof variables.JWT_EXPIRES_IN === "string" &&
      variables.JWT_EXPIRES_IN.trim() &&
      jwt.sign({ sub: 0 }, "secret", {
        expiresIn: variables.JWT_EXPIRES_IN,
      });
  } catch (err) {
    if (!invalidVariables.includes("JWT_EXPIRES_IN")) {
      invalidVariables.push("JWT_EXPIRES_IN");
    }
  }

  if (
    !variables.REFRESH_TOKEN_EXPIRES_IN ||
    typeof variables.REFRESH_TOKEN_EXPIRES_IN !== "string" ||
    !variables.REFRESH_TOKEN_EXPIRES_IN.trim()
  ) {
    invalidVariables.push("REFRESH_TOKEN_EXPIRES_IN");
  }

  try {
    const result = ms(variables.REFRESH_TOKEN_EXPIRES_IN);
    if (!result || result <= 0 || !Number.isFinite(result)) {
      if (!invalidVariables.includes("REFRESH_TOKEN_EXPIRES_IN")) {
        invalidVariables.push("REFRESH_TOKEN_EXPIRES_IN");
      }
    }
  } catch (err) {
    if (!invalidVariables.includes("REFRESH_TOKEN_EXPIRES_IN")) {
      invalidVariables.push("REFRESH_TOKEN_EXPIRES_IN");
    }
  }
  if (
    !variables.DB_HOST ||
    typeof variables.DB_HOST !== "string" ||
    !variables.DB_HOST.trim()
  ) {
    invalidVariables.push("DB_HOST");
  }

  if (
    !variables.DB_PORT ||
    !Number.isInteger(DB_PORT) ||
    DB_PORT < 1 ||
    DB_PORT > 65535
  ) {
    invalidVariables.push("DB_PORT");
  }

  if (
    !variables.DB_USER ||
    typeof variables.DB_USER !== "string" ||
    !variables.DB_USER.trim()
  ) {
    invalidVariables.push("DB_USER");
  }

  if (
    !variables.DB_PASSWORD ||
    typeof variables.DB_PASSWORD !== "string" ||
    !variables.DB_PASSWORD.trim()
  ) {
    invalidVariables.push("DB_PASSWORD");
  }

  if (
    !variables.DB_NAME ||
    typeof variables.DB_NAME !== "string" ||
    !variables.DB_NAME.trim()
  ) {
    invalidVariables.push("DB_NAME");
  }

  if (
    !variables.SALT_ROUND ||
    !Number.isInteger(SALT_ROUND) ||
    SALT_ROUND < 4 ||
    SALT_ROUND > 31
  ) {
    invalidVariables.push("SALT_ROUND");
  }

  if (invalidVariables.length > 0) {
    const error = new Error(
      `Invalid environment configuration: ${invalidVariables.join(", ")}`,
    );
    error.statusCode = 500;
    throw error;
  }
}
