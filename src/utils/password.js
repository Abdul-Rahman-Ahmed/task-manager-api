import bcrypt from "bcrypt";
export async function hashPassword(password) {
  const hashedPassword = await bcrypt.hash(
    password,
    Number(process.env.SALT_ROUND) || 12,
  );
  return hashedPassword;
}

export async function comparePassword(plainPassword, hashPassword) {
  return bcrypt.compare(plainPassword, hashPassword);
}
