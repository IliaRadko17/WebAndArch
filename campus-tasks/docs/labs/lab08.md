# Практична 8 — Observability (Grafana, Loki, Tempo)

## Мета

Побачити стан сервісу через метрики, логи й трейси та зібрати власний дашборд за методом RED.

## Де виконано

Лабу виконано у форку стенда викладача `observability-demo`:

| Що | Посилання |
|---|---|
| Мій форк | <вставте посилання на форк observability-demo> |
| Звіт у форку | `REPORT.md` |
| Файл дашборду | `docs/my-demo-red-dashboard.json` |

Усі скріншоти й повний звіт лежать у форку (`docs/screenshots/`, `REPORT.md`). Нижче короткий виклад.

## Рівень 60: стандартний дашборд, трейси, логи

Стенд запущено через `docker compose up -d --build`. Перевірено: RED-дашборд (Rate, Errors, Duration), трейс у Tempo (дерево span-ів), логи в Loki за запитом `{service="demo-app"}`.

## Рівень 75: власний дашборд «My Demo RED»

Часове вікно за замовчуванням 15 хвилин; усі панелі використовують спільний time picker.

| Панель | Запит | Навіщо |
|---|---|---|
| Requests per second | `sum(rate(http_requests_total{job="demo-app"}[1m])) by (route)` | навантаження по маршрутах |
| Error rate, % | `100 * (sum(rate(http_requests_error_total{job="demo-app"}[1m])) or vector(0)) / sum(rate(http_requests_total{job="demo-app"}[1m]))` | частка відповідей 5xx |
| Latency p95 | `histogram_quantile(0.95, sum by (le) (rate(http_request_duration_ms_bucket{job="demo-app"}[5m])))` | «хвіст» повільних запитів |
| Logs: errors | `{service="demo-app"} \|~ \`(?i)error\|level\\?":\s*(50\|60)\`` | перехід від метрики до конкретних помилок |

![Мій дашборд](../screenshots/lab08-my-demo-red.png)

*Дашборд My Demo RED із чотирма панелями (копія скріншота з форку, за бажанням).*

## Висновок

Три сигнали RED разом із логами та трейсами дають швидкий шлях від симптому («зросла частка помилок») до причини (конкретні записи в логах і повільний span у трейсі).
