const crypto = require("crypto");
const { User } = require("../domain/User");
const { unauthorized, forbidden, conflict } = require("../domain/errors");

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

/** Реєстрація, вхід і перевірка токена (контекст "Identity"). */
class AuthService {
  constructor({ userRepo, passwords, tokens, teacherInviteCode = "", clock = () => new Date() }) {
    this.userRepo = userRepo;
    this.passwords = passwords;
    this.tokens = tokens;
    this.teacherInviteCode = teacherInviteCode;
    this.clock = clock;
  }

  async register(input) {
    User.validateRegistration(input);
    const role = input.role ?? "student";
    if (role === "teacher") {
      if (!this.teacherInviteCode) {
        throw forbidden("TEACHER_REGISTRATION_DISABLED", "Teacher registration is disabled");
      }
      if (typeof input.inviteCode !== "string" || !safeEqual(input.inviteCode, this.teacherInviteCode)) {
        throw forbidden("INVALID_INVITE_CODE", "Invalid teacher invite code");
      }
    }
    const email = User.normalizeEmail(input.email);
    const passwordHash = await this.passwords.hash(input.password);

    // перевірка й вставка без await між ними — атомарні в одному потоці Node
    if (this.userRepo.findByEmail(email)) throw conflict("EMAIL_TAKEN", "Email is already registered");
    const user = this.userRepo.insert(new User({
      id: "u-" + crypto.randomUUID().slice(0, 8),
      name: input.name.trim(),
      email,
      role,
      createdAt: this.clock().toISOString(),
    }), passwordHash);
    return { token: this.tokens.sign({ sub: user.id, role: user.role }), user: user.toPublic() };
  }

  async login(input) {
    const email = User.normalizeEmail(input?.email);
    const found = typeof email === "string" ? this.userRepo.findByEmail(email) : undefined;
    // для неіснуючого email теж виконуємо хешування — однаковий час відповіді
    this.dummyHash ??= await this.passwords.hash("dummy-password");
    const ok = await this.passwords.verify(String(input?.password ?? ""), found ? found.passwordHash : this.dummyHash);
    if (!found || !ok) throw unauthorized("INVALID_CREDENTIALS", "Invalid email or password");
    return { token: this.tokens.sign({ sub: found.user.id, role: found.user.role }), user: found.user.toPublic() };
  }

  /** Заголовок Authorization: Bearer <token> → користувач із БД (роль береться з БД, не з токена). */
  authenticate(authorizationHeader) {
    const m = /^Bearer\s+(\S+)$/i.exec(authorizationHeader || "");
    if (!m) throw unauthorized("UNAUTHENTICATED", "Authentication required");
    const claims = this.tokens.verify(m[1]);
    const user = this.userRepo.get(claims.sub);
    if (!user) throw unauthorized("INVALID_TOKEN", "Invalid token");
    return user;
  }
}
module.exports = { AuthService };
