const request = require("supertest");
const { createApp } = require("../src/app");
const { openDb } = require("../src/db/db");
const { User } = require("../src/domain/User");

const INVITE = "invite-code";

/** Застосунок із БД у пам'яті та передбачуваними налаштуваннями. */
function makeApp(opts = {}) {
  return createApp({
    db: openDb(":memory:"),
    rateMax: 1000,
    authRateMax: 1000,
    chaosOn: false,
    jwtSecret: "test-secret",
    teacherInviteCode: INVITE,
    ...opts,
  });
}

/** Реєструє користувача через API і повертає токен, користувача та заголовок авторизації. */
async function signup(app, { name = "User", email, role = "student", password = "password123" }) {
  const body = { name, email, password, role, ...(role === "teacher" ? { inviteCode: INVITE } : {}) };
  const res = await request(app).post("/auth/register").send(body);
  if (res.status !== 201) throw new Error(`signup failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.token, user: res.body.user, bearer: `Bearer ${res.body.token}` };
}

const teacher = (over = {}) => new User({ id: "u-teacher", name: "Teacher", email: "t@x.io", role: "teacher", ...over });
const student = (over = {}) => new User({ id: "u-student", name: "Student", email: "s@x.io", role: "student", ...over });

module.exports = { request, makeApp, signup, teacher, student, INVITE };
