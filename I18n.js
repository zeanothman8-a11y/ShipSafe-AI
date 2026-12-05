// الكلمات والمصطلحات التي لا تُترجم في الوضع العربي
const ARABIC_UNTRANSLATED_TERMS = [
  "SHIPSAFE AI",
  "PII",
  "OCR",
  "Redline",
  "Deal-Breaker",
  "Deal-Breakers",
  "PDF",
  "DOCX",
  "XLSX",
  "API",
  "Gemini API",
  "Backend Base URL",
  "BYOK",
  "RLS",
  "Cursor",
  "Claude",
  "GitHub",
  ".env",
  "IBAN"
];

let currentLang = "ar";
let activeDemoSection = "audit";

const sampleAuditDataAr = {
  filename: "Client_Project_MSA_2026.pdf",
  page_count: 8,
  is_scanned: false,
  document_type: "Contract",
  contract_summary:
    "مسودة اتفاقية تطوير برمجي تتضمن التزامات تعويض غير محدودة السقف وبنداً ينقل ملكية الأدوات والمكتبات البرمجية المطوّرة مسبقاً للعميل. يُنصح بتعديل البندين الرئيسيين وإضافة بند القوة القاهرة قبل التوقيع.",
  overall_risk_score: 88,
  deal_breakers_triggered: 1,
  estimated_financial_exposure: "$240,000",
  detected_risks: [
    {
      clause_title: "البند 9.2 — المسؤولية غير المحدودة والتعويض",
      page_number: 4,
      risk_level: "High",
      is_deal_breaker: true,
      deal_breaker_reason: "ينتهك قاعدة Deal-Breaker: عدم جواز قبول مسؤولية تعويض غير محدودة السقف.",
      exact_quote: "Provider shall indemnify Client without any monetary cap for all direct, indirect, and consequential losses.",
      explanation: "يعرّضك لمطالبات مالية مفتوحة تتجاوز إجمالي قيمة العقد.",
      financial_exposure_estimate: "$200,000+",
      playbook_violation: "الحد الأقصى للمسؤولية يجب ألا يتجاوز 1x قيمة العقد.",
      recommended_action: "تحديد سقف المسؤولية واستبعاد الأضرار التبعية.",
      alternative_wording:
        "تُحدَّد المسؤولية الإجمالية للمزود بحد أقصى يعادل إجمالي المبالغ المدفوعة بموجب هذا العقد، ولا يتحمل أي طرف الأضرار التبعية غير المباشرة."
    },
    {
      clause_title: "البند 12.1 — نقل الملكية الفكرية المسبقة (Background IP)",
      page_number: 7,
      risk_level: "High",
      is_deal_breaker: false,
      deal_breaker_reason: null,
      exact_quote: "All software, scripts, and methodologies used during the engagement become sole property of Client.",
      explanation: "يؤدي إلى فقدان ملكية أدواتك ومكتباتك البرمجية الجاهزة لصالح العميل.",
      financial_exposure_estimate: "$40,000",
      playbook_violation: "الاحتفاظ الكامل بالملكية الفكرية الخلفية.",
      recommended_action: "حصر النقل في المخرجات المخصصة فقط ومنح ترخيص استخدام للأدوات السابقة.",
      alternative_wording:
        "يحتفظ المزود بكامل ملكيته للأدوات والبرمجيات المطورة مسبقاً، ويمنح العميل ترخيصاً غير حصري لاستخدامها ضمن مخرجات المشروع فقط."
    }
  ],
  missing_protections: [
    "بند القوة القاهرة لحماية الطرفين عند الظروف الطارئة.",
    "تحديد حد أقصى لعدد جولات التعديل المجانية (Scope Creep Guard).",
    "فترة سماح 15 يوماً لتصحيح أي إخلال قبل حق الفسخ الفوري."
  ],
  negotiation_email_draft:
    "السادة فريق العميل المحترمين،\n\nتحية طيبة وبعد،\nنشكركم على مشاركة مسودة الاتفاقية. بعد المراجعة، يسعدنا المضي قدماً في التوقيع فور اعتماد التعديلات المحددة على البند 9.2 (تحديد سقف المسؤولية بـ 1x قيمة العقد) والبند 12.1 (الاحتفاظ بملكية الأدوات البرمجية المسبقة)، وفق صياغة Redline المرفقة.\n\nوتفضلوا بقبول فائق الاحترام."
};

