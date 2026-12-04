# AWS Deployment & Cloud Architecture Guide

TravelSathi is engineered to run with zero AWS dependencies in local development while supporting a production-ready AWS cloud topology.

## 1. Target AWS Topology

| Service | Role in TravelSathi | Configuration |
|---|---|---|
| **Amazon EC2** | Hosts Dockerized FastAPI backend behind Nginx/HTTPS | `backend/Dockerfile`, `uvicorn app.main:app --workers 4` |
| **Amazon RDS (PostgreSQL + PostGIS)** | Managed relational + spatial database | Enable `postgis` extension (`CREATE EXTENSION IF NOT EXISTS postgis;`) |
| **Amazon S3** | Object storage for profile photos, business galleries, hidden gem images | Presigned PUT/GET URLs via `backend/app/services/external/storage_service.py` |
| **Amazon CloudFront** | Global CDN serving Vite production `dist/` from S3 static bucket | SPA fallback rule (`404 -> /index.html`) |
| **AWS IAM** | Least-privilege EC2 instance role for S3 bucket & CloudWatch Logs | See `docs/aws-iam-policy.json` |
| **Amazon CloudWatch** | Centralized JSON structured logs & latency alarms | Log group configured via `AWS_CLOUDWATCH_LOG_GROUP` |

## 2. Production Build & Deployment Steps

1. **Provision RDS PostgreSQL**: Create RDS instance, enable `postgis`, set `DATABASE_URL` in Secrets Manager / `.env`.
2. **Run Migrations & ML Training**:
   ```bash
   python -m app.ml.train_models
   alembic upgrade head
   ```
3. **Deploy Backend on EC2**:
   ```bash
   docker build -t travelsathi-backend ./backend
   docker run -d -p 8000:8000 --env-file .env travelsathi-backend
   ```
4. **Build & Publish Frontend to S3 + CloudFront**:
   ```bash
   cd frontend
   VITE_API_BASE_URL=https://api.travelsathi.example.com/api/v1 npm run build
   aws s3 sync dist/ s3://travelsathi-frontend-prod --delete
   aws cloudfront create-invalidation --distribution-id <DIST_ID> --paths "/*"
   ```
