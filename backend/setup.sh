#!/usr/bin/env bash
# Instala dependencias del backend. Los scripts de docx YA vienen incluidos en
# backend/scripts (ya no se copian de /mnt/skills).
set -e

echo "→ Instalando dependencias de Python..."
pip install -r backend/requirements.txt

echo "→ Listo. Inicia con (desde backend/):"
echo "   ANTHROPIC_API_KEY=sk-... uvicorn main:app --reload --port 8000"
echo "   o con Docker:  docker build -t crr-backend backend && docker run -p 8000:8000 -e ANTHROPIC_API_KEY=sk-... crr-backend"