const sampleAuditDataEn = {
  filename: "Client_Project_MSA_2026.pdf",
  page_count: 8,
  is_scanned: false,
  document_type: "Contract",
  contract_summary:
    "Software development agreement draft containing uncapped indemnity obligations and a clause assigning pre-existing software tools to the client. Amend the two core clauses and add a Scope Creep / Force Majeure clause before signing.",
  overall_risk_score: 88,
  deal_breakers_triggered: 1,
  estimated_financial_exposure: "$240,000",
  detected_risks: [
    {
      clause_title: "Clause 9.2 — Uncapped Liability & Indemnity",
      page_number: 4,
      risk_level: "High",
      is_deal_breaker: true,
      deal_breaker_reason: "Violates Deal-Breaker rule: no uncapped financial indemnity exposure.",
      exact_quote: "Provider shall indemnify Client without any monetary cap for all direct, indirect, and consequential losses.",
      explanation: "Exposes you to open-ended financial claims exceeding total contract value.",
      financial_exposure_estimate: "$200,000+",
      playbook_violation: "Liability cap must not exceed 1x contract fees.",
      recommended_action: "Cap liability and exclude consequential damages.",
      alternative_wording:
        "Provider's aggregate liability shall be capped at total fees paid under this agreement, and neither party shall be liable for indirect or consequential damages."
    },
    {
      clause_title: "Clause 12.1 — Pre-Existing IP Assignment",
      page_number: 7,
      risk_level: "High",
      is_deal_breaker: false,
      deal_breaker_reason: null,
      exact_quote: "All software, scripts, and methodologies used during the engagement become sole property of Client.",
      explanation: "Transfers ownership of your pre-existing tools and reusable scripts to the client.",
      financial_exposure_estimate: "$40,000",
      playbook_violation: "Retain full ownership of Background IP.",
      recommended_action: "Limit assignment to custom deliverables and grant a license for pre-existing tools.",
      alternative_wording:
        "Provider retains full ownership of pre-existing tools, scripts, and Background IP, granting Client a non-exclusive license to use them solely as embedded in the project deliverables."
    }
  ],
  missing_protections: [
    "Force Majeure clause protecting both parties during extraordinary events.",
    "Maximum revision rounds limit to prevent unlimited scope creep.",
    "15-day cure period to remedy any breach prior to termination."
  ],
  negotiation_email_draft:
    "Dear Client Team,\n\nThank you for sharing the draft agreement. Following our review, we are pleased to proceed to execution once the proposed revisions to Clause 9.2 (1x fees liability cap) and Clause 12.1 (retention of pre-existing Background IP) are incorporated as redlined.\n\nBest regards."
};

