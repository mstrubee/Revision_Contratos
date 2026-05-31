import os, json, re, subprocess, shutil, tempfile
from pathlib import Path
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel
import anthropic

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

client = anthropic.Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY"))
# Scripts de docx incluidos en el repo (portable; antes apuntaba a /home/claude)
SCRIPTS = Path(__file__).resolve().parent / "scripts"
UPLOADS = Path(os.environ.get("UPLOADS_DIR", "/tmp/contract-uploads"))
UPLOADS.mkdir(parents=True, exist_ok=True)

# ── helpers ──────────────────────────────────────────────────────────────────

def extract_text(path: Path) -> str:
    """Extrae texto plano de .docx/.pdf/.txt sin depender del comando externo
    'extract-text' (entorno Claude). Cap a ~60k chars."""
    suffix = path.suffix.lower()
    if suffix == ".txt":
        return path.read_text(errors="ignore")[:60000]
    if suffix == ".pdf":
        from pypdf import PdfReader
        reader = PdfReader(str(path))
        return "\n".join((p.extract_text() or "") for p in reader.pages)[:60000]
    # .docx
    from docx import Document
    doc = Document(str(path))
    parts = [p.text for p in doc.paragraphs]
    for table in doc.tables:
        for row in table.rows:
            parts.append(" | ".join(c.text for c in row.cells))
    return "\n".join(parts)[:60000]

def run_unpack(docx_path: Path, out_dir: Path):
    subprocess.run(
        ["python3", str(SCRIPTS / "office/unpack.py"), str(docx_path), str(out_dir)],
        check=True, capture_output=True
    )

def run_pack(unpacked_dir: Path, out_path: Path, original: Path):
    subprocess.run(
        ["python3", str(SCRIPTS / "office/pack.py"), str(unpacked_dir), str(out_path),
         "--original", str(original)],
        check=True, capture_output=True
    )

# ── routes ───────────────────────────────────────────────────────────────────

@app.post("/analyze")
async def analyze(file: UploadFile = File(...)):
    """Upload a contract and get back a list of risks with proposed modifications."""
    suffix = Path(file.filename).suffix.lower()
    if suffix not in (".docx", ".pdf", ".txt"):
        raise HTTPException(400, "Unsupported file type. Use .docx, .pdf or .txt")

    tmp = UPLOADS / file.filename
    tmp.write_bytes(await file.read())

    try:
        text = extract_text(tmp)
    except Exception as e:
        raise HTTPException(500, f"Could not extract text: {e}")

    system = """You are an expert contract lawyer specialized in commercial lease and sublease agreements.
Your task is to analyze a contract and identify clauses that could harm the subtenant / weaker party.

For each risk found, return a JSON object with these exact keys:
- id: unique string like "r1", "r2", ...
- level: "high" or "medium"
- clause: the clause number and name (e.g. "Clause 4 · Term")
- title: one-line summary of the risk (max 12 words)
- simple: 2-3 sentence plain-language explanation of why this is risky
- proposed_change: the exact replacement text or addition to protect the weaker party (formal legal language matching the contract's style and language)
- comment: a short warning note (max 30 words) to flag in the document margin
- anchor_text: a verbatim phrase (15-40 chars) from the contract to anchor the comment or change to

Respond ONLY with a valid JSON array. No markdown fences, no preamble. Example:
[{"id":"r1","level":"high","clause":"...","title":"...","simple":"...","proposed_change":"...","comment":"...","anchor_text":"..."}]

Identify between 5 and 12 risks. Focus on: unilateral termination rights, undefined obligations, lack of remedies for the weaker party, unrealistic deadlines, missing dispute mechanisms, asymmetric indemnity, cost allocation, relocation without compensation, confidentiality overreach."""

    msg = client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=4000,
        messages=[{"role": "user", "content": f"Analyze this contract and return the JSON risk array:\n\n{text}"}],
        system=system,
    )

    raw = msg.content[0].text.strip()
    raw = re.sub(r"^```[a-z]*\n?", "", raw)
    raw = re.sub(r"\n?```$", "", raw)

    try:
        risks = json.loads(raw)
    except json.JSONDecodeError:
        raise HTTPException(500, f"Model returned invalid JSON: {raw[:300]}")

    # Store contract path in a session file for later use
    session_id = tmp.stem
    session_file = UPLOADS / f"{session_id}.session.json"
    session_file.write_text(json.dumps({"docx": str(tmp), "filename": file.filename}))

    return {"session_id": session_id, "filename": file.filename, "risks": risks}


class ApplyRequest(BaseModel):
    session_id: str
    decisions: list[dict]   # [{id, action, note, clause, proposed_change, comment, anchor_text}]


