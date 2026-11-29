const { request, makeApp, signup } = require("./helpers");

let app;
beforeEach(() => {
  app = makeApp();
});

describe("службові ендпоінти", () => {
  test("GET /health → { status: ok } і X-Request-Id", async () => {
    const res = await request(app).get("/health").set("X-Request-Id", "demo-1");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
    expect(res.headers["x-request-id"]).toBe("demo-1");
  });

  test("GET /items публічний і повертає тестові рядки з БД (Практична 1)", async () => {
    const res = await request(app).get("/items");
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body[0]).toEqual({ id: expect.any(Number), name: expect.any(String) });
  });

  test("невідомий маршрут → 404 у єдиному форматі", async () => {
    const res = await request(app).get("/nope");
    expect(res.status).toBe(404);
    expect(res.body.code).toBe("ROUTE_NOT_FOUND");
  });

  test("rate-limit: 429 + Retry-After", async () => {
    const limited = makeApp({ rateMax: 3 });
    let last;
    for (let i = 0; i < 5; i++) last = await request(limited).get("/items");
    expect(last.status).toBe(429);
    expect(last.headers["retry-after"]).toBeDefined();
    expect(last.body.error).toBe("too_many_requests");
  });
});

describe("реєстрація та вхід", () => {
  const body = { name: "Max", email: "Max@Example.com", password: "password123" };

  test("студент реєструється: 201, токен, користувач без пароля, email у нижньому регістрі", async () => {
    const res = await request(app).post("/auth/register").send(body);
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ name: "Max", email: "max@example.com", role: "student" });
    expect(JSON.stringify(res.body)).not.toMatch(/password|hash/i);
  });

  test("валідація реєстрації: короткий пароль і поганий email → 400 REGISTRATION_INVALID", async () => {
    const res = await request(app).post("/auth/register").send({ name: "A", email: "bad", password: "123" });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("REGISTRATION_INVALID");
    expect(res.body.details.map((d) => d.field).sort()).toEqual(["email", "password"]);
  });

  test("повторний email → 409 EMAIL_TAKEN (регістр не має значення)", async () => {
    await request(app).post("/auth/register").send(body);
    const res = await request(app).post("/auth/register").send({ ...body, email: "MAX@example.com" });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("EMAIL_TAKEN");
  });

  test("викладач: без коду або з неправильним кодом → 403, з правильним → 201", async () => {
    const t = { name: "Teach", email: "t@x.io", password: "password123", role: "teacher" };
    const noCode = await request(app).post("/auth/register").send(t);
    expect(noCode.status).toBe(403);
    expect(noCode.body.code).toBe("INVALID_INVITE_CODE");
    const wrong = await request(app).post("/auth/register").send({ ...t, inviteCode: "nope" });
    expect(wrong.status).toBe(403);
    const ok = await request(app).post("/auth/register").send({ ...t, inviteCode: "invite-code" });
    expect(ok.status).toBe(201);
    expect(ok.body.user.role).toBe("teacher");
  });

  test("реєстрація викладачів вимкнена, якщо код не налаштовано", async () => {
    const closed = makeApp({ teacherInviteCode: "" });
    const res = await request(closed).post("/auth/register")
      .send({ name: "T", email: "t@x.io", password: "password123", role: "teacher", inviteCode: "" });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("TEACHER_REGISTRATION_DISABLED");
  });

  test("вхід: правильні дані → токен; неправильний пароль і невідомий email → однакова 401", async () => {
    await request(app).post("/auth/register").send(body);
    const ok = await request(app).post("/auth/login").send({ email: "max@example.com", password: "password123" });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toEqual(expect.any(String));
    const badPass = await request(app).post("/auth/login").send({ email: "max@example.com", password: "wrong-pass" });
    const noUser = await request(app).post("/auth/login").send({ email: "nobody@example.com", password: "password123" });
    expect(badPass.status).toBe(401);
    expect(noUser.status).toBe(401);
    expect(badPass.body.code).toBe("INVALID_CREDENTIALS");
    expect(noUser.body.code).toBe("INVALID_CREDENTIALS");
  });

  test("GET /auth/me повертає поточного користувача; без токена або з поганим токеном → 401", async () => {
    const { bearer } = await signup(app, { name: "Max", email: "max@example.com" });
    const me = await request(app).get("/auth/me").set("Authorization", bearer);
    expect(me.status).toBe(200);
    expect(me.body.email).toBe("max@example.com");
    const anon = await request(app).get("/auth/me");
    expect(anon.status).toBe(401);
    expect(anon.body.code).toBe("UNAUTHENTICATED");
    const bad = await request(app).get("/auth/me").set("Authorization", "Bearer abc.def.ghi");
    expect(bad.status).toBe(401);
    expect(bad.body.code).toBe("INVALID_TOKEN");
  });

  test("прострочений токен → 401 TOKEN_EXPIRED", async () => {
    const short = makeApp({ tokenTtlSeconds: -10 });
    const { bearer } = await signup(short, { name: "Max", email: "max@example.com" });
    const res = await request(short).get("/auth/me").set("Authorization", bearer);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe("TOKEN_EXPIRED");
  });

  test("обмеження частоти спроб входу: 429 після ліміту", async () => {
    const strict = makeApp({ authRateMax: 3 });
    let last;
    for (let i = 0; i < 5; i++) last = await request(strict).post("/auth/login").send({ email: "a@b.co", password: "xxxxxxxx" });
    expect(last.status).toBe(429);
  });
});

