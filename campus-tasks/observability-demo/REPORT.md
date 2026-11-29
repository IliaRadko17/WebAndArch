# Практична 8 — Observability (Grafana, Loki, Tempo, OpenTelemetry)

Рівень: **75 балів** (60 + власний RED-дашборд).

## Рівень 60 — запуск стенда і перегляд

Стенд запущено командою:

```bash
docker compose up -d --build
```

Перевірено, що відкриваються: API (http://localhost:3000), Grafana (http://localhost:3001, `admin`/`admin`),
Prometheus (http://localhost:9090), Loki (http://localhost:3100), Tempo (http://localhost:3200).
Контейнер `loadgen` залишено працювати, тому в системі постійно є трафік.

### 1. RED-дашборд «Observability Demo / RED»

![RED-дашборд](docs/screenshots/red-dashboard.png)

_Підпис:_ На дашборді видно три сигнали RED для сервісу `demo-app`: **Rate** (кількість запитів за секунду по маршрутах),
**Errors** (частка відповідей 5xx) і **Duration** (p95 затримки). Графіки оновлюються, бо loadgen генерує запити до API.

### 2. Трейс у Tempo

![Trace у Tempo](docs/screenshots/tempo-trace.png)

_Підпис:_ У Grafana → Explore → Tempo відкрито один трейс сервісу `demo-app`: видно дерево span-ів, їх тривалість і те,
який крок запиту (наприклад, звернення до «БД» у `/api/checkout`) забрав найбільше часу.

### 3. Логи в Loki

![Логи Loki](docs/screenshots/loki-logs.png)

_Підпис:_ У Grafana → Explore → Loki запит `{service="demo-app"}` повертає JSON-логи сервісу (рівень, повідомлення,
`request_id`, у логах помилок — `trace_id`).

> ⚠️ Скріншоти робіть із власного запуску й підставте замість шляхів вище; підписи відредагуйте за тим, що реально бачите.

## Рівень 75 — власний дашборд «My Demo RED»

Файл дашборду: [`docs/my-demo-red-dashboard.json`](docs/my-demo-red-dashboard.json)
(та сама копія в `grafana/provisioning/dashboards/my-demo-red.json`, тому він з'являється в Grafana автоматично).

Налаштування: часове вікно за замовчуванням **15 хвилин**, автооновлення 10 с. Усі чотири панелі використовують
глобальний time picker дашборду, тому зміна періоду зверху впливає на всі панелі одночасно.

![Мій дашборд](docs/screenshots/my-demo-red.png)

### Панелі та запити

**1. Requests per second (demo-app)** — PromQL:

```promql
sum(rate(http_requests_total{job="demo-app"}[1m])) by (route)
```

Показує навантаження на сервіс у розрізі маршрутів. У проді за цією панеллю видно піки трафіку, раптове падіння
(сервіс «мовчить») та яким ендпоінтом користуються найбільше.

**2. Error rate, % (5xx / усі запити)** — PromQL:

```promql
100 * (sum(rate(http_requests_error_total{job="demo-app"}[1m])) or vector(0))
/ sum(rate(http_requests_total{job="demo-app"}[1m]))
```

Відсоток відповідей 5xx від усіх запитів (`or vector(0)` дає 0 %, коли помилок ще не було). Це головний індикатор
здоров'я сервісу для користувачів; саме на ньому будують алерти й SLO.

**3. Latency p95 (ms)** — PromQL:

```promql
histogram_quantile(0.95, sum by (le) (rate(http_request_duration_ms_bucket{job="demo-app"}[5m])))
```

95 % запитів виконуються швидше за це значення. На відміну від середнього, p95 показує «хвіст» повільних запитів,
які реально відчувають користувачі; зростання p95 — привід перевірити БД, зовнішні виклики, навантаження.

**4. Logs (Loki): demo-app, errors** — LogQL:

```logql
{service="demo-app"} |~ `(?i)error|level\\?":\s*(50|60)`
```

Таблиця логів сервісу `demo-app`, відфільтрована за помилками (слово `error` або рівень pino 50/60). У проді це
швидкий перехід від «підскочив error rate» до конкретних повідомлень, `request_id` і `trace_id`, за яким можна відкрити трейс у Tempo.

> Метрики збирає Prometheus із `/metrics` сервісу (job `demo-app`). Якщо назви метрик у вашій версії стенда інші,
> перевірте їх у Prometheus (`http://localhost:9090`) або Explore і замініть у запитах.

### Експорт і імпорт дашборду

- Експорт: Dashboard → **Share → Export → Save to file** (JSON кладемо в `docs/`).
- Імпорт: Dashboards → **New → Import** → завантажити `docs/my-demo-red-dashboard.json`.

## Що здано

- Цей звіт (`REPORT.md`) з розділами 60 і 75
- Скріншоти в `docs/screenshots/`
- Файл дашборду `docs/my-demo-red-dashboard.json`
