const { IdempotencyService } = require("../src/service/idempotencyService");

function fakeRepo() {
  const m = new Map();
  return {
    find: (k) => m.get(k),
    save: (k, h, status, body) => m.set(k, { request_hash: h, status, body: JSON.stringify(body) }),
  };
}

test("повтор з тим самим ключем не виконує дію вдруге і повертає той самий результат", () => {
  const svc = new IdempotencyService(fakeRepo());
  let calls = 0;
  const action = () => ({ status: 201, body: { id: ++calls } });
  const a = svc.run("k1", { x: 1 }, action);
  const b = svc.run("k1", { x: 1 }, action);
  expect(calls).toBe(1);
  expect(b.body).toEqual(a.body);
  expect(b.replayed).toBe(true);
});

test("той самий ключ з іншим тілом → 422 IDEMPOTENCY_KEY_REUSED", () => {
  const svc = new IdempotencyService(fakeRepo());
  svc.run("k1", { x: 1 }, () => ({ status: 201, body: {} }));
  expect(() => svc.run("k1", { x: 2 }, () => ({ status: 201, body: {} }))).toThrow(
    expect.objectContaining({ status: 422, code: "IDEMPOTENCY_KEY_REUSED" })
  );
});
