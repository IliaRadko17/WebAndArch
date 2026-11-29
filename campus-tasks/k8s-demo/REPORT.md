# Практична 10 — Kubernetes (Minikube): REPORT

Рівень: **75 балів** (60 + ConfigMap/Secret, `kubectl describe`/`logs`).

> Блоки `<вставте вивід>` заповніть **власними** виводами з терміналу. Усі команди нижче виконуються в корені форку.
> Відмінності від оригінального репозиторію: у `k8s/deployment.yaml` образ змінено на локальний `k8s-demo-app:1.0.0`
> (збирається/завантажується в Minikube), а в `k8s/configmap.yaml` початкове `APP_MODE: "dev"`.

---

## Рівень 60

### 1. Локальний запуск і ендпоінти

```bash
npm install
npm run dev
```

| Ендпоінт | Що повертає (приклад відповіді) |
|---|---|
| `GET /api/status` | JSON зі статусом, режимом (`APP_MODE`), версією і часом: `{"status":"ok","appMode":"dev","version":"1.0.0","timestamp":"…"}` |
| `GET /api/items?filter=a` | Масив елементів, відфільтрований за підрядком у назві: `[{"id":1,"name":"Item A"}]` |
| `GET /api/slow` | Відповідь із штучною затримкою (`SLOW_MS` або `?ms=`): `{"status":"ok","delayMs":…}` |
| `GET /api/error` | Залежно від `ERROR_MODE`: за замовчуванням `{"status":"ok","message":"No error"}`; при `always` — HTTP 500 `{"status":"error","message":"Simulated error"}` |
| `GET /healthz` | Liveness: завжди `ok` (text/plain), HTTP 200 |
| `GET /ready` | Readiness: HTTP 503 `{"status":"not-ready"}` до спливу `READINESS_DELAY_MS`, далі HTTP 200 `{"status":"ready"}` |

### 2. Контейнеризація

```bash
# збірка образу
docker build -t k8s-demo-app:1.0.0 .
# запуск контейнера
docker run --rm -p 8080:8080 -e SECRET_TOKEN=local k8s-demo-app:1.0.0
# перевірка
curl http://localhost:8080/api/status
curl http://localhost:8080/healthz
```

Приклад відповіді `/api/status`:

```
PS C:\Users\maksi> curl.exe http://localhost:8080/api/status
{"status":"ok","appMode":"dev","version":"1.0.0","timestamp":"2026-11-29T09:52:36.696Z"}
PS C:\Users\maksi> curl.exe "http://localhost:8080/api/items?filter=a"
[{"id":1,"name":"Item A"}]
PS C:\Users\maksi> curl.exe http://localhost:8080/healthz
ok
PS C:\Users\maksi> curl.exe http://localhost:8080/ready
{"status":"ready"}
```

### 3. Minikube і контекст kubectl

```bash
minikube start --memory=4096 --cpus=2 --driver=docker
minikube profile list
kubectl config get-contexts
kubectl config use-context minikube
kubectl config current-context
kubectl get nodes
kubectl get pods -A
```

Використовується контекст `minikube`; нода Minikube у статусі `Ready`.

```
NAMESPACE     NAME                               READY   STATUS              RESTARTS   AGE
kube-system   coredns-559f6c778d-j2bt6           0/1     ContainerCreating   0          18s
kube-system   etcd-minikube                      1/1     Running             0          26s
kube-system   kindnet-m8llj                      1/1     Running             0          18s
kube-system   kube-apiserver-minikube            1/1     Running             0          25s
kube-system   kube-controller-manager-minikube   1/1     Running             0          24s
kube-system   kube-proxy-plmk9                   1/1     Running             0          18s
kube-system   kube-scheduler-minikube            1/1     Running             0          24s
kube-system   storage-provisioner                0/1     ContainerCreating   0          22s
```

### 4. Namespace, ConfigMap, Secret, Deployment, Service

Образ має бути доступний усередині Minikube (Deployment використовує `imagePullPolicy: IfNotPresent`):

```bash
minikube image load k8s-demo-app:1.0.0
# або: minikube image build -t k8s-demo-app:1.0.0 .
```

```bash
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/configmap.yaml
kubectl apply -f k8s/secret.yaml
kubectl apply -f k8s/deployment.yaml
kubectl apply -f k8s/service.yaml

kubectl get ns k8s-demo
kubectl get configmap -n k8s-demo
kubectl get secret -n k8s-demo
kubectl get deployment,rs,pods,svc -n k8s-demo
```

