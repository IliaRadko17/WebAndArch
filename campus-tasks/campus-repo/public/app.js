import { fetchWithResilience, checkHealth } from "./lib/http.js";
import { getOrReuseKey, releaseKey } from "./lib/idempotency.js";
import { getSession, saveSession, clearSession } from "./lib/session.js";

const $ = (id) => document.getElementById(id);
const FAIL_LIMIT = 3; // після стількох поспіль збоїв вмикаємо degraded mode
const COOLDOWN_MS = 8000;
let failStreak = 0;
let session = getSession(); // { token, user } або null

// ---------- DOM-хелпер: усе, що користувач ввів, вставляється як текст (без innerHTML) ----------
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) node.setAttribute(k, v === true ? "" : String(v));
  }
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}

// ---------- degraded mode ----------
function setDegraded(on) {
  $("degraded").hidden = !on;
  document.querySelectorAll("button").forEach((b) => (b.disabled = on));
}
function reportResult(ok) {
  failStreak = ok ? 0 : failStreak + 1;
  if (failStreak >= FAIL_LIMIT) {
    setDegraded(true);
    setTimeout(async () => {
      if (await checkHealth()) failStreak = 0;
      setDegraded(failStreak >= FAIL_LIMIT);
    }, COOLDOWN_MS);
  }
}

// ---------- API-клієнт: додає токен, обробляє 401 ----------
async function api(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (session?.token) headers.Authorization = `Bearer ${session.token}`;
  try {
    const res = await fetchWithResilience(path, { ...opts, headers });
    reportResult(res.status < 500);
    const isLoginCall = path === "/auth/login" || path === "/auth/register";
    if (res.status === 401 && session && !isLoginCall) logout("Сесія завершилась. Увійдіть знову.");
    return res;
  } catch (e) {
    reportResult(false);
    throw e;
  }
}

const MESSAGES = {
  INVALID_CREDENTIALS: "Невірний email або пароль",
  EMAIL_TAKEN: "Цей email уже зареєстрований",
  INVALID_INVITE_CODE: "Невірний код запрошення викладача",
  TEACHER_REGISTRATION_DISABLED: "Реєстрація викладачів вимкнена",
  TEACHER_ONLY: "Ця дія доступна лише викладачам",
  STUDENT_ONLY: "Ця дія доступна лише студентам",
  NOT_TASK_OWNER: "Це може зробити лише автор завдання",
  GRADE_INVALID: "Оцінка має бути цілим числом від 0 до 100",
  RATE_LIMITED: "Забагато запитів, спробуйте трохи пізніше",
};
async function errText(res) {
  const b = await res.json().catch(() => ({}));
  const known = MESSAGES[b.code];
  const details = Array.isArray(b.details) ? b.details.map((d) => d.message).join("; ") : "";
  const base = known ?? (details || `${res.status} ${b.error ?? ""} ${b.code ?? ""}`.trim());
  return `${base} (requestId: ${b.requestId ?? res.headers.get("X-Request-Id")})`;
}
const show = (node, text, ok = false) => {
  node.textContent = text;
  node.className = "msg " + (text ? (ok ? "okmsg" : "err") : "");
};

// ---------- health ----------
async function refreshHealth() {
  const ok = await checkHealth();
  const node = $("health");
  node.textContent = ok ? "API: ok" : "API: недоступний";
  node.className = "badge " + (ok ? "ok" : "bad");
}

// ---------- сесія та перемикання екранів ----------
function logout(message = "") {
  session = null;
  clearSession();
  render();
  show($("auth-msg"), message, false);
}

function render() {
  const user = session?.user;
  $("auth-section").hidden = Boolean(user);
  $("app").hidden = !user;
  $("userbar").hidden = !user;
  if (!user) {
    $("tasks").replaceChildren();
    $("mine").replaceChildren();
    return;
  }
  $("who").textContent = user.name;
  $("role").textContent = user.role === "teacher" ? "викладач" : "студент";
  $("teacher-panel").hidden = user.role !== "teacher";
  $("student-panel").hidden = user.role !== "student";
  loadTasks().catch(() => {});
  if (user.role === "student") loadMine().catch(() => {});
}

// ---------- вхід і реєстрація ----------
function showTab(name) {
  $("login-form").hidden = name !== "login";
  $("register-form").hidden = name !== "register";
  show($("auth-msg"), "");
}
$("tab-login").addEventListener("click", () => showTab("login"));
$("tab-register").addEventListener("click", () => showTab("register"));
$("r-role").addEventListener("change", () => {
  const teacher = $("r-role").value === "teacher";
  $("r-invite").hidden = !teacher;
  $("r-invite").required = teacher;
});

