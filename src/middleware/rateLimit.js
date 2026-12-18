import { rateLimit } from "express-rate-limit";

function createRateLimiter(maxRequests, duration, type) {
  if (!maxRequests || !Number.isInteger(maxRequests) || maxRequests <= 0) {
    const error = new Error("Invalid maxRequests");
    error.statusCode = 500;
    throw error;
  }

  if (!duration || !Number.isInteger(duration) || duration <= 0) {
    const error = new Error("Invalid Duration");
    error.statusCode = 500;
    throw error;
  }

  if (!type || !["register", "login"].includes(type)) {
    const error = new Error("Invalid type");
    error.statusCode = 500;
    throw error;
  }

  return rateLimit({
    windowMs: duration * 60 * 1000,
    limit: maxRequests,
    message: {
      status: "fail",
      message: `Too many ${type} attempts. Please try again later.`,
    },
    standardHeaders: true,
    legacyHeaders: false,
  });
}

export const loginLimiter = createRateLimiter(5, 15, "login");
export const registerLimiter = createRateLimiter(10, 15, "register");
