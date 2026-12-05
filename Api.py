import io
import os
import urllib.error
import urllib.request
import zipfile
from typing import Literal, Optional

from fastapi import Body, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from auditor import (
    analyze_negotiation_timeline,
    ask_contract_question,
    audit_code_project,
    audit_contract,
    compare_contracts,
    extract_document_data,
)
from schemas import CodeAuditReport, ContractAuditReport, OutputLanguage
from utils import (
    generate_code_handover_docx,
    generate_counter_proposal_docx,
    generate_excel_report,
    generate_word_report,
)

app = FastAPI(
    title="ShipSafe AI — Contract & Code Security Intelligence API",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

IGNORED_DIRS = ("node_modules/", ".git/", "__pycache__/", "dist/", "build/", ".next/", "venv/", ".venv/")
ALLOWED_CODE_EXTS = (
    ".py", ".js", ".ts", ".jsx", ".tsx", ".sql", ".json", ".yaml", ".yml",
    ".toml", ".env", ".html", ".css", ".md", ".sh", ".dockerfile",
)


def _resolve_api_key(provided_key: Optional[str]) -> str:
    key = (provided_key or "").strip() or os.getenv("GEMINI_API_KEY", "").strip()
    if not key:
        raise HTTPException(
            status_code=400,
            detail="Missing Gemini API key. Provide api_key in request or set GEMINI_API_KEY on the server.",
        )
    return key


def _extract_zip_code_files(zip_bytes: bytes, max_files: int = 200) -> dict[str, str]:
    extracted: dict[str, str] = {}
    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
        for info in zf.infolist():
            if info.is_dir() or info.file_size > 250_000:
                continue
            norm = info.filename.replace("\\", "/")
            if any(ignored in norm for ignored in IGNORED_DIRS):
                continue
            lower_name = norm.lower()
            basename = lower_name.rsplit("/", 1)[-1]
            if not (
                basename.startswith(".env")
                or basename == "dockerfile"
                or lower_name.endswith(ALLOWED_CODE_EXTS)
            ):
                continue
            raw = zf.read(info.filename)
            extracted[norm] = raw.decode("utf-8", errors="ignore")
            if len(extracted) >= max_files:
                break
    return extracted


def _download_github_zip(github_url: str, github_token: Optional[str] = None) -> tuple[str, bytes]:
    cleaned = github_url.strip().rstrip("/")
    if cleaned.endswith(".git"):
        cleaned = cleaned[:-4]
    if "github.com/" not in cleaned:
        raise HTTPException(status_code=400, detail="Invalid GitHub repository URL.")

    parts = cleaned.split("github.com/", 1)[1].split("/")
    if len(parts) < 2:
        raise HTTPException(status_code=400, detail="GitHub URL must include owner and repository name.")
    owner, repo = parts[0], parts[1]

    headers = {"User-Agent": "ShipSafe-AI-Auditor/2.0"}
    if github_token and github_token.strip():
        headers["Authorization"] = f"Bearer {github_token.strip()}"

    for branch in ("main", "master"):
        zip_url = f"https://api.github.com/repos/{owner}/{repo}/zipball/{branch}"
        req = urllib.request.Request(zip_url, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                return f"{owner}/{repo}", resp.read()
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                continue
            raise HTTPException(status_code=400, detail=f"GitHub download failed (HTTP {exc.code}).") from exc
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"GitHub fetch error: {str(exc)}") from exc

    raise HTTPException(status_code=404, detail="Could not find 'main' or 'master' branch for repository.")


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "shipsafe-ai-api"}


@app.post("/audit")
async def audit_endpoint(
    file: UploadFile = File(...),
    jurisdiction: str = Form("General International Commercial Law"),
    output_language: OutputLanguage = Form("English"),
    deal_breakers: str = Form(""),
    company_playbook: str = Form(""),
    custom_rules: str = Form(""),
    enable_pii_masking: bool = Form(True),
    custom_pii_terms_raw: str = Form(""),
    api_key: Optional[str] = Form(None),
) -> dict:
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Please upload a valid PDF file.")

    resolved_key = _resolve_api_key(api_key)
    pdf_bytes = await file.read()
    if not pdf_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        doc_meta = extract_document_data(pdf_bytes)
        custom_pii_terms = [t.strip() for t in custom_pii_terms_raw.split(",") if t.strip()]

        report = audit_contract(
            pdf_bytes=pdf_bytes,
            api_key=resolved_key,
            custom_rules=custom_rules,
            jurisdiction=jurisdiction,
            company_playbook=company_playbook,
            deal_breakers=deal_breakers,
            enable_pii_masking=enable_pii_masking,
            output_language=output_language,
            custom_pii_terms=custom_pii_terms,
            pre_extracted_text=doc_meta["extracted_text"],
        )

        payload = report.model_dump()
        payload["filename"] = file.filename
        payload["page_count"] = doc_meta["page_count"]
        payload["is_scanned"] = doc_meta["is_scanned"]
        return payload
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Audit failed: {str(exc)}") from exc


