# Despliegue — Contract Risk Reviewer

Esta app es **frontend (React/Vite)** + **backend (Python/FastAPI)**. El backend
necesita Python + LibreOffice + tu API key de Anthropic, por eso se despliega con
**Docker** (incluido). La forma más simple es **Render** (plan gratis).

> Ya está todo preparado: los scripts de docx vienen incluidos en `backend/scripts/`,
> el `main.py` ya no depende de `/home/claude` ni del comando `extract-text`, y hay
> `Dockerfile` + `render.yaml` listos.

## Paso 0 — Subir el código a GitHub
```bash
cd ~/Documents/GitHub/contract-risk-reviewer
git init && git add . && git commit -m "Contract Risk Reviewer (deploy-ready)"
# crea un repo en GitHub y:
git remote add origin https://github.com/<tu-usuario>/contract-risk-reviewer.git
git push -u origin main
```

## Opción A — Render con Blueprint (recomendada, 1 paso)
1. Entra a **render.com** → **New → Blueprint** → conecta el repo.
2. Render detecta `render.yaml` y crea **dos servicios**: el API (Docker) y la web (estática).
3. En el servicio **API**, agrega la variable **`ANTHROPIC_API_KEY`** = tu key `sk-ant-...`.
4. Espera a que el API quede "Live". Copia su URL (ej. `https://contract-risk-reviewer-api.onrender.com`).
5. En el servicio **web**, define **`VITE_API_URL`** = esa URL del API, y haz "Manual Deploy / Clear cache & deploy".
6. La web queda en una URL pública (ej. `https://contract-risk-reviewer-web.onrender.com`). **Esa es la URL de la card.**

## Opción B — Manual (backend en Render, frontend donde quieras)
**Backend (Render, Docker):**
- New → Web Service → repo → Runtime **Docker**, Root `backend`, Dockerfile `backend/Dockerfile`.
- Env var `ANTHROPIC_API_KEY`. Deploy. Verifica `https://<api>/health` → `{"status":"ok"}`.

**Frontend (Netlify / Vercel / Render static):**
- Build: `cd frontend && npm install && npm run build` → publica `frontend/dist`.
- Env var `VITE_API_URL` = URL del backend (antes de buildear).

## Paso final — Conectar la card de LeaseFlowPro
Cuando tengas la URL pública del **frontend**, ponla en LeaseFlowPro:
- Archivo `src/pages/Welcome.tsx` → constante `CONTRACT_REVIEWER_URL = "https://...";`
- (o pásamela y la configuro yo).

## Notas
- **Plan free de Render**: el backend "duerme" tras inactividad; la primera petición tarda ~30s.
- **CORS**: el backend ya permite todos los orígenes (`allow_origins=["*"]`). Para producción real, restríngelo al dominio del frontend.
- **Auth**: la app no tiene login propio; si la expones públicamente, considera protegerla (proxy con auth, o IP allowlist).
- **Tipos de archivo**: acepta `.docx` (recomendado), `.pdf` y `.txt`. El control de cambios/comentarios solo aplica a `.docx`.
