// Сесія в sessionStorage (зникає після закриття вкладки); якщо сховище недоступне — у пам'яті.
const KEY = "campus-session";
let memory = null;

export function getSession() {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* сховище недоступне */
  }
  return memory;
}

export function saveSession(session) {
  memory = session;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    /* ignore */
  }
}

export function clearSession() {
  memory = null;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