describe("завдання: доступ за ролями", () => {
  let teacher, student;
  beforeEach(async () => {
    teacher = await signup(app, { name: "Teacher", email: "t@x.io", role: "teacher" });
    student = await signup(app, { name: "Student", email: "s@x.io", role: "student" });
  });

  test("без токена всі операції із завданнями → 401", async () => {
    expect((await request(app).get("/tasks")).status).toBe(401);
    expect((await request(app).post("/tasks").send({ title: "x" })).status).toBe(401);
  });

  test("CRUD викладача за контрактом; автор записується у завдання", async () => {
    const created = await request(app).post("/tasks").set("Authorization", teacher.bearer)
      .send({ title: "Buy milk", priority: "normal" });
    expect(created.status).toBe(201);
    expect(created.body.authorId).toBe(teacher.user.id);
    const id = created.body.id;

    const list = await request(app).get("/tasks").set("Authorization", student.bearer);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].authorName).toBe("Teacher");
    expect((await request(app).get(`/tasks/${id}`).set("Authorization", student.bearer)).status).toBe(200);

    const upd = await request(app).patch(`/tasks/${id}`).set("Authorization", teacher.bearer).send({ priority: "high" });
    expect(upd.status).toBe(200);
    expect(upd.body.priority).toBe("high");

    expect((await request(app).delete(`/tasks/${id}`).set("Authorization", teacher.bearer)).status).toBe(204);
    expect((await request(app).get(`/tasks/${id}`).set("Authorization", teacher.bearer)).status).toBe(404);
  });

  test("студент не може створювати, змінювати й видаляти завдання → 403 TEACHER_ONLY", async () => {
    const t = (await request(app).post("/tasks").set("Authorization", teacher.bearer).send({ title: "A" })).body;
    const create = await request(app).post("/tasks").set("Authorization", student.bearer).send({ title: "B" });
    expect(create.status).toBe(403);
    expect(create.body.code).toBe("TEACHER_ONLY");
    expect((await request(app).patch(`/tasks/${t.id}`).set("Authorization", student.bearer).send({ title: "Z" })).status).toBe(403);
    expect((await request(app).delete(`/tasks/${t.id}`).set("Authorization", student.bearer)).status).toBe(403);
  });

  test("інший викладач не може змінювати чуже завдання → 403 NOT_TASK_OWNER", async () => {
    const other = await signup(app, { name: "Other", email: "o@x.io", role: "teacher" });
    const t = (await request(app).post("/tasks").set("Authorization", teacher.bearer).send({ title: "A" })).body;
    const res = await request(app).delete(`/tasks/${t.id}`).set("Authorization", other.bearer);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("NOT_TASK_OWNER");
  });

  test("валідація: POST /tasks без title → 400 у єдиному форматі помилки", async () => {
    const res = await request(app).post("/tasks").set("Authorization", teacher.bearer).send({});
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: "ValidationError", code: "TITLE_REQUIRED", requestId: expect.any(String) });
    expect(res.body.details[0].field).toBe("title");
  });

  test("POST /tasks з Idempotency-Key: повтор не створює дубля", async () => {
    const send = () => request(app).post("/tasks").set("Authorization", teacher.bearer)
      .set("Idempotency-Key", "k-1").send({ title: "Once" });
    const a = await send();
    const b = await send();
    expect(a.body.id).toBe(b.body.id);
    expect(b.headers["idempotent-replay"]).toBe("true");
    expect((await request(app).get("/tasks").set("Authorization", teacher.bearer)).body).toHaveLength(1);
  });
});

