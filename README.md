# Contract Risk Reviewer

AI-powered contract review app. Upload a `.docx` contract → Claude identifies risks → you decide which to apply → download the Word file with tracked changes and comments.

## Stack

| Layer | Tech |
|-------|------|
| Frontend | React 18 + Vite + Tailwind CSS |
| Backend | Python 3.11 + FastAPI + Uvicorn |
| AI | Anthropic Claude (claude-sonnet-4-20250514) |
| Doc processing | pandoc + python-docx scripts |

## Quick start

### 1. Clone and enter the project
```bash
cd contract-app
```

### 2. Backend
```bash
cd backend

# Copy docx processing scripts (requires access to /mnt/skills)
bash setup.sh

# Set your Anthropic API key
export ANTHROPIC_API_KEY=sk-ant-...

# Start the API server
uvicorn main:app --reload --port 8000
```

The backend runs at **http://localhost:8000**

### 3. Frontend
```bash
cd frontend
npm install
npm run dev
```

The app runs at **http://localhost:5173**

## Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `ANTHROPIC_API_KEY` | Yes | Your Anthropic API key |
| `VITE_API_URL` | No | Backend URL (default: `http://localhost:8000`) |

## How it works

1. **Upload** — Drop a `.docx` contract on the upload screen
2. **Analyze** — Backend extracts text and sends it to Claude with a structured prompt; Claude returns a JSON array of risks with anchor text, proposed changes, and comments
3. **Review** — Each risk card shows: plain-language explanation, proposed legal modification, optional note field, and action buttons (Track changes / Comment only / Both / Dismiss)
4. **Apply** — Click "Apply to Word"; the backend unpacks the docx XML, inserts tracked changes (`<w:ins>`) and comments (`<w:comment>`) anchored to the exact text, and repacks the file
5. **Download** — Get the revised Word document ready to send for negotiation

## API endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/analyze` | Upload contract, returns risk JSON |
| `POST` | `/apply` | Apply decisions, returns download URL |
| `GET` | `/download/{filename}` | Download revised Word file |
| `GET` | `/health` | Health check |

## Production deployment

- Backend: deploy with `gunicorn -w 4 -k uvicorn.workers.UvicornWorker main:app`
- Frontend: `npm run build` → serve `dist/` with nginx or any static host
- Set `VITE_API_URL` to your production backend URL before building
- Add auth middleware to the FastAPI app for production use
