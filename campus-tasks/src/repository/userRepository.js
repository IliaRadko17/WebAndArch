const { User } = require("../domain/User");

const toUser = (r) =>
  r && new User({ id: r.id, name: r.name, email: r.email, role: r.role, createdAt: r.created_at });

class UserRepository {
  constructor(db) {
    this.db = db;
  }
  insert(user, passwordHash) {
    this.db.prepare(
      `INSERT INTO users (id,name,email,role,password_hash,created_at)
       VALUES (@id,@name,@email,@role,@passwordHash,@createdAt)`
    ).run({ id: user.id, name: user.name, email: user.email, role: user.role, passwordHash, createdAt: user.createdAt });
    return user;
  }
  get(id) {
    return toUser(this.db.prepare("SELECT * FROM users WHERE id = ?").get(id));
  }
  /** Повертає { user, passwordHash } або undefined. */
  findByEmail(email) {
    const r = this.db.prepare("SELECT * FROM users WHERE email = ?").get(email);
    return r ? { user: toUser(r), passwordHash: r.password_hash } : undefined;
  }
}
module.exports = { UserRepository };