describe("розв'язки та оцінювання", () => {
  let teacher, student, other, task;
  beforeEach(async () => {
    teacher = await signup(app, { name: "Teacher", email: "t@x.io", role: "teacher" });
    student = await signup(app, { name: "Student", email: "s@x.io", role: "student" });
    other = await signup(app, { name: "Other", email: "o@x.io", role: "student" });
    task = (await request(app).post("/tasks").set("Authorization", teacher.bearer).send({ title: "Lab" })).body;
  });

  const submit = (who, key, content = "my answer") =>
    request(app).post("/submissions").set("Authorization", who.bearer).set("Idempotency-Key", key)
      .send({ taskId: task.id, content });

  test("POST /submissions ідемпотентний: два паралельні запити з одним ключем → один запис", async () => {
    const [a, b] = await Promise.all([submit(student, "key-1"), submit(student, "key-1")]);
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(a.body.id).toBe(b.body.id);
    expect(a.body).toMatchObject({ studentId: student.user.id, studentName: "Student", status: "submitted" });
    const list = await request(app).get(`/tasks/${task.id}/submissions`).set("Authorization", teacher.bearer);
    expect(list.body).toHaveLength(1);
  });

  test("той самий ключ в іншого студента — окрема операція (ключі розділені по користувачах)", async () => {
    const a = await submit(student, "shared-key");
    const b = await submit(other, "shared-key");
    expect(a.body.id).not.toBe(b.body.id);
  });

  test("той самий ключ з іншим тілом → 422; без ключа → 400", async () => {
    await submit(student, "key-2", "first");
    const reused = await submit(student, "key-2", "second");
    expect(reused.status).toBe(422);
    expect(reused.body.code).toBe("IDEMPOTENCY_KEY_REUSED");
    const noKey = await request(app).post("/submissions").set("Authorization", student.bearer).send({});
    expect(noKey.status).toBe(400);
    expect(noKey.body.code).toBe("IDEMPOTENCY_KEY_REQUIRED");
  });

  test("викладач не може відправляти розв'язки → 403 STUDENT_ONLY; без токена → 401", async () => {
    const res = await submit(teacher, "k-t");
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("STUDENT_ONLY");
    expect((await request(app).post("/submissions").set("Idempotency-Key", "k").send({})).status).toBe(401);
  });

  test("видимість: студент бачить лише свої розв'язки, викладач-автор — усі", async () => {
    await submit(student, "a");
    await submit(other, "b");
    const asStudent = await request(app).get(`/tasks/${task.id}/submissions`).set("Authorization", student.bearer);
    const asTeacher = await request(app).get(`/tasks/${task.id}/submissions`).set("Authorization", teacher.bearer);
    expect(asStudent.body).toHaveLength(1);
    expect(asStudent.body[0].studentId).toBe(student.user.id);
    expect(asTeacher.body).toHaveLength(2);
  });

  test("повний сценарій оцінювання: викладач оцінює → студент бачить оцінку й коментар у /submissions/mine", async () => {
    const sub = (await submit(student, "g-1")).body;
    const graded = await request(app).put(`/submissions/${sub.id}/grade`).set("Authorization", teacher.bearer)
      .send({ grade: 88, feedback: "Добра робота" });
    expect(graded.status).toBe(200);
    expect(graded.body).toMatchObject({ grade: 88, feedback: "Добра робота", status: "graded", gradedBy: teacher.user.id });

    const mine = await request(app).get("/submissions/mine").set("Authorization", student.bearer);
    expect(mine.body).toHaveLength(1);
    expect(mine.body[0]).toMatchObject({ id: sub.id, taskTitle: "Lab", grade: 88, feedback: "Добра робота", status: "graded" });
  });

  test("переоцінювання змінює оцінку; некоректна оцінка → 400 GRADE_INVALID", async () => {
    const sub = (await submit(student, "g-2")).body;
    const put = (b) => request(app).put(`/submissions/${sub.id}/grade`).set("Authorization", teacher.bearer).send(b);
    expect((await put({ grade: 50 })).status).toBe(200);
    expect((await put({ grade: 75 })).body.grade).toBe(75);
    for (const bad of [{ grade: 101 }, { grade: -1 }, { grade: 4.5 }, { grade: "90" }, {}]) {
      const res = await put(bad);
      expect(res.status).toBe(400);
      expect(res.body.code).toBe("GRADE_INVALID");
    }
  });

  test("оцінювати не можуть: студент (403 TEACHER_ONLY), чужий викладач (403 NOT_TASK_OWNER); невідомий розв'язок → 404", async () => {
    const sub = (await submit(student, "g-3")).body;
    const asStudent = await request(app).put(`/submissions/${sub.id}/grade`).set("Authorization", student.bearer).send({ grade: 100 });
    expect(asStudent.status).toBe(403);
    expect(asStudent.body.code).toBe("TEACHER_ONLY");
    const stranger = await signup(app, { name: "Stranger", email: "x@x.io", role: "teacher" });
    const asOther = await request(app).put(`/submissions/${sub.id}/grade`).set("Authorization", stranger.bearer).send({ grade: 10 });
    expect(asOther.status).toBe(403);
    expect(asOther.body.code).toBe("NOT_TASK_OWNER");
    const missing = await request(app).put("/submissions/s-none/grade").set("Authorization", teacher.bearer).send({ grade: 10 });
    expect(missing.status).toBe(404);
    expect(missing.body.code).toBe("SUBMISSION_NOT_FOUND");
  });

  test("підсумок завдання: кількість розв'язків, оцінених і середній бал; лише для автора", async () => {
    const s1 = (await submit(student, "m-1")).body;
    const s2 = (await submit(other, "m-2")).body;
    await submit(student, "m-3", "third");
    await request(app).put(`/submissions/${s1.id}/grade`).set("Authorization", teacher.bearer).send({ grade: 80 });
    await request(app).put(`/submissions/${s2.id}/grade`).set("Authorization", teacher.bearer).send({ grade: 91 });
    const res = await request(app).get(`/tasks/${task.id}/summary`).set("Authorization", teacher.bearer);
    expect(res.body).toEqual({ taskId: task.id, submissions: 3, graded: 2, averageGrade: 85.5 });
    expect((await request(app).get(`/tasks/${task.id}/summary`).set("Authorization", student.bearer)).status).toBe(403);
  });

  test("/submissions/mine доступний лише студентам", async () => {
    expect((await request(app).get("/submissions/mine").set("Authorization", teacher.bearer)).status).toBe(403);
  });

  test("розв'язок до неіснуючого завдання → 404 TASK_NOT_FOUND", async () => {
    const res = await request(app).post("/submissions").set("Authorization", student.bearer)
      .set("Idempotency-Key", "z").send({ taskId: "t-none", content: "x" });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe("TASK_NOT_FOUND");
  });

  test("видалення завдання каскадно видаляє розв'язки", async () => {
    await submit(student, "c-1");
    await request(app).delete(`/tasks/${task.id}`).set("Authorization", teacher.bearer);
    const mine = await request(app).get("/submissions/mine").set("Authorization", student.bearer);
    expect(mine.body).toHaveLength(0);
  });
});
