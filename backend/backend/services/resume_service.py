import re

ACTION_VERBS = {
    "built", "developed", "designed", "led", "created", "implemented", "improved", "launched",
    "managed", "optimized", "delivered", "automated", "analyzed", "reduced", "increased",
    "migrated", "mentored", "architected", "deployed", "collaborated", "streamlined", "owned",
}
SECTIONS = {
    "Experience": ["experience", "employment", "work history", "internship"],
    "Education": ["education", "academic", "university", "college", "b.tech", "bachelor", "degree"],
    "Skills": ["skills", "technologies", "tech stack", "competencies"],
    "Projects": ["projects", "project"],
    "Summary": ["summary", "objective", "profile", "about me"],
}
STOP = set(
    """the and for with that this from will you your are our have has had was were their they them
    can able about into over such more than also who what when where which while within across
    including etc using use used work working team teams role roles job experience years year
    skills skill strong good excellent knowledge ability required preferred responsibilities""".split()
)


def extract_text(path, ext):
    text = ""
    if ext == "pdf":
        import fitz  # PyMuPDF

        with fitz.open(path) as doc:
            text = "\n".join(page.get_text() for page in doc)
    elif ext == "docx":
        from docx import Document

        d = Document(path)
        parts = [p.text for p in d.paragraphs]
        for table in d.tables:
            for row in table.rows:
                parts.append(" | ".join(c.text for c in row.cells))
        text = "\n".join(parts)
    return re.sub(r"\n{3,}", "\n\n", text).strip()


def _tokens(text):
    return re.findall(r"[a-z][a-z+#.]{1,}", text.lower())


def jd_keywords(jd, limit=25):
    freq = {}
    for tok in _tokens(jd):
        tok = tok.strip(".")
        if len(tok) > 2 and tok not in STOP:
            freq[tok] = freq.get(tok, 0) + 1
    return [w for w, _ in sorted(freq.items(), key=lambda kv: (-kv[1], kv[0]))[:limit]]


def analyze(text, jd=""):
    low = text.lower()
    words = _tokens(text)
    word_set = set(w.strip(".") for w in words)
    breakdown, suggestions = [], []

    found = [name for name, keys in SECTIONS.items() if any(k in low for k in keys)]
    missing = [s for s in SECTIONS if s not in found]
    sec_score = round(30 * len(found) / len(SECTIONS))
    breakdown.append({"label": "Key sections", "score": sec_score, "max": 30,
                      "note": f"Found: {', '.join(found) or 'none'}"})
    if missing:
        suggestions.append(f"Add clearly labelled sections for: {', '.join(missing)}.")

    has_email = bool(re.search(r"[\w.+-]+@[\w-]+\.[\w.]+", text))
    has_phone = bool(re.search(r"\+?\d[\d\s().-]{8,}\d", text))
    has_link = "linkedin" in low or "github" in low
    contact = (6 if has_email else 0) + (5 if has_phone else 0) + (4 if has_link else 0)
    breakdown.append({"label": "Contact details", "score": contact, "max": 15,
                      "note": f"Email {'yes' if has_email else 'no'}, phone {'yes' if has_phone else 'no'}, LinkedIn/GitHub {'yes' if has_link else 'no'}"})
    if not has_email:
        suggestions.append("Include a professional email address.")
    if not has_link:
        suggestions.append("Add a LinkedIn or GitHub link.")

    n = len(words)
    if 350 <= n <= 900:
        length = 15
    elif 200 <= n < 350 or 900 < n <= 1200:
        length = 9
    else:
        length = 4
    breakdown.append({"label": "Length", "score": length, "max": 15, "note": f"About {n} words"})
    if n < 350:
        suggestions.append("Your resume looks short. Expand experience and project descriptions with outcomes.")
    elif n > 900:
        suggestions.append("Your resume is long. Aim for one to two pages by trimming older or minor details.")

    verbs = len(ACTION_VERBS & word_set)
    metrics = len(re.findall(r"\d+\s?(%|x|k\b|\+)|\$\s?\d|\b\d{2,}\b", text))
    impact = min(10, verbs * 2) + min(10, metrics * 2)
    breakdown.append({"label": "Impact language", "score": impact, "max": 20,
                      "note": f"{verbs} action verbs, {metrics} numbers/metrics"})
    if verbs < 5:
        suggestions.append("Start bullet points with strong action verbs such as built, led or optimized.")
    if metrics < 3:
        suggestions.append("Quantify results (for example 'reduced load time by 40%').")

    matched, kw_missing = [], []
    if jd.strip():
        kws = jd_keywords(jd)
        matched = [k for k in kws if k in word_set or k in low]
        kw_missing = [k for k in kws if k not in matched]
        kw_score = round(20 * len(matched) / len(kws)) if kws else 10
        note = f"{len(matched)} of {len(kws)} job-description keywords found"
        if kw_missing:
            suggestions.append("Work these job-description keywords in where truthful: " + ", ".join(kw_missing[:8]) + ".")
    else:
        kw_score = 10
        note = "Add a job description to score keyword match (neutral score used)"
    breakdown.append({"label": "Keyword match", "score": kw_score, "max": 20, "note": note})

    total = sum(b["score"] for b in breakdown)
    return {
        "score": total,
        "breakdown": breakdown,
        "matched_keywords": matched,
        "missing_keywords": kw_missing,
        "suggestions": suggestions or ["Nice work. Tailor the resume for each application."],
        "word_count": n,
    }
