import re
from typing import Any


def mask_sensitive_data(text: str, custom_terms: list[str] | None = None) -> tuple[str, dict]:
    """
    Temporarily masks sensitive identifiers locally before sending text to the LLM.
    Returns: (masked_text, mapping_dict)
    """
    mapping: dict[str, str] = {}
    counter = 1

    # 1. Emails
    email_pattern = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
    for match in email_pattern.findall(text):
        if match not in mapping.values():
            placeholder = f"[EMAIL_{counter}]"
            mapping[placeholder] = match
            counter += 1

    # 2. IBAN / Account / Long numeric reference IDs (12+ digits/alphanumerics)
    account_pattern = re.compile(r"\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b|\b\d{12,24}\b")
    for match in account_pattern.findall(text):
        if match not in mapping.values():
            placeholder = f"[REF_ID_{counter}]"
            mapping[placeholder] = match
            counter += 1

    # 3. Phone numbers (international or local sequences with optional + / dashes / spaces)
    phone_pattern = re.compile(r"(?<!\w)(?:\+\d[\d\s\-().]{7,}\d|\(\d{2,4}\)[\s\-]?\d[\d\s\-().]{6,}\d)(?!\w)")
    for match in phone_pattern.findall(text):
        cleaned = match.strip()
        digits_only = re.sub(r"\D", "", cleaned)
        if 8 <= len(digits_only) <= 15 and cleaned not in mapping.values():
            placeholder = f"[PHONE_{counter}]"
            mapping[placeholder] = cleaned
            counter += 1

    # 4. User-specified sensitive terms/names (optional)
    if custom_terms:
        for term in sorted({t.strip() for t in custom_terms if t and t.strip()}, key=len, reverse=True):
            if term not in mapping.values():
                placeholder = f"[REDACTED_{counter}]"
                mapping[placeholder] = term
                counter += 1

    # Sort longest originals first so substrings don't partially collide
    sorted_pairs = sorted(mapping.items(), key=lambda item: len(item[1]), reverse=True)
    masked_text = text
    for placeholder, original in sorted_pairs:
        masked_text = masked_text.replace(original, placeholder)

    return masked_text, mapping


def unmask_report_text(text: str | None, mapping: dict[str, str]) -> str:
    """Restores original sensitive values in AI output text."""
    if not text:
        return ""
    unmasked = text
    for placeholder, original in sorted(mapping.items(), key=lambda item: len(item[0]), reverse=True):
        unmasked = unmasked.replace(placeholder, original)
    return unmasked


# ==================== CODE & SECRET SCANNER (ShipSafe AI) ====================

SECRET_PATTERNS: list[tuple[str, str, re.Pattern[str], str]] = [
    (
        "OpenAI API Key",
        "Critical",
        re.compile(r"\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{20,}\b"),
        "Move the OpenAI key to environment variables (.env) and rotate the exposed key immediately.",
    ),
    (
        "Google / Gemini API Key",
        "Critical",
        re.compile(r"\bAIza[0-9A-Za-z\-_]{30,45}\b"),
        "Remove the hardcoded Google/Gemini API key, load via os.getenv(), and restrict/rotate it in Google Cloud.",
    ),
    (
        "GitHub Personal Access Token",
        "Critical",
        re.compile(r"\b(?:ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22,})\b"),
        "Revoke the GitHub token immediately and use repository secrets or environment variables.",
    ),
    (
        "Stripe Live Secret Key",
        "Critical",
        re.compile(r"\b(?:sk_live_|rk_live_)[0-9a-zA-Z]{24,}\b"),
        "Remove live Stripe keys from source code and rotate them in the Stripe Dashboard.",
    ),
    (
        "AWS Access Key ID",
        "Critical",
        re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
        "Rotate the AWS IAM key immediately and use IAM roles or environment variables.",
    ),
    (
        "JWT / Supabase Service Key",
        "High",
        re.compile(r"\beyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\b"),
        "Verify this is not a Supabase service_role or private JWT token committed to client/repo code.",
    ),
    (
        "Hardcoded Secret / Password Assignment",
        "High",
        re.compile(
            r"""(?i)\b(?:api_key|secret_key|client_secret|db_password|database_url|private_key|auth_token)\s*[:=]\s*['"][^'"]{8,}['"]"""
        ),
        "Replace hardcoded credentials with environment variable lookups (e.g., process.env or os.getenv).",
    ),
]