const sampleCodeAuditAr = {
  project_name: "saas-client-mvp",
  files_scanned: 24,
  security_score: 64,
  ship_ready: false,
  readiness_verdict: "يوجد عوائق حرجة قبل التسليم",
  executive_summary:
    "تم فحص 24 ملفاً في المشروع. تم رصد ملف .env مضمن داخل الأرشيف ومفتاح Gemini API مكتوب بشكل صريح في الواجهة الأمامية، بالإضافة إلى تعطيل سياسة RLS في جدول المستخدمين.",
  exposed_env_files: [".env.local"],
  local_findings: [],
  vulnerabilities: [
    {
      title: "تسريب مفتاح API في كود الواجهة الأمامية",
      file_path: "src/lib/ai.ts",
      severity: "Critical",
      category: "API Key Leak",
      explanation: "تم وضع مفتاح AIza... مباشرة داخل كود المتصفح، مما يسمح لأي زائر بسرقته واستهلاك رصيدك.",
      fix_prompt:
        "In src/lib/ai.ts, remove the hardcoded Google API key, read it from process.env.GEMINI_API_KEY inside a server-side API route (/api/generate), and update the frontend to call that route instead."
    },
    {
      title: "تعطيل Row Level Security (RLS) في Supabase",
      file_path: "supabase/migrations/001_init.sql",
      severity: "Critical",
      category: "Database / RLS",
      explanation: "جدول profiles لا يحتوي على سياسة RLS مفعلة، مما قد يعرّض بيانات جميع المستخدمين للقراءة العامة.",
      fix_prompt:
        "In supabase/migrations/001_init.sql, enable Row Level Security on the profiles table (ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;) and add SELECT/UPDATE policies restricted to auth.uid() = id."
    }
  ],
  handover_checklist: [
    "حذف ملف .env.local من المستودع وإضافته إلى .gitignore.",
    "تدوير (Rotate) أي مفتاح API ظهر في سجل Git.",
    "تفعيل سياسات Supabase RLS على جميع الجداول الحساسة."
  ],
  client_handover_summary:
    "خضع المستودع البرمجي لفحص أمان شامل شمل الأسرار البرمجية، متغيرات البيئة، وسياسات قواعد البيانات لضمان جاهزيته للتشغيل الآمن قبل التسليم النهائي."
};

const sampleCodeAuditEn = {
  project_name: "saas-client-mvp",
  files_scanned: 24,
  security_score: 64,
  ship_ready: false,
  readiness_verdict: "Fix Critical Blockers First",
  executive_summary:
    "Scanned 24 project files. Detected an exposed .env.local file in the archive, a hardcoded Gemini API key in frontend code, and disabled RLS on a Supabase table.",
  exposed_env_files: [".env.local"],
  local_findings: [],
  vulnerabilities: [
    {
      title: "Exposed API Key in Frontend Bundle",
      file_path: "src/lib/ai.ts",
      severity: "Critical",
      category: "API Key Leak",
      explanation: "A hardcoded AIza... key is shipped to the browser, allowing anyone to extract and abuse your quota.",
      fix_prompt:
        "In src/lib/ai.ts, remove the hardcoded Google API key, move the AI call to a server-side API route reading process.env.GEMINI_API_KEY, and update the client to call that endpoint."
    },
    {
      title: "Supabase Row Level Security (RLS) Disabled",
      file_path: "supabase/migrations/001_init.sql",
      severity: "Critical",
      category: "Database / RLS",
      explanation: "The profiles table lacks RLS policies, potentially exposing all user records via the public anon key.",
      fix_prompt:
        "In supabase/migrations/001_init.sql, enable RLS on the profiles table (ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;) and create SELECT/UPDATE policies restricted to auth.uid() = id."
    }
  ],
  handover_checklist: [
    "Remove .env.local from the repository and add .env* to .gitignore.",
    "Rotate any API keys that appeared in source history.",
    "Verify Supabase RLS policies are enabled on all user tables."
  ],
  client_handover_summary:
    "This codebase underwent an automated pre-delivery security audit covering secret exposure, environment configuration, and database access controls prior to client handover."
};

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function setPlaceholder(id, val) {
  const el = document.getElementById(id);
  if (el) el.placeholder = val;
}

