import { uuid } from "./uuid.js";

// Практична 5: один і той самий payload → один і той самий Idempotency-Key (поки операція не завершена).

// Запасний хеш (cyrb53) для незахищеного контексту, де немає crypto.subtle.
function fallbackHash(str) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

export async function payloadHash(obj) {
  const json = JSON.stringify(obj);
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return fallbackHash(json);
  const digest = await subtle.digest("SHA-256", new TextEncoder().encode(json));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function getOrReuseKey(payload) {
  const h = await payloadHash(payload);
  try {
    const existing = localStorage.getItem(`idem:${h}`);
    if (existing) return { key: existing, storageKey: `idem:${h}` };
    const fresh = uuid();
    localStorage.setItem(`idem:${h}`, fresh);
    return { key: fresh, storageKey: `idem:${h}` };
  } catch {
    return { key: uuid(), storageKey: null }; // localStorage недоступний
  }
}

/** Після успішного виконання ключ звільняємо — наступна свідома відправка буде новою операцією. */
export function releaseKey(storageKey) {
  try {
    if (storageKey) localStorage.removeItem(storageKey);
  } catch {
    /* ignore */
  }
}
