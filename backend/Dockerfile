# Backend del Contract Risk Reviewer (FastAPI + scripts de docx)
FROM python:3.11-slim

# LibreOffice (soffice) y libs para lxml — usados por los validadores de docx.
RUN apt-get update && apt-get install -y --no-install-recommends \
      libreoffice-writer \
      libxml2 libxslt1.1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

ENV UPLOADS_DIR=/tmp/contract-uploads
EXPOSE 8000

# Render/Railway inyectan $PORT; usar 8000 por defecto en local.
CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]
