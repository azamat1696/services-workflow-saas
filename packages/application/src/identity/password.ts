import argon2 from "argon2";

const TEST_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 4096,
  timeCost: 1,
  parallelism: 1,
} as const;

const STANDARD_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

export async function hashPassword(password: string, appEnv: string): Promise<string> {
  const options = appEnv === "test" ? TEST_OPTIONS : STANDARD_OPTIONS;
  return argon2.hash(password, options);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(passwordHash, password);
  } catch {
    return false;
  }
}
