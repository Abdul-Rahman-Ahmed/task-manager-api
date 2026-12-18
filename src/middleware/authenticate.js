import jwt from "jsonwebtoken";

export default function authenticate(req, res, next) {
  const token = req.headers.authorization;
  if (!token) {
    const error = new Error("missing token");
    error.statusCode = 401;
    return next(error);
  }

  const splitToken = token.trim().split(/\s+/);
  if (
    splitToken.length !== 2 ||
    splitToken[0].toLowerCase() !== "bearer" ||
    splitToken[1].trim().length === 0
  ) {
    const error = new Error("Invalid Token");
    error.statusCode = 401;
    return next(error);
  }

  try {
    const decoded = jwt.verify(splitToken[1], process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
    if (
      !decoded.sub ||
      typeof decoded.sub !== "number" ||
      decoded.sub <= 0 ||
      !Number.isInteger(decoded.sub)
    ) {
      const error = new Error("Invalid Token");
      error.statusCode = 401;
      return next(error);
    }
    req.user = { id: decoded.sub };
  } catch (err) {
    const error = new Error("Invalid or expired token");
    error.statusCode = 401;
    return next(error);
  }

  next();
}