async function authenticate(path, payload) {
  try {
    const res = await api(path, { method: "POST", body: JSON.stringify(payload) });
    if (!res.ok) return show($("auth-msg"), await errText(res));
    const body = await res.json();
    session = { token: body.token, user: body.user };
    saveSession(session);
    show($("auth-msg"), "");
    render();
  } catch {
    show($("auth-msg"), "Мережева помилка. Спробуйте ще раз.");
  }
}
$("login-form").addEventListener("submit", (e) => {
  e.preventDefault();
  authenticate("/auth/login", { email: $("l-email").value, password: $("l-password").value });
});
$("register-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const payload = {
    name: $("r-name").value,
    email: $("r-email").value,
    password: $("r-password").value,
    role: $("r-role").value,
  };
  if (payload.role === "teacher") payload.inviteCode = $("r-invite").value;
  authenticate("/auth/register", payload);
});
$("logout").addEventListener("click", () => logout());

// ---------- Практична 1: Load items ----------
$("load-items").addEventListener("click", async () => {
  const ul = $("items");
  ul.replaceChildren();
  try {
    const res = await api("/items");
    for (const it of await res.json()) ul.append(el("li", {}, `${it.id}. ${it.name}`));
  } catch {
    ul.textContent = "Не вдалося завантажити items";
  }
});

// ---------- Завдання ----------
async function loadTasks() {
  const res = await api("/tasks");
  if (!res.ok) return;
  const tasks = await res.json();
  const ul = $("tasks");
  const select = $("sub-task");
  ul.replaceChildren();
  select.replaceChildren();
  if (!tasks.length) ul.append(el("li", { class: "muted" }, "Завдань поки немає"));
  for (const t of tasks) {
    ul.append(taskCard(t));
    select.append(el("option", { value: t.id }, t.title));
  }
}

function taskCard(t) {
  const user = session.user;
  const own = user.role === "teacher" && (t.authorId === user.id || t.authorId === null);
  const panel = el("div", { hidden: true });
  const buttons = [];
  if (own) {
    buttons.push(el("button", { type: "button", onclick: () => toggleSubmissions(t, panel) }, "Розв'язки"));
    buttons.push(el("button", {
      type: "button",
      onclick: async () => {
        if (!confirm("Видалити завдання разом з усіма розв'язками?")) return;
        const res = await api(`/tasks/${t.id}`, { method: "DELETE" });
        if (!res.ok) alert(await errText(res));
        loadTasks();
      },
    }, "Видалити"));
  }
  return el("li", { class: "card" },
    el("div", {}, el("b", {}, t.title), " ", el("span", { class: "tag" }, t.priority),
      t.dueDate ? ` · до ${t.dueDate}` : "", t.authorName ? ` · викладач: ${t.authorName}` : ""),
    t.description ? el("div", { class: "muted" }, t.description) : null,
    el("div", { class: "row" }, ...buttons),
    panel);
}

$("task-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = { title: $("t-title").value, priority: $("t-priority").value };
  if ($("t-due").value) payload.dueDate = $("t-due").value;
  if ($("t-desc").value.trim()) payload.description = $("t-desc").value;
  const res = await api("/tasks", { method: "POST", body: JSON.stringify(payload) });
  show($("task-msg"), res.ok ? "Завдання створено" : await errText(res), res.ok);
  if (res.ok) {
    e.target.reset();
    loadTasks();
  }
});

// ---------- Викладач: розв'язки та оцінювання ----------
async function toggleSubmissions(t, panel) {
  if (!panel.hidden) {
    panel.hidden = true;
    return;
  }
  panel.hidden = false;
  await renderSubmissions(t, panel);
}

async function renderSubmissions(t, panel) {
  panel.replaceChildren(el("div", { class: "muted" }, "Завантаження…"));
  const [subsRes, sumRes] = await Promise.all([api(`/tasks/${t.id}/submissions`), api(`/tasks/${t.id}/summary`)]);
  if (!subsRes.ok) {
    panel.replaceChildren(el("div", { class: "err" }, await errText(subsRes)));
    return;
  }
  const subs = await subsRes.json();
  const sum = sumRes.ok ? await sumRes.json() : null;
  const head = sum
    ? `Розв'язків: ${sum.submissions}, оцінено: ${sum.graded}, середній бал: ${sum.averageGrade ?? "—"}`
    : "";
  panel.replaceChildren(
    el("h3", {}, "Розв'язки студентів"),
    el("div", { class: "muted" }, head),
    ...(subs.length ? subs.map((s) => submissionRow(s, t, panel)) : [el("div", { class: "muted" }, "Розв'язків ще немає")]));
}

