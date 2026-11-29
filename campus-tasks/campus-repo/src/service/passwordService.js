const crypto = require("crypto");
const { promisify } = require("util");

const scrypt = promisify(crypto.scrypt);
const KEYLEN = 64;

/** Хешування паролів: scrypt + випадкова сіль. Формат: scrypt$<сіль hex>$<хеш hex>. */
class PasswordService {
  async hash(password) {
    const salt = crypto.randomBytes(16);
    const key = await scrypt(password, salt, KEYLEN);
    return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
  }

  async verify(password, stored) {
    const [scheme, saltHex, keyHex] = String(stored).split("$");
    if (scheme !== "scrypt" || !saltHex || !keyHex) return false;
    const expected = Buffer.from(keyHex, "hex");
    const actual = await scrypt(password, Buffer.from(saltHex, "hex"), expected.length);
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  }
}
module.exports = { PasswordService };
