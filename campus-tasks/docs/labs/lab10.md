# Практична 10 — Kubernetes (Minikube)

## Мета

Розгорнути контейнеризований сервіс у локальному кластері, налаштувати конфігурацію й перевірити health-check-и.

## Де виконано

Лабу виконано у форку `k8s-demo`:

| Що | Посилання |
|---|---|
| Мій форк | https://github.com/IliaRadko17/k8s-demo |
| Звіт з виводами команд | `REPORT.md` у форку |

## Що зроблено (рівні 60 і 75)

1. Локально запущено застосунок і перевірено ендпоінти `/api/status`, `/api/items`, `/api/slow`, `/api/error`, `/healthz`, `/ready`.
2. Зібрано Docker-образ `k8s-demo-app:1.0.0` і перевірено його в контейнері.
3. Запущено Minikube, перевірено контекст `minikube` і ноду в статусі `Ready`.
4. Образ завантажено в кластер (`minikube image load`), застосовано маніфести: Namespace, ConfigMap, Secret, Deployment (2 Pod-и), Service.
5. Доступ перевірено через `kubectl port-forward` до Service.
6. Змінено `APP_MODE` у ConfigMap (`dev` → `prod`), показано, що працюючий Pod не змінився, а після `rollout restart` отримав нове значення.
7. Розглянуто liveness- і readiness-проби за `kubectl describe pod`, прочитано логи.

## Ключові висновки

- **ConfigMap vs Secret.** ConfigMap — для неконфіденційних налаштувань, Secret — для чутливих даних (base64 — це не шифрування).
- **Чому Pod не побачив нового `APP_MODE`.** Змінні середовища фіксуються при старті контейнера, тому після зміни ConfigMap потрібен `kubectl rollout restart`.
- **Liveness vs readiness.** При провалі liveness контейнер перезапускається; при провалі readiness Pod лише виключається з балансування, але не перезапускається.
- **Шлях запиту при port-forward.** localhost:8080 → port-forward → Service → Pod.

Виводи команд і відповіді на контрольні запитання — у `REPORT.md` форку.

## Бонус

Маніфести власного сервісу CampusTasks (необов'язково): [`k8s/`](../../k8s/): Namespace, ConfigMap, Secret (`JWT_SECRET`, `TEACHER_INVITE_CODE`), Deployment із probe на `/health`, Service, Ingress.

## Висновок

Демо-сервіс розгорнуто в Minikube декларативно (YAML), конфігурація винесена з образу в ConfigMap/Secret, а проби дозволяють Kubernetes самостійно відрізняти «живий» Pod від «готового приймати трафік».