@app.post("/audit-code")
async def audit_code_endpoint(
    file: Optional[UploadFile] = File(None),
    github_url: str = Form(""),
    github_token: Optional[str] = Form(None),
    output_language: OutputLanguage = Form("English"),
    api_key: Optional[str] = Form(None),
) -> dict:
    resolved_key = _resolve_api_key(api_key)

    if file is not None and file.filename:
        if not file.filename.lower().endswith(".zip"):
            raise HTTPException(status_code=400, detail="Please upload a valid .zip project archive.")
        zip_bytes = await file.read()
        project_name = file.filename.rsplit(".", 1)[0]
    elif github_url.strip():
        project_name, zip_bytes = _download_github_zip(github_url, github_token)
    else:
        raise HTTPException(status_code=400, detail="Upload a .zip file or provide a GitHub repository URL.")

    if not zip_bytes:
        raise HTTPException(status_code=400, detail="Project archive is empty.")

    try:
        code_files = _extract_zip_code_files(zip_bytes)
        if not code_files:
            raise HTTPException(status_code=400, detail="No readable source or config files found in archive.")

        report = audit_code_project(
            project_name=project_name,
            files=code_files,
            api_key=resolved_key,
            output_language=output_language,
        )
        return report.model_dump()
    except HTTPException:
        raise
    except zipfile.BadZipFile as exc:
        raise HTTPException(status_code=400, detail="Invalid or corrupted .zip archive.") from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Code audit failed: {str(exc)}") from exc


@app.post("/export/{fmt}")
def export_report_endpoint(
    fmt: Literal["word", "redline", "excel"],
    report: ContractAuditReport = Body(...),
    filename: str = "contract",
) -> StreamingResponse:
    safe_name = "".join(c for c in filename.rsplit(".", 1)[0] if c.isalnum() or c in ("-", "_")) or "contract"

    if fmt == "word":
        buf = generate_word_report(report, filename=safe_name)
        return StreamingResponse(
            buf,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{safe_name}_Audit_Report.docx"'},
        )
    if fmt == "redline":
        buf = generate_counter_proposal_docx(report, filename=safe_name)
        return StreamingResponse(
            buf,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{safe_name}_Redline_Counter_Proposal.docx"'},
        )
    buf = generate_excel_report(report)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{safe_name}_Risk_Matrix.xlsx"'},
    )


@app.post("/export-code/word")
def export_code_handover_endpoint(
    report: CodeAuditReport = Body(...),
    agency_name: str = "ShipSafe AI",
) -> StreamingResponse:
    safe_name = "".join(c for c in report.project_name if c.isalnum() or c in ("-", "_")) or "project"
    buf = generate_code_handover_docx(report, agency_name=agency_name.strip() or "ShipSafe AI")
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="{safe_name}_Client_Handover_Certificate.docx"'},
    )


@app.post("/ask")
async def ask_endpoint(
    file: UploadFile = File(...),
    question: str = Form(...),
    jurisdiction: str = Form("General International Commercial Law"),
    output_language: OutputLanguage = Form("English"),
    api_key: Optional[str] = Form(None),
) -> dict:
    if not question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    resolved_key = _resolve_api_key(api_key)
    pdf_bytes = await file.read()
    if not pdf_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        doc_meta = extract_document_data(pdf_bytes)
        answer = ask_contract_question(
            pdf_bytes=pdf_bytes,
            api_key=resolved_key,
            question=question.strip(),
            jurisdiction=jurisdiction,
            output_language=output_language,
            pre_extracted_text=doc_meta["extracted_text"],
        )
        return {"filename": file.filename, "question": question.strip(), "answer": answer}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Question answering failed: {str(exc)}") from exc


@app.post("/compare")
async def compare_endpoint(
    original_file: UploadFile = File(...),
    revised_file: UploadFile = File(...),
    jurisdiction: str = Form("General International Commercial Law"),
    output_language: OutputLanguage = Form("English"),
    use_quick_diff: bool = Form(True),
    api_key: Optional[str] = Form(None),
) -> dict:
    resolved_key = _resolve_api_key(api_key)
    orig_bytes = await original_file.read()
    rev_bytes = await revised_file.read()
    if not orig_bytes or not rev_bytes:
        raise HTTPException(status_code=400, detail="Both original and revised PDFs are required.")

    try:
        orig_meta = extract_document_data(orig_bytes)
        rev_meta = extract_document_data(rev_bytes)
        comp_report = compare_contracts(
            original_bytes=orig_bytes,
            revised_bytes=rev_bytes,
            api_key=resolved_key,
            jurisdiction=jurisdiction,
            output_language=output_language,
            pre_orig_text=orig_meta["extracted_text"],
            pre_rev_text=rev_meta["extracted_text"],
            use_quick_diff=use_quick_diff,
        )
        return comp_report.model_dump()
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Comparison failed: {str(exc)}") from exc


@app.post("/timeline")
async def timeline_endpoint(
    files: list[UploadFile] = File(...),
    jurisdiction: str = Form("General International Commercial Law"),
    output_language: OutputLanguage = Form("English"),
    api_key: Optional[str] = Form(None),
) -> dict:
    if len(files) < 2:
        raise HTTPException(status_code=400, detail="Upload at least two contract versions.")

    resolved_key = _resolve_api_key(api_key)
    versions_payload: list[tuple[str, bytes]] = []
    for f in files:
        content = await f.read()
        if content:
            versions_payload.append((f.filename or "version.pdf", content))

    if len(versions_payload) < 2:
        raise HTTPException(status_code=400, detail="At least two non-empty PDFs are required.")

    try:
        tl_report = analyze_negotiation_timeline(
            versions=versions_payload,
            api_key=resolved_key,
            jurisdiction=jurisdiction,
            output_language=output_language,
        )
        return tl_report.model_dump()
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Timeline analysis failed: {str(exc)}") from exc
