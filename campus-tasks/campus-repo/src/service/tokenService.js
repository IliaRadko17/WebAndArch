const crypto = require("crypto");
const { unauthorized } = require("../domain/errors");

const b64 = (data) => Buffer.from(data).toString("base64url");

/**
 * JWT (HS256) на node:crypto, без зовнішніх бібліотек.
 * Алгоритм зафіксований (HS256) — токени з іншим alg (зокрема "none") відхиляються.
 */
class TokenService {
  constructor(secret, { ttlSeconds = 8 * 3600, clock = () => Date.now() } = {}) {
    if (!secret) throw new Error("JWT secret is required");
    this.secret = secret;
    this.ttlSeconds = ttlSeconds;
    this.clock = clock;
  }

  #signature(data) {
    return crypto.createHmac("sha256", this.secret).update(data).digest("base64url");
  }

  sign(claims) {
    const iat = Math.floor(this.clock() / 1000);
    const header = b64(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const payload = b64(JSON.stringify({ ...claims, iat, exp: iat + this.ttlSeconds }));
    return `${header}.${payload}.${this.#signature(`${header}.${payload}`)}`;
  }

  /** Повертає claims або кидає 401 INVALID_TOKEN / TOKEN_EXPIRED. */
  verify(token) {
    const invalid = () => unauthorized("INVALID_TOKEN", "Invalid token");
    const parts = typeof token === "string" ? token.split(".") : [];
    if (parts.length !== 3) throw invalid();
    const [h, p, sig] = parts;

    let header;
    try {
      header = JSON.parse(Buffer.from(h, "base64url").toString("utf8"));
    } catch {
      throw invalid();
    }
    if (header?.alg !== "HS256") throw invalid();

    const expected = Buffer.from(this.#signature(`${h}.${p}`));
    const actual = Buffer.from(sig);
    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) throw invalid();

    let claims;
    try {
      claims = JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
    } catch {
      throw invalid();
    }
    if (typeof claims?.exp !== "number" || typeof claims?.sub !== "string") throw invalid();
    if (claims.exp <= Math.floor(this.clock() / 1000)) throw unauthorized("TOKEN_EXPIRED", "Token expired");
    return claims;
  }
}
module.exports = { TokenService };