function submissionRow(s, t, panel) {
  const grade = el("input", { type: "number", min: 0, max: 100, placeholder: "0–100", value: s.grade ?? "", style: "width:6rem" });
  const feedback = el("input", { placeholder: "Коментар", value: s.feedback ?? "", style: "min-width:14rem" });
  const msg = el("span", { class: "msg" });
  const save = el("button", {
    type: "button",
    onclick: async () => {
      const value = grade.value === "" ? null : Number(grade.value);
      const res = await api(`/submissions/${s.id}/grade`, {
        method: "PUT",
        body: JSON.stringify({ grade: value, feedback: feedback.value }),
      });
      if (res.ok) await renderSubmissions(t, panel);
      else show(msg, await errText(res));
    },
  }, s.status === "graded" ? "Змінити оцінку" : "Оцінити");
  return el("div", { class: "card" },
    el("div", {}, el("b", {}, s.studentName), " ",
      el("span", { class: `tag ${s.status}` }, s.status === "graded" ? `оцінено: ${s.grade}` : "очікує оцінки"),
      el("small", {}, ` · ${new Date(s.createdAt).toLocaleString("uk-UA")}`)),
    el("pre", {}, s.content),
    el("div", { class: "row" }, grade, feedback, save, msg));
}

// ---------- Студент: відправка (ідемпотентний POST) і мої оцінки ----------
function readSubmission() {
  return { taskId: $("sub-task").value, content: $("sub-content").value };
}
function sendSubmission(payload, idem) {
  return api("/submissions", {
    method: "POST",
    body: JSON.stringify(payload),
    idempotencyKey: idem.key,
    retry: { retries: 2, baseDelayMs: 300, timeoutMs: 3500, jitter: true },
  });
}

$("sub-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = readSubmission();
  const idem = await getOrReuseKey(payload);
  try {
    const res = await sendSubmission(payload, idem);
    const body = await res.json();
    show($("sub-msg"), res.ok ? `Прийнято: ${body.id} (requestId: ${body.requestId})` : await errText(res), res.ok);
    if (res.ok) {
      releaseKey(idem.storageKey);
      $("sub-content").value = "";
      loadMine();
    }
  } catch {
    show($("sub-msg"), "Мережева помилка / таймаут. Повторна відправка безпечна (той самий Idempotency-Key).");
  }
});

// демонстрація подвійного кліку: два паралельні запити з одним ключем → однаковий id
$("double").addEventListener("click", async () => {
  const payload = readSubmission();
  const idem = await getOrReuseKey(payload);
  const [a, b] = await Promise.all([sendSubmission(payload, idem), sendSubmission(payload, idem)]);
  const [ba, bb] = [await a.json(), await b.json()];
  const same = ba.id && ba.id === bb.id;
  show($("sub-msg"), `Відповіді: ${a.status}/${b.status}; id: ${ba.id} / ${bb.id} → ${same ? "ОДНАКОВІ (без дубля)" : "РІЗНІ"}`, Boolean(same));
  if (a.ok && b.ok) {
    releaseKey(idem.storageKey);
    loadMine();
  }
});

async function loadMine() {
  const res = await api("/submissions/mine");
  if (!res.ok) return;
  const list = await res.json();
  const ul = $("mine");
  ul.replaceChildren();
  if (!list.length) ul.append(el("li", { class: "muted" }, "Ви ще нічого не відправляли"));
  for (const s of list) {
    ul.append(el("li", { class: "card" },
      el("div", {}, el("b", {}, s.taskTitle ?? s.taskId), " ",
        el("span", { class: `tag ${s.status}` }, s.status === "graded" ? `оцінка: ${s.grade}` : "очікує оцінки"),
        el("small", {}, ` · ${new Date(s.createdAt).toLocaleString("uk-UA")}`)),
      el("pre", {}, s.content),
      s.feedback ? el("div", {}, el("b", {}, "Коментар викладача: "), s.feedback) : null));
  }
}

// ---------- старт ----------
async function init() {
  if (session?.token) {
    const res = await api("/auth/me").catch(() => null);
    if (res?.ok) {
      session.user = await res.json();
      saveSession(session);
    }
  }
  render();
}
refreshHealth();
setInterval(refreshHealth, 15000);
init();