SECURITY_CODE_PATTERNS: list[tuple[str, str, re.Pattern[str], str]] = [
    (
        "Supabase RLS Disabled",
        "Critical",
        re.compile(r"(?i)DISABLE\s+ROW\s+LEVEL\s+SECURITY"),
        "Enable Row Level Security (RLS) on Supabase tables and add explicit user-scoped policies.",
    ),
    (
        "Wildcard CORS Configuration",
        "Medium",
        re.compile(r"""allow_origins\s*=\s*\[\s*['"]\*['"]\s*\]"""),
        "Restrict CORS allow_origins to your production frontend domain(s) before client handover.",
    ),
    (
        "SSL Verification Disabled",
        "High",
        re.compile(r"\bverify\s*=\s*False\b"),
        "Remove verify=False in HTTP requests to prevent Man-in-the-Middle (MitM) attacks.",
    ),
    (
        "Unsafe Dynamic Execution (eval/exec)",
        "High",
        re.compile(r"\b(?:eval|exec)\s*\("),
        "Avoid eval()/exec() on untrusted input; use safe parsers or ast.literal_eval().",
    ),
]

SENSITIVE_FILENAMES = (
    ".env",
    ".env.local",
    ".env.production",
    ".env.development",
    "id_rsa",
    "id_ed25519",
)
SENSITIVE_EXTENSIONS = (".pem", ".key", ".p12", ".pfx", ".sqlite", ".db")


def _mask_secret_value(raw_value: str) -> str:
    cleaned = raw_value.strip()
    if len(cleaned) <= 10:
        return "****"
    return f"{cleaned[:6]}...****...{cleaned[-4:]}"


def scan_code_security(files: dict[str, str]) -> dict[str, Any]:
    """
    Performs fast local deterministic Regex scanning on uploaded code/config files.
    Returns exposed .env files, masked findings, and sanitized file contents for safe AI review.
    """
    exposed_env_files: list[str] = []
    local_findings: list[dict[str, Any]] = []
    masked_files: dict[str, str] = {}

    for path, content in files.items():
        norm_path = path.replace("\\", "/")
        basename = norm_path.rsplit("/", 1)[-1].lower()

        if basename in SENSITIVE_FILENAMES or basename.endswith(SENSITIVE_EXTENSIONS):
            if not basename.endswith((".example", ".sample", ".template")):
                exposed_env_files.append(norm_path)

        sanitized_lines: list[str] = []
        for line_idx, line in enumerate(content.splitlines(), start=1):
            masked_line = line

            for secret_type, severity, pattern, rec in SECRET_PATTERNS:
                for match in pattern.finditer(line):
                    matched_str = match.group(0)
                    preview = _mask_secret_value(matched_str)
                    local_findings.append(
                        {
                            "file_path": norm_path,
                            "line_number": line_idx,
                            "secret_type": secret_type,
                            "severity": severity,
                            "masked_preview": preview,
                            "recommendation": rec,
                        }
                    )
                    masked_line = masked_line.replace(matched_str, f"[REDACTED_{secret_type.upper().replace(' ', '_')}]")

            for pattern_name, severity, pattern, rec in SECURITY_CODE_PATTERNS:
                if pattern.search(line):
                    local_findings.append(
                        {
                            "file_path": norm_path,
                            "line_number": line_idx,
                            "secret_type": pattern_name,
                            "severity": severity,
                            "masked_preview": line.strip()[:120],
                            "recommendation": rec,
                        }
                    )

            sanitized_lines.append(masked_line)

        masked_files[norm_path] = "\n".join(sanitized_lines)

    return {
        "exposed_env_files": sorted(set(exposed_env_files)),
        "local_findings": local_findings,
        "masked_files": masked_files,
    }
