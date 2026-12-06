import { describe, expect, test } from "vitest";
import {
  issueTrainingSession,
  verifyTrainingSession,
} from "./training-session";

const startedAt = new Date("2030-02-06T12:00:00.000Z");
const expiresAt = new Date("2030-02-07T12:00:00.000Z");
const testKey = "a3".repeat(32);

describe("training session", () => {
  test("issues different session tokens and ownership hashes at the same time", () => {
    const first = issueTrainingSession(testKey, startedAt);
    const second = issueTrainingSession(testKey, startedAt);

    expect(first.token).not.toBe(second.token);
    expect(first.session.sessionHash).toMatch(/^[a-f0-9]{64}$/);
    expect(first.session.sessionHash).not.toBe(second.session.sessionHash);
    expect(first.session.expiresAt).toEqual(expiresAt);
  });

  test("verifies ownership until the exact 24-hour expiry boundary", () => {
    const issued = issueTrainingSession(testKey, startedAt);

    expect(verifyTrainingSession(issued.token, testKey, startedAt)).toEqual(
      issued.session,
    );
    expect(
      verifyTrainingSession(
        issued.token,
        testKey,
        new Date("2030-02-07T11:59:59.999Z"),
      ),
    ).toEqual(issued.session);
    expect(verifyTrainingSession(issued.token, testKey, expiresAt)).toBeNull();
  });

  test("rejects a modified token", () => {
    const { token } = issueTrainingSession(testKey, startedAt);
    const modified = `${token.startsWith("A") ? "B" : "A"}${token.slice(1)}`;

    expect(verifyTrainingSession(modified, testKey, startedAt)).toBeNull();
  });

  test("rejects a token signed by a different server key", () => {
    const { token } = issueTrainingSession(testKey, startedAt);

    expect(verifyTrainingSession(token, "b7".repeat(32), startedAt)).toBeNull();
  });

  test.each([undefined, "", "not-a-signed-token"])(
    "does not grant ownership for %j",
    (token) => {
      expect(verifyTrainingSession(token, testKey, startedAt)).toBeNull();
    },
  );
});