Pod-и мають статус `Running` і `READY 1/1` (readiness-проба стає успішною після `READINESS_DELAY_MS`).

```
PS D:\k8s-demo> kubectl get deployment,rs,pods,svc -n k8s-demo
NAME                           READY   UP-TO-DATE   AVAILABLE   AGE
deployment.apps/k8s-demo-api   2/2     2            2           14s

NAME                                     DESIRED   CURRENT   READY   AGE
replicaset.apps/k8s-demo-api-65596c66d   2         2         2       14s

NAME                               READY   STATUS    RESTARTS   AGE
pod/k8s-demo-api-65596c66d-5k5rr   1/1     Running   0          14s
pod/k8s-demo-api-65596c66d-8c5bs   1/1     Running   0          14s

NAME                   TYPE        CLUSTER-IP    EXTERNAL-IP   PORT(S)   AGE
service/k8s-demo-api   ClusterIP   10.96.41.58   <none>        80/TCP    11s
PS D:\k8s-demo> kubectl get pods -n k8s-demo -w
NAME                           READY   STATUS    RESTARTS   AGE
k8s-demo-api-65596c66d-5k5rr   1/1     Running   0          42s
k8s-demo-api-65596c66d-8c5bs   1/1     Running   0          42s
```

### 5. Доступ через Service та `kubectl port-forward`

```bash
kubectl port-forward svc/k8s-demo-api -n k8s-demo 8080:80
# в іншому терміналі:
curl http://localhost:8080/api/status
curl http://localhost:8080/api/items
```

```
PS C:\Users\maksi> curl.exe http://localhost:8080/api/status
{"status":"ok","appMode":"dev","version":"1.0.0","timestamp":"2026-11-29T10:02:51.829Z"}
PS C:\Users\maksi> curl.exe http://localhost:8080/api/items
[{"id":1,"name":"Item A"},{"id":2,"name":"Item B"},{"id":3,"name":"Item C"}]
```

Запит проходить: локальний порт 8080 → `kubectl port-forward` → **Service** `k8s-demo-api` (порт 80 → targetPort 8080) → один з **Pod-ів** Deployment.

---

## Рівень 75

### 1. ConfigMap: `APP_MODE`

```bash
kubectl get configmap k8s-demo-config -n k8s-demo -o yaml
kubectl rollout restart deployment k8s-demo-api -n k8s-demo
kubectl get pods -n k8s-demo
kubectl exec -n k8s-demo <ім_я_pod> -- env | grep APP_MODE
kubectl port-forward svc/k8s-demo-api -n k8s-demo 8080:80
curl http://localhost:8080/api/status
```

У ConfigMap є ключ `APP_MODE: "dev"`, тому `env` у pod-і показує `APP_MODE=dev`, а `/api/status` повертає `"appMode":"dev"`.

```
{"status":"ok","appMode":"dev","version":"1.0.0","timestamp":"2026-11-29T10:04:32.231Z"}
```

### 2. Зміна ConfigMap без рестарту pod-ів

У `k8s/configmap.yaml` змінено `APP_MODE: "dev"` → `APP_MODE: "prod"`.

```bash
kubectl apply -f k8s/configmap.yaml
kubectl get configmap k8s-demo-config -n k8s-demo -o yaml
kubectl exec -n k8s-demo <той_самий_pod> -- env | grep APP_MODE
curl http://localhost:8080/api/status
```

```
PS D:\k8s-demo> kubectl get configmap k8s-demo-config -n k8s-demo -o yaml
apiVersion: v1
data:
  APP_MODE: prod
  ERROR_MODE: "off"
  READINESS_DELAY_MS: "5000"
  SLOW_MS: "1500"

{"status":"ok","appMode":"dev","version":"1.0.0","timestamp":"2026-11-29T10:05:47.629Z"}
```

**Чому значення в pod-і не змінилося.** ConfigMap оновився в API Kubernetes, але змінні середовища процесу
фіксуються **один раз — під час створення (старту) контейнера**: kubelet читає ConfigMap/Secret, формує список env і
передає його контейнеру. Працюючий процес свого оточення вже не бачить, тому подальші зміни ConfigMap у вже запущений
контейнер через `envFrom` не потрапляють.

### 3. Перезапуск Deployment і підтвердження

```bash
kubectl rollout restart deployment k8s-demo-api -n k8s-demo
kubectl get pods -n k8s-demo
kubectl exec -n k8s-demo <новий_pod> -- env | grep APP_MODE
kubectl port-forward svc/k8s-demo-api -n k8s-demo 8080:80
curl http://localhost:8080/api/status
```

