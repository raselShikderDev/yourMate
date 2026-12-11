import * as nodeArgon from "@node-rs/argon2";

/**
 * Password hashing via argon2id.
 *
 * We use `@node-rs/argon2` on every runtime, not the runtime built-in
 * `Bun.password`. Reason: Bun's `password.verify()` throws
 * "UnsupportedAlgorithm" on Windows even for hashes it just produced (observed
 * on bun 1.4.x / Windows). `@node-rs/argon2` is a Rust binding with prebuilt
 * binaries for Node and Bun, produces the standard PHC `$argon2id$` format, and
 * verifies reliably on every platform. Using one implementation everywhere also
 * means a hash written locally verifies in production with no migration.
 *
 * The exported names mirror the previous `Bun.password` call shape
 * (`hashPassword(value, opts)` and `verifyPassword(hash, value)`) so the call
 * sites did not have to change.
 */

type HashOptions = {
  algorithm: "argon2id";
};

export async function hashPassword(
  value: string,
  options: HashOptions = { algorithm: "argon2id" },
): Promise<string> {
  // @node-rs/argon2 defaults to argon2id; be explicit to match prior output.
  return nodeArgon.hash(value, {
    algorithm: nodeArgon.Algorithm.Argon2id,
  });
}

export async function verifyPassword(
  hash: string,
  value: string,
): Promise<boolean> {
  try {
    return await nodeArgon.verify(hash, value);
  } catch {
    // A malformed or non-argon2 hash should read as "no match", not throw.
    return false;
  }
}
