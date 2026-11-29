# Kubernetes-маніфести CampusTasks (бонус)

Необов'язково для 75 балів. Це розгортання власного сервісу в Minikube за підходом Практичної 10 (рівень 100).

```bash
docker build -t campus-tasks-api:1.0.0 .
minikube image load campus-tasks-api:1.0.0
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/configmap.yaml
kubectl apply -f k8s/secret.yaml
kubectl apply -f k8s/deployment.yaml
kubectl apply -f k8s/service.yaml
kubectl get deployment,svc,pods -n campus-tasks
kubectl port-forward svc/campus-tasks-api -n campus-tasks 8082:80
curl http://localhost:8082/health
```

`ingress.yaml` потребує `minikube addons enable ingress`, запису `127.0.0.1 campus-tasks.local` у файлі hosts і `minikube tunnel`.
`secret.yaml` містить навчальні заглушки `JWT_SECRET` і `TEACHER_INVITE_CODE`: для реального розгортання замініть їх (команда в коментарі файлу). У режимі `NODE_ENV=production` без `JWT_SECRET` сервіс не стартує, а без `TEACHER_INVITE_CODE` реєстрація викладачів вимкнена.
Репліка одна, бо БД — файл SQLite усередині Pod-а (див. `docs/k8s/README.md`).
