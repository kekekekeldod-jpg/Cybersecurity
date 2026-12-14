import argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { createConcurrencyLimiter } from './concurrency.js';

// 64 MiB je Operation, drei Iterationen. Nicht für Lastschutz abschwächen.
export const ARGON2_OPTIONS = { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 };
export async function createPasswordService() {
  const run = createConcurrencyLimiter(2);
  // Erzeugt beim Start einen gültigen Hash ohne zugehöriges Benutzerkonto.
  const dummy = await argon2.hash(randomBytes(32).toString('hex'), ARGON2_OPTIONS);
  return {
    hash: password => run(() => argon2.hash(password, ARGON2_OPTIONS)),
    verify: (hash, password) => run(() => argon2.verify(hash ?? dummy, password)),
  };
}
