import { describe, expect, it } from "vitest";
import { signSession, verifySession } from "../../api/lib/session.js";
import { hashPassword, verifyPassword } from "../../api/lib/auth.js";
import { PBKDF2_ITERATIONS } from "../../api/lib/auth.js";

describe("session tokens", () => {
  const secret = "test-secret";

  it("signs and verifies a token", () => {
    const { token } = signSession(secret, 60);
    expect(verifySession(token, secret)).toBeTruthy();
  });

  it("rejects tampered, expired and wrongly signed tokens", () => {
    const { token } = signSession(secret, 60);
    const expired = signSession(secret, -10).token;
    expect(verifySession(token.replace(/.$/, "x"), secret)).toBeNull();
    expect(verifySession(token, "other-secret")).toBeNull();
    expect(verifySession(expired, secret)).toBeNull();
    expect(verifySession("garbage", secret)).toBeNull();
    expect(verifySession(token, "")).toBeNull();
  });
});

describe("password hashing", () => {
  it("verifies a correct password and rejects a wrong one", () => {
    const stored = hashPassword("correct horse battery staple");
    expect(stored.startsWith(`pbkdf2$${PBKDF2_ITERATIONS}$`)).toBe(true);
    expect(verifyPassword("correct horse battery staple", stored)).toBe(true);
    expect(verifyPassword("wrong", stored)).toBe(false);
  });

  it("rejects malformed hashes", () => {
    expect(verifyPassword("x", "")).toBe(false);
    expect(verifyPassword("x", "plain-text")).toBe(false);
    expect(verifyPassword("x", "pbkdf2$1$aa$bb")).toBe(false);
  });
});