```
{"status":"ok","appMode":"prod","version":"1.0.0","timestamp":"2026-11-29T10:07:26.481Z"}
```

**Роль `rollout restart`.** Команда створює новий ReplicaSet з новими pod-ами (rolling update: старі зупиняються лише коли нові
стали Ready). Нові контейнери стартують із актуальними значеннями ConfigMap, тож env-змінні оновлюються.

**Рекомендований підхід.** Якщо конфіг подається через env-змінні з ConfigMap — після зміни ConfigMap виконувати
`kubectl apply -f …` і `kubectl rollout restart deployment …` (або змінювати анотацію/хеш у pod template, щоб запустити rollout автоматично,
наприклад через Helm/Kustomize). Якщо потрібне «гаряче» оновлення без рестарту — монтувати ConfigMap як **volume** (файли оновлюються
з затримкою) і щоб застосунок перечитував файл.

### 4. Health-check-и (liveness і readiness)

```bash
kubectl describe pod <будь_який_pod> -n k8s-demo
```

| Проба | Шлях | initialDelaySeconds | periodSeconds | failureThreshold |
|---|---|---|---|---|
| Liveness | `/healthz` | 5 | 10 | 3 (за замовчуванням) |
| Readiness | `/ready` | 3 | 5 | 3 (за замовчуванням) |

(У `deployment.yaml` `failureThreshold` не задано, тому діє значення за замовчуванням 3 — у `describe` воно видно як `#failure=3`.)

```

    Liveness:   http-get http://:8080/healthz delay=5s timeout=1s period=10s #success=1 #failure=3
    Readiness:  http-get http://:8080/ready delay=3s timeout=1s period=5s #success=1 #failure=3
  Warning  Unhealthy  50s   kubelet            spec.containers{k8s-demo-api}: Readiness probe failed: HTTP probe failed
 with statuscode: 503

```

**Різниця.** *Liveness* відповідає на питання «процес живий?» — якщо проба провалюється `failureThreshold` разів, kubelet
**перезапускає контейнер**. *Readiness* відповідає «готовий приймати трафік?» — якщо провалюється, pod **не
перезапускається**, а лише виключається з endpoints Service, поки знову не стане готовим (у нашому застосунку `/ready`
повертає 503 перші `READINESS_DELAY_MS` мс після старту).

### Логи

```bash
kubectl logs deployment/k8s-demo-api -n k8s-demo
kubectl logs pod/<ім_я_pod> -n k8s-demo
```

```
PS D:\k8s-demo> kubectl logs deployment/k8s-demo-api -n k8s-demo --tail=20
Found 2 pods, using pod/k8s-demo-api-7695c6c76d-6zvcl
App started on port 8080 in mode prod
[2026-11-29T10:06:59.171Z] GET /ready 200 7ms
[2026-11-29T10:07:03.583Z] GET /healthz 200 5ms
[2026-11-29T10:07:04.163Z] GET /ready 200 2ms
[2026-11-29T10:07:09.167Z] GET /ready 200 3ms
[2026-11-29T10:07:13.577Z] GET /healthz 200 1ms
[2026-11-29T10:07:14.160Z] GET /ready 200 0ms
[2026-11-29T10:07:19.161Z] GET /ready 200 1ms
[2026-11-29T10:07:23.575Z] GET /healthz 200 0ms
```

---

## Відповіді на контрольні запитання

**a) ConfigMap vs Secret.** Обидва передають конфігурацію в pod. ConfigMap — для неконфіденційних налаштувань
(`APP_MODE`, `SLOW_MS`), зберігається відкрито. Secret — для чутливих даних (токени, паролі); значення кодуються base64
(це **не** шифрування), доступ до них можна обмежити через RBAC, а за потреби вмикати шифрування at rest.

**b) Liveness vs Readiness.** Liveness — «живий чи завис»: при провалі контейнер перезапускається. Readiness — «готовий
приймати трафік»: при провалі pod прибирається з балансування, але не перезапускається.

**c) Через які ресурси проходить запит.**
- i. Через `kubectl port-forward`: localhost:8080 → port-forward → Service `k8s-demo-api` → Pod.
- ii. Через `http://k8s-demo.local` *(рівень 90)*: DNS/hosts → Ingress controller → Ingress `k8s-demo-ingress` (host `k8s-demo.local`) → Service → Pod.

**d) Оновлення конфігурації з ConfigMap через env.** Змінити ConfigMap → `kubectl apply` → `kubectl rollout restart deployment`,
бо env фіксуються при старті контейнера; альтернатива — монтувати ConfigMap як volume.