@app.post("/apply")
async def apply_changes(req: ApplyRequest):
    """Apply tracked changes and/or comments to the Word document."""
    session_file = UPLOADS / f"{req.session_id}.session.json"
    if not session_file.exists():
        raise HTTPException(404, "Session not found. Please re-upload the contract.")

    session = json.loads(session_file.read_text())
    original = Path(session["docx"])

    work_dir = UPLOADS / f"{req.session_id}_work"
    if work_dir.exists():
        shutil.rmtree(work_dir)
    unpacked = work_dir / "unpacked"
    unpacked.mkdir(parents=True)

    run_unpack(original, unpacked)

    doc_xml = unpacked / "word" / "document.xml"
    comments_xml = unpacked / "word" / "comments.xml"
    doc_text = doc_xml.read_text(encoding="utf-8")

    # Find next available IDs
    existing_ids = [int(x) for x in re.findall(r'w:id="(\d+)"', doc_text)]
    next_id = max(existing_ids, default=100) + 1

    comments_text = comments_xml.read_text(encoding="utf-8") if comments_xml.exists() else '<w:comments xmlns:wpc="http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas" xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"></w:comments>'
    existing_comment_ids = [int(x) for x in re.findall(r'w:id="(\d+)"', comments_text)]
    next_cid = max(existing_comment_ids, default=50) + 1

    RPR = '<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="18"/><w:szCs w:val="18"/></w:rPr>'

    changes_applied = 0
    comments_applied = 0

    for decision in req.decisions:
        action = decision.get("action")
        if action == "dismiss":
            continue

        anchor = decision.get("anchor_text", "")
        proposed = decision.get("proposed_change", "")
        comment_text = decision.get("comment", "")
        note = decision.get("note", "")
        if note:
            comment_text = f"{comment_text} [{note}]"

        # Apply tracked change (insertion after anchor text)
        if action in ("include", "both") and proposed and anchor and anchor in doc_text:
            ins_id = next_id; next_id += 1
            # Escape XML special chars in proposed text
            safe_proposed = proposed.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")
            insertion = (
                f'<w:ins w:id="{ins_id}" w:author="LegalReview" w:date="2026-05-31T00:00:00Z">'
                f'<w:r>{RPR}<w:t xml:space="preserve"> {safe_proposed}</w:t></w:r>'
                f'</w:ins>'
            )
            # Find the run containing anchor and insert after its closing </w:r>
            pattern = re.compile(
                r'(<w:r>(?:(?!<w:r>).)*?' + re.escape(anchor) + r'(?:(?!</w:r>).)*?</w:r>)',
                re.DOTALL
            )
            new_doc, n = pattern.subn(r'\1' + insertion, doc_text, count=1)
            if n:
                doc_text = new_doc
                changes_applied += 1

        # Apply comment
        if action in ("comment", "both") and comment_text and anchor and anchor in doc_text:
            cid = next_cid; next_cid += 1
            safe_comment = comment_text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            safe_anchor = anchor.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

            # Add comment to comments.xml
            new_comment = (
                f'<w:comment w:id="{cid}" w:author="LegalReview" w:date="2026-05-31T00:00:00Z" w:initials="LR">'
                f'<w:p><w:pPr><w:rPr>{RPR}</w:rPr></w:pPr>'
                f'<w:r>{RPR}<w:t>{safe_comment}</w:t></w:r></w:p></w:comment>'
            )
            comments_text = comments_text.replace("</w:comments>", new_comment + "</w:comments>")

            # Wrap anchor in comment range markers in document.xml
            pattern2 = re.compile(re.escape(anchor), re.DOTALL)
            wrapped = (
                f'<w:commentRangeStart w:id="{cid}"/>'
                f'{anchor}'
                f'<w:commentRangeEnd w:id="{cid}"/>'
                f'<w:r><w:rPr><w:rStyle w:val="Refdecomentario"/></w:rPr>'
                f'<w:commentReference w:id="{cid}"/></w:r>'
            )
            new_doc2, n2 = pattern2.subn(wrapped, doc_text, count=1)
            if n2:
                doc_text = new_doc2
                comments_applied += 1

    doc_xml.write_text(doc_text, encoding="utf-8")
    comments_xml.write_text(comments_text, encoding="utf-8")

    out_name = f"contrato_revisado_{req.session_id}.docx"
    out_path = UPLOADS / out_name
    run_pack(unpacked, out_path, original)

    return {
        "download_url": f"/download/{out_name}",
        "changes_applied": changes_applied,
        "comments_applied": comments_applied,
    }


@app.get("/download/{filename}")
async def download(filename: str):
    path = UPLOADS / filename
    if not path.exists():
        raise HTTPException(404, "File not found")
    return FileResponse(path, media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document", filename=filename)


@app.get("/health")
async def health():
    return {"status": "ok"}
