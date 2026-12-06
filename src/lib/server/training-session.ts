import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

export const trainingSessionCookie = "training_session";

const sessionLifetimeMs = 24 * 60 * 60 * 1000;
const tokenPattern = /^([A-Za-z0-9_-]{43})\.(\d{1,16})\.([A-Za-z0-9_-]{43})$/;

export type TrainingSession = { sessionHash: string; expiresAt: Date };

function signature(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function scopeFor(id: string, expiry: number): TrainingSession {
  return {
    sessionHash: createHash("sha256").update(id).digest("hex"),
    expiresAt: new Date(expiry),
  };
}

export function issueTrainingSession(secret: string, now = new Date()) {
  const id = randomBytes(32).toString("base64url");
  const expiry = now.getTime() + sessionLifetimeMs;
  const payload = `${id}.${expiry}`;

  return {
    token: `${payload}.${signature(payload, secret)}`,
    session: scopeFor(id, expiry),
  };
}

export function verifyTrainingSession(
  token: string | undefined,
  secret: string,
  now = new Date(),
): TrainingSession | null {
  const match = tokenPattern.exec(token ?? "");
  if (!match) return null;

  const [, id, encodedExpiry, providedSignature] = match;
  const expiry = Number(encodedExpiry);
  if (!Number.isSafeInteger(expiry) || expiry <= now.getTime()) return null;

  const expectedSignature = signature(`${id}.${encodedExpiry}`, secret);
  if (
    !timingSafeEqual(
      Buffer.from(providedSignature),
      Buffer.from(expectedSignature),
    )
  ) {
    return null;
  }

  return scopeFor(id, expiry);
}
