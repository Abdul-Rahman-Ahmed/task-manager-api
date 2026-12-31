import { z } from "zod";

export const registerValidation = z
  .object({
    email: z.string().trim().email(),
    password: z
      .string()
      .min(8, { message: "Password must be at least 8 characters long" })
      .regex(/[A-Z]/, {
        message: "Must contain at least one uppercase letter",
      })
      .regex(/[a-z]/, {
        message: "Must contain at least one lowercase letter",
      })
      .regex(/[0-9]/, { message: "Must contain at least one number" })
      .regex(/[^A-Za-z0-9\s]/, {
        message: "Must contain at least one special character",
      }),
  })
  .strict()
  .refine(
    (data) => {
      return Buffer.byteLength(data.password, "utf8") <= 72;
    },
    {
      message: "password is too long",
    },
  );

export const loginValidation = z
  .object({
    email: z.string().trim().email(),
    password: z.string().min(1, { message: "Password is required" }),
  })
  .strict()
  .refine(
    (data) => {
      return Buffer.byteLength(data.password, "utf8") <= 72;
    },
    {
      message: "password is too long",
    },
  );

export const refreshTokenValidation = z
  .object({
    refreshToken: z
      .string()
      .trim()
      .min(1, { message: "Refresh token is required" }),
  })
  .strict();

export default function authSchema(validationSchema) {
  return (req, res, next) => {
    const result = validationSchema.safeParse(req.body);
    if (!result.success) {
      const error = new Error(result.error.issues[0].message);
      error.statusCode = 400;
      return next(error);
    }
    req.body = result.data;
    next();
  };
}
