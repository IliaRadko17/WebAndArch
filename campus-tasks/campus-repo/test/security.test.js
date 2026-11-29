const { PasswordService } = require("../src/service/passwordService");
const { TokenService } = require("../src/service/tokenService");

describe("PasswordService (scrypt)", () => {
  const svc = new PasswordService();

  test("хеш не містить пароля, верифікація приймає правильний і відхиляє неправильний", async () => {
    const h = await svc.hash("password123");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(h).not.toContain("password123");
    expect(await svc.verify("password123", h)).toBe(true);
    expect(await svc.verify("wrong-password", h)).toBe(false);
  });

  test("однакові паролі дають різні хеші (випадкова сіль), сміття замість хешу → false", async () => {
    expect(await svc.hash("password123")).not.toBe(await svc.hash("password123"));
    expect(await svc.verify("x", "garbage")).toBe(false);
  });
});

describe("TokenService (JWT HS256)", () => {
  let now = 1_700_000_000_000;
  const svc = new TokenService("secret", { ttlSeconds: 60, clock: () => now });

  test("підписаний токен успішно перевіряється й містить claims", () => {
    const claims = svc.verify(svc.sign({ sub: "u-1", role: "teacher" }));
    expect(claims).toMatchObject({ sub: "u-1", role: "teacher" });
    expect(claims.exp - claims.iat).toBe(60);
  });

  test("підроблений підпис або змінений payload → INVALID_TOKEN", () => {
    const token = svc.sign({ sub: "u-1" });
    const [h, , s] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ sub: "u-admin", exp: 9999999999 })).toString("base64url");
    expect(() => svc.verify(`${h}.${forged}.${s}`)).toThrow(expect.objectContaining({ status: 401, code: "INVALID_TOKEN" }));
    expect(() => svc.verify(token + "x")).toThrow(expect.objectContaining({ code: "INVALID_TOKEN" }));
    expect(() => svc.verify("not-a-token")).toThrow(expect.objectContaining({ code: "INVALID_TOKEN" }));
  });

  test("токен з alg=none відхиляється", () => {
    const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const none = `${enc({ alg: "none", typ: "JWT" })}.${enc({ sub: "u-1", exp: 9999999999 })}.`;
    expect(() => svc.verify(none)).toThrow(expect.objectContaining({ code: "INVALID_TOKEN" }));
  });

  test("токен, підписаний іншим секретом, відхиляється", () => {
    const other = new TokenService("another-secret", { clock: () => now });
    expect(() => svc.verify(other.sign({ sub: "u-1" }))).toThrow(expect.objectContaining({ code: "INVALID_TOKEN" }));
  });

  test("прострочений токен → TOKEN_EXPIRED", () => {
    const token = svc.sign({ sub: "u-1" });
    now += 61_000;
    expect(() => svc.verify(token)).toThrow(expect.objectContaining({ status: 401, code: "TOKEN_EXPIRED" }));
    now -= 61_000;
  });

  test("без секрету сервіс не створюється", () => {
    expect(() => new TokenService("")).toThrow();
  });
});