function applyUiLanguage() {
  const ar = currentLang === "ar";
  document.documentElement.lang = ar ? "ar" : "en";
  document.documentElement.dir = ar ? "rtl" : "ltr";

  setText("langBtn", ar ? "English" : "العربية");
  setText("connStatus", ar ? "● وضع المعاينة التنفيذية" : "● Executive Preview Mode");

  setText("heroBadge", ar
    ? "درع المستقلين والوكالات: تدقيق العقود وأمان الكود قبل الإطلاق"
    : "FREELANCER & AGENCY SHIELD: CONTRACT & CODE SECURITY SUITE");
  setText("heroTitle", ar
    ? "وقّع عقودك بثقة، وأطلق مشاريعك البرمجية بأمان تام"
    : "Sign Safer Contracts & Ship Client-Ready Code Without Leaks");
  setText("heroDesc", ar
    ? "منظومة مزدوجة تحميك قبل البرمجة عبر كشف فخاخ العقود والملكية الفكرية وإخفاء البيانات الحساسة (PII)، وتحميك قبل التسليم عبر فحص الكود لاكتشاف مفاتيح API المسربة وثغرات قواعد البيانات وتوليد شهادة تسليم احترافية للعميل."
    : "Protect your freelance business before coding by catching IP traps and masking PII locally, and before shipping by scanning repos for leaked API keys, .env files, and RLS gaps with Cursor/Claude fix prompts.");

  setText("connTitle", ar ? "⚙️ إعدادات المحرك، مفتاح Gemini API (BYOK)، والاختصاص القانوني" : "⚙️ Engine, Gemini API Key (BYOK) & Jurisdiction");
  setText("connHint", ar ? "تُطبق على جميع الأدوات أدناه" : "Applied across all tools below");
  setText("apiLabel", ar ? "رابط الخادم الأساسي (Backend Base URL)" : "Backend Base URL");
  setText("keyLabel", ar ? "مفتاح Gemini API (BYOK — مجاني)" : "Gemini API Key (BYOK)");
  setText("jurLabel", ar ? "النظام القانوني / الاختصاص القضائي" : "Governing Law / Jurisdiction");

  const jurSelect = document.getElementById("jurisdiction");
  if (jurSelect) {
    const currentJur = jurSelect.value;
    const jurOptions = ar
      ? [
          ["General International Commercial Law", "القانون التجاري الدولي العام"],
          ["Common Law / UK / US", "القانون العام (بريطانيا / أمريكا)"],
          ["UAE Law", "قانون دولة الإمارات العربية المتحدة"],
          ["Saudi Arabian Law (KSA)", "النظام التجاري السعودي"]
        ]
      : [
          ["General International Commercial Law", "General International Commercial Law"],
          ["Common Law / UK / US", "Common Law (UK / US)"],
          ["UAE Law", "UAE Law"],
          ["Saudi Arabian Law (KSA)", "Saudi Arabian Law (KSA)"]
        ];
    jurSelect.innerHTML = jurOptions.map(([v, label]) => `<option value="${v}">${label}</option>`).join("");
    jurSelect.value = currentJur;
  }

  setText("tabAuditBtn", ar ? "🛡️ 1. درع العقود والملكية" : "🛡️ 1. Contract & IP Guard");
  setText("tabCodeBtn", ar ? "🔐 2. فحص أمان الكود" : "🔐 2. Code Security Audit");
  setText("tabCompareBtn", ar ? "⚖️ 3. مقارنة نسختين" : "⚖️ 3. Compare Versions");
  setText("tabAskBtn", ar ? "💬 4. اسأل العقد" : "💬 4. Ask Contract");
  setText("tabTimelineBtn", ar ? "📈 5. تتبع التفاوض" : "📈 5. Negotiation Timeline");

  // Contract Guard tab
  setText("uploadTitle", ar ? "📄 رفع عقد العميل (PDF)" : "📄 Upload Client Contract (PDF)");
  if (!auditFile) {
    setText("fileLabel", ar ? "لم يتم اختيار ملف" : "No file selected");
  }
  setText("dropText", ar ? "⬆️ اسحب ملف PDF هنا أو انقر للاختيار" : "⬆️ Drop PDF here or click to select");
  setText("dropSub", ar
    ? "يدعم العقود النصية والممسوحة ضوئياً (OCR)"
    : "Supports text PDFs and scanned contracts (OCR)");

  setText("dbLabel", ar ? "الخطوط الحمراء غير القابلة للتفاوض (Deal-Breakers)" : "Non-Negotiable Deal-Breakers");
  setPlaceholder("dealBreakers", ar
    ? "مثال: نقل ملكية الأدوات المسبقة، تعديلات مجانية للأبد، مسؤولية غير محدودة"
    : "e.g., background IP transfer, unlimited free revisions, uncapped liability");

  setText("pbLabel", ar ? "سياسة التسعير والملكية الخاصة بك (Playbook)" : "Your Agency Playbook");
  setPlaceholder("playbook", ar
    ? "مثال: الاحتفاظ بملكية المكتبات الجاهزة؛ الدفع على دفعات واضحة خلال 14 يوماً"
    : "e.g., retain Background IP; milestone payments within 14 days");

  setText("advTitle", ar ? "🔒 قواعد إضافية وإخفاء البيانات الحساسة (Local PII Masking)" : "🔒 Custom Rules & Local PII Masking");
  setText("crLabel", ar ? "قواعد فحص مخصصة" : "Custom Compliance Rules");
  setPlaceholder("customRules", ar
    ? "مثال: التحقق من وجود بند القوة القاهرة وحد أقصى لجولات التعديل"
    : "e.g., verify force majeure and maximum revision rounds");

  setText("piiLabel", ar
    ? "إخفاء الإيميلات والهواتف والحسابات محلياً قبل الإرسال للذكاء الاصطناعي (PII)"
    : "Auto-mask emails, phones & account IDs locally (PII Masking)");
  setText("customPiiLabel", ar
    ? "أسماء عملاء أو أسعار سرية لإخفائها محلياً (مفصولة بفاصلة)"
    : "Custom sensitive names/terms to redact (comma-separated)");
  setPlaceholder("customPii", ar
    ? "مثال: شركة الأفق، أحمد المنصور، IBAN-9921"
    : "e.g., Horizon Corp, Ahmed Al-Mansoor, IBAN-9921");

  setText("runBtn", ar ? "⚡ بدء فحص العقد" : "⚡ Run Contract Audit");
  setText("sampleBtn", ar ? "معاينة تقرير كامل" : "Load Full Sample");

  setText("alertBox", ar
    ? "🛑 تنبيه Deal-Breaker: تم رصد انتهاك لبند غير قابل للتفاوض يتطلب تعديلاً إلزامياً قبل التوقيع."
    : "🛑 Deal-Breaker Alert: A non-negotiable clause violation was detected and requires mandatory revision before signing.");

  setText("kScore", ar ? "مؤشر المخاطر" : "Risk Score");
  setText("kBreakers", ar ? "الخطوط الحمراء" : "Deal-Breakers");
  setText("kExposure", ar ? "التعرض المالي التقديري" : "Est. Financial Exposure");
  setText("kType", ar ? "نوع المستند / الصفحات" : "Doc Type / Pages");

  setText("exportTitle", ar ? "📥 تصدير التقارير الاحترافية الجاهزة (DOCX / Redline / XLSX)" : "📥 Export Professional Reports (Word / Redline / Excel)");
  setText("expWordBtn", ar ? "📄 تحميل تقرير Word (.docx)" : "📄 Download Word Report (.docx)");
  setText("expRedlineBtn", ar ? "✍️ تحميل مذكرة التعديل المضاد Redline (.docx)" : "✍️ Download Redline Counter-Proposal (.docx)");
  setText("expExcelBtn", ar ? "📊 تحميل جدول المخاطر (.xlsx)" : "📊 Download Excel Matrix (.xlsx)");

  setText("sumTitle", ar ? "📋 الملخص التنفيذي" : "📋 Executive Summary");
  setText("missTitle", ar ? "🛡️ البنود الوقائية الناقصة" : "🛡️ Missing Protections");
  setText("findingsTitle", ar ? "🚨 المخاطر المكتشفة والصياغات البديلة" : "🚨 Detected Risks & Alternative Wording");
  setText("fAll", ar ? "الكل" : "All");
  setText("fDb", ar ? "خطوط حمراء" : "Deal-Breakers");
  setText("fHigh", ar ? "مرتفعة" : "High");
  setText("fMed", ar ? "متوسطة" : "Medium");

  setText("emailTitle", ar ? "✉️ مسودة بريد التفاوض الدبلوماسي" : "✉️ Negotiation Email Draft");
  setText("copyEmailBtn", ar ? "نسخ البريد" : "Copy Email");

  // Code Audit tab
  setText("codeUploadTitle", ar ? "📦 رفع مجلد المشروع (.zip) أو رابط GitHub" : "📦 Upload Project (.zip) or GitHub Repo URL");
  setText("codeDropText", ar ? "⬆️ اسحب ملف .zip هنا أو انقر للاختيار" : "⬆️ Drop .zip archive here or click to select");
  setText("codeDropSub", ar
    ? "فحص محلي فوري لمفاتيح API وملفات .env وثغرات Supabase RLS"
    : "Instant local scan for leaked API keys, .env files, and Supabase RLS gaps");
  setText("ghUrlLbl", ar ? "أو رابط مستودع GitHub (عام / خاص)" : "Or GitHub Repository URL (Public / Private)");
  setText("ghTokenLbl", ar ? "رمز GitHub Token (اختياري للمستودعات الخاصة فقط)" : "GitHub Token (Optional, private repos only)");
  setText("codeCfgTitle", ar ? "🛡️ إعدادات شهادة التسليم للعميل" : "🛡️ Client Handover Certificate Settings");
  setText("agencyNameLbl", ar ? "اسمك أو اسم وكالتك (يظهر في شهادة التسليم DOCX)" : "Your Name / Agency Name (shown on Handover DOCX)");
  setText("codePrivacyNote", ar
    ? "🔒 يتم فحص الأسرار محلياً وإخفاء قيم المفاتيح الحقيقية تلقائياً قبل إرسال البنية للتحليل الذكي."
    : "🔒 Secrets are scanned locally and redacted automatically before AI analysis.");
  setText("runCodeBtn", ar ? "⚡ فحص أمان الكود الآن" : "⚡ Run Code Security Audit");
  setText("sampleCodeBtn", ar ? "معاينة تقرير فحص كود" : "Load Sample Code Audit");
  setText("kCodeScore", ar ? "درجة أمان الكود" : "Security Score");
  setText("kCodeReady", ar ? "جاهزية التسليم" : "Ship Readiness");
  setText("kCodeSecrets", ar ? "أسرار / ملفات .env" : "Secrets / .env Files");
  setText("kCodeFiles", ar ? "الملفات المفحوصة" : "Files Scanned");
  setText("codeExportTitle", ar ? "📜 شهادة تسليم العميل الاحترافية (Client Handover Report)" : "📜 Professional Client Handover Certificate");
  setText("expCodeWordBtn", ar ? "📄 تحميل شهادة تسليم العميل (.docx)" : "📄 Download Client Handover Certificate (.docx)");
  setText("codeSumTitle", ar ? "📋 ملخص أمان المشروع" : "📋 Project Security Summary");
  setText("codeCheckTitle", ar ? "✅ قائمة التحقق قبل التسليم" : "✅ Pre-Handover Checklist");
  setText("codeVulnsTitle", ar ? "🚨 الثغرات المكتشفة + أوامر الإصلاح الفورية لـ Cursor / Claude" : "🚨 Detected Vulnerabilities + Copy-Paste Fix Prompts");

  // Compare tab
  setText("compPanelTitle", ar ? "⚖️ مقارنة العقد الأصلي مع النسخة المعدلة وكشف الفخاخ المخفية" : "⚖️ Compare Original vs. Revised Contract & Catch Hidden Traps");
  setText("compStatus", ar ? "جاهز للمقارنة" : "Ready to compare");
  setText("origLbl", ar ? "1. العقد الأصلي (PDF)" : "1. Original Contract (PDF)");
  setText("revLbl", ar ? "2. العقد المعدّل (PDF)" : "2. Revised Contract (PDF)");
  setText("quickDiffLbl", ar ? "تفعيل الفحص المسبق للأسطر المعدّلة (Diff Pre-Scan)" : "Enable local unified diff pre-scan");
  setText("runCompareBtn", ar ? "⚖️ مقارنة النسختين الآن" : "⚖️ Compare Versions Now");
  setText("sampleCompBtn", ar ? "معاينة نتيجة مقارنة" : "Load Sample Comparison");
  setText("kImpScore", ar ? "نسبة التحسن والأمان" : "Safety / Improvement Score");
  setText("kVerdict", ar ? "التوصية القانونية النهائية" : "Final Recommendation");
  setText("compSummaryTitle", ar ? "📋 ملخص التغييرات بين النسختين" : "📋 Changes Summary");

  // Ask tab
  setText("askPanelTitle", ar ? "💬 اسأل المستشار القانوني الذكي عن أي بند في العقد" : "💬 Ask AI Legal Counsel About Any Clause");
  setText("askStatus", ar ? "يدعم الاستشهاد برقم الصفحة والاقتباس" : "Supports page number & quote citations");
  setText("askFileLbl", ar ? "اختر ملف العقد (PDF)" : "Select Contract File (PDF)");
  setText("askQuestionLbl", ar ? "سؤالك حول العقد" : "Your Question About the Contract");
  setPlaceholder("askQuestionInput", ar
    ? "مثال: ما هي شروط إنهاء العقد المبكر ومدة الإشعار المطلوبة؟"
    : "e.g., What are the early termination conditions and required notice period?");
  setText("runAskBtn", ar ? "🔍 الحصول على الإجابة من العقد" : "🔍 Get Answer from Contract");
  setText("sampleAskBtn", ar ? "معاينة إجابة نموذجية" : "Load Sample Answer");
  setText("askAnsTitle", ar ? "📌 الإجابة الموثقة برقم الصفحة" : "📌 Page-Cited Answer");

  // Timeline tab
  setText("tlPanelTitle", ar ? "📈 تتبع مسار جولات التفاوض المتعددة (V1 → V2 → V3...)" : "📈 Multi-Round Negotiation Timeline (V1 → V2 → V3...)");
  setText("tlStatus", ar ? "ارفع نسختين أو أكثر بالترتيب الزمني" : "Upload two or more versions in chronological order");
  setText("tlFilesLbl", ar ? "اختر ملفات النسخ بالترتيب الزمني (يمكن تحديد عدة ملفات PDF معاً)" : "Select version PDFs in chronological order (multiple files supported)");
  setText("runTlBtn", ar ? "📈 تحليل مسار التفاوض" : "📈 Analyze Negotiation Timeline");
  setText("sampleTlBtn", ar ? "معاينة خط زمني" : "Load Sample Timeline");
  setText("tlVerdictTitle", ar ? "🧭 الخلاصة ونصائح كسب الجولة القادمة" : "🧭 Verdict & Next-Round Leverage Tips");
}

function toggleLang() {
  currentLang = currentLang === "ar" ? "en" : "ar";
  applyUiLanguage();

  if (lastAuditReport === sampleAuditDataAr || lastAuditReport === sampleAuditDataEn) {
    loadSampleAudit();
  } else if (lastAuditReport) {
    renderAuditReport(lastAuditReport);
  }

  if (lastCodeReport === sampleCodeAuditAr || lastCodeReport === sampleCodeAuditEn) {
    loadSampleCodeAudit();
  } else if (lastCodeReport) {
    renderCodeAuditReport(lastCodeReport);
  }

  if (activeDemoSection === "compare") loadSampleCompare();
  if (activeDemoSection === "ask") loadSampleAsk();
  if (activeDemoSection === "timeline") loadSampleTimeline();
}
