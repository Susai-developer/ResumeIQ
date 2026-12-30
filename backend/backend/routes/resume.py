import json
import os
import re

from flask import Blueprint, jsonify, redirect, render_template, request, session, url_for

from ..extensions import db
from ..models import Resume
from ..services import ai_service, resume_service
from ..utils.decorators import login_required
from ..utils.file_handler import validate_and_save

bp = Blueprint("resume", __name__)


# =========================================================
# RESUME PAGES
# =========================================================

@bp.route("/resume/new")
@login_required
def new_resume():
    return redirect(
        url_for(
            "resume.builder_page",
            flow="create",
            new=1
        )
    )


@bp.route("/resume/builder")
@login_required
def builder_page():

    builder_flow = request.args.get("flow", "target")

    if builder_flow not in ("create", "target"):
        builder_flow = "target"

    return render_template(
        "resume/resume_builder.html",
        active="builder",
        page_title="Resume Builder",
        builder_flow=builder_flow
    )


@bp.route("/resume/analyzer")
@login_required
def analyzer_page():
    return render_template(
        "resume/resume_analyzer.html",
        active="analyzer",
        page_title="Resume Analyzer"
    )


# =========================================================
# HELPER: CHECK RESUME OWNERSHIP
# =========================================================

def _own(resume_id):

    return Resume.query.filter_by(
        id=resume_id,
        user_id=session["user_id"]
    ).first()


# =========================================================
# GEMINI: GENERATE DYNAMIC RESUME FIELDS
# =========================================================

@bp.post("/api/resume/generate-fields")
@login_required
def generate_fields():

    if not ai_service.is_configured():
        return jsonify(
            error="Gemini AI is not configured. Check GEMINI_API_KEY in your server .env file."
        ), 503

    data = request.get_json(silent=True) or {}

    job_title = str(data.get("job_title", "")).strip()
    company_name = str(data.get("company_name", "")).strip()
    job_description = str(data.get("job_description", "")).strip()
    resume_language = str(data.get("resume_language", "English")).strip()

    if len(job_title) < 2:
        return jsonify(
            error="Please enter a valid target job title."
        ), 400

    if len(job_title) > 100:
        return jsonify(
            error="Job title must be under 100 characters."
        ), 400

    if len(company_name) > 120:
        return jsonify(
            error="Company name must be under 120 characters."
        ), 400

    if len(job_description) > 10000:
        return jsonify(
            error="Job description is too long."
        ), 400

    if len(resume_language) > 40:
        resume_language = "English"

    prompt = f"""
You are designing a professional, ATS-friendly resume builder.

Generate actual editable resume form fields based on the target job.

TARGET JOB TITLE:
{job_title}

COMPANY NAME:
{company_name or "Not specified"}

JOB DESCRIPTION:
{job_description or "Not provided"}

RESUME LANGUAGE:
{resume_language}

YOUR TASK:

Create 4 to 8 relevant resume sections containing actual form fields.

These are NOT interview questions.

The fields will be displayed in a resume-building form. The candidate
will enter their own information into each field.

IMPORTANT REQUIREMENTS:

1. Understand the target job title and job description.
2. Generate fields relevant to the target job.
3. Include role-specific technical skills, tools and technologies.
4. Include relevant project information fields.
5. Include practical experience or internship fields when relevant.
6. Include achievement and problem-solving fields when relevant.
7. Include industry-specific knowledge where appropriate.
8. Use simple, professional field labels.
9. Do not assume the candidate has any particular experience.
10. Do not generate fictional candidate information.
11. Do not generate sample answers pretending to be the candidate.
12. Do not request sensitive personal information.
13. Avoid repeating standard sections such as personal details and education.
14. Use the requested resume language for section titles and field labels.
15. Generate fields that can be filled in by the candidate.

FIELD TYPES:

Use only:
- text
- textarea
- email
- url
- date
- number

RETURN VALID JSON ONLY.

Use exactly this structure:

{{
    "sections": [
        {{
            "id": "technical_expertise",
            "title": "Technical Expertise",
            "fields": [
                {{
                    "id": "programming_languages",
                    "label": "Programming Languages",
                    "type": "textarea",
                    "placeholder": "Enter your programming languages...",
                    "required": false
                }}
            ]
        }}
    ]
}}

Generate 4 to 8 sections.
Each section should contain 2 to 5 useful fields.
Return JSON only. Do not include markdown or explanations.
"""

    result = ai_service.generate_json(
        prompt,
        system=(
            "You are ResumeIQ's professional resume-building AI. "
            "Your job is to generate accurate, role-specific editable "
            "resume form fields. Never invent candidate information. "
            "Return only valid JSON."
        )
    )

    if not result or not isinstance(result, dict):
        return jsonify(
            error="Gemini could not generate resume fields. Please try again."
        ), 502

    sections = result.get("sections")

    if not isinstance(sections, list):
        return jsonify(
            error="Gemini returned an invalid resume field format."
        ), 502

    allowed_types = {
        "text",
        "textarea",
        "email",
        "url",
        "date",
        "number"
    }

    cleaned_sections = []
    used_field_ids = set()
    used_section_ids = set()

    for section_index, section in enumerate(sections[:8], start=1):

        if not isinstance(section, dict):
            continue

        title = str(section.get("title", "")).strip()

        if not title:
            continue

        raw_section_id = str(
            section.get("id", f"section_{section_index}")
        ).strip().lower()

        section_id = re.sub(
            r"[^a-z0-9_]+",
            "_",
            raw_section_id
        ).strip("_")

        if not section_id:
            section_id = f"section_{section_index}"

        if section_id in used_section_ids:
            section_id = f"{section_id}_{section_index}"

        used_section_ids.add(section_id)

        fields = section.get("fields")

        if not isinstance(fields, list):
            continue

        cleaned_fields = []

        for field_index, field in enumerate(fields[:5], start=1):

            if not isinstance(field, dict):
                continue

            label = str(field.get("label", "")).strip()

            if not label:
                continue

            raw_field_id = str(
                field.get(
                    "id",
                    f"{section_id}_field_{field_index}"
                )
            ).strip().lower()

            field_id = re.sub(
                r"[^a-z0-9_]+",
                "_",
                raw_field_id
            ).strip("_")

            if not field_id:
                field_id = f"{section_id}_field_{field_index}"

            if field_id in used_field_ids:
                field_id = f"{field_id}_{field_index}"

            used_field_ids.add(field_id)

            field_type = str(
                field.get("type", "text")
            ).strip().lower()

            if field_type not in allowed_types:
                field_type = "text"

            placeholder = str(
                field.get("placeholder", f"Enter {label.lower()}...")
            ).strip()

            cleaned_fields.append({
                "id": field_id[:80],
                "label": label[:100],
                "type": field_type,
                "placeholder": placeholder[:200],
                "required": field.get("required") is True
            })

        if not cleaned_fields:
            continue

        cleaned_sections.append({
            "id": section_id[:80],
            "title": title[:100],
            "fields": cleaned_fields
        })

    if not cleaned_sections:
        return jsonify(
            error="No valid resume fields were generated. Please try again."
        ), 502

    return jsonify({
        "success": True,
        "job_title": job_title,
        "company_name": company_name,
        "resume_language": resume_language,
        "sections": cleaned_sections
    })


# =========================================================
# GEMINI: JOB-ROLE-BASED RESUME QUESTIONS
# =========================================================

@bp.post("/api/resume/generate-questions")
@login_required
def generate_questions():

    if not ai_service.is_configured():
        return jsonify(
            error="Gemini AI is not configured. Check GEMINI_API_KEY in your server .env file."
        ), 503

    data = request.get_json(silent=True) or {}

    job_role = str(data.get("job_role", "")).strip()
    experience = str(data.get("experience", "Fresher")).strip()
    industry = str(data.get("industry", "")).strip()
    job_description = str(data.get("job_description", "")).strip()

    if len(job_role) < 2:
        return jsonify(
            error="Please enter a valid target job role."
        ), 400

    if len(job_role) > 100:
        return jsonify(
            error="Job role must be under 100 characters."
        ), 400

    prompt = f"""
Generate professional resume-building questions for the following candidate.

TARGET JOB ROLE: {job_role}
EXPERIENCE LEVEL: {experience[:50]}
INDUSTRY: {industry[:100]}
JOB DESCRIPTION: {job_description[:5000]}

Generate 8 to 10 useful questions specifically related to this job role.

Requirements:
1. Questions must be relevant to the selected job role.
2. Include technical skills and tools relevant to the role.
3. Include project and practical experience questions.
4. Include problem-solving or achievement questions.
5. Include education or certification questions when relevant.
6. Adapt questions for freshers and experienced candidates.
7. Do not assume the candidate has experience or skills they have not provided.
8. Avoid sensitive personal information.

Return valid JSON using exactly this structure:

{{
    "job_role": "{job_role}",
    "questions": [
        {{
            "id": 1,
            "category": "Technical Skills",
            "question": "Your question here",
            "input_type": "textarea",
            "placeholder": "Enter your answer..."
        }}
    ]
}}

Use input_type "text" for short answers and "textarea" for detailed answers.
Return JSON only.
"""

    result = ai_service.generate_json(
        prompt,
        system=(
            "You are ResumeIQ's professional AI career coach and resume expert. "
            "Generate accurate, job-specific questions. "
            "Return only valid JSON matching the requested structure."
        )
    )

    if not result or not isinstance(result, dict):
        return jsonify(
            error="Gemini could not generate questions. Please try again."
        ), 502

    questions = result.get("questions")

    if not isinstance(questions, list) or not questions:
        return jsonify(
            error="Gemini returned an invalid question format. Please try again."
        ), 502

    cleaned_questions = []

    for index, item in enumerate(questions[:10], start=1):

        if not isinstance(item, dict):
            continue

        question = str(item.get("question", "")).strip()

        if not question:
            continue

        input_type = item.get("input_type", "textarea")

        if input_type not in ("text", "textarea"):
            input_type = "textarea"

        cleaned_questions.append({
            "id": index,
            "category": str(item.get("category", "Career Profile"))[:80],
            "question": question[:500],
            "input_type": input_type,
            "placeholder": str(
                item.get("placeholder", "Enter your answer...")
            )[:200]
        })

    if not cleaned_questions:
        return jsonify(
            error="No valid questions were generated. Please try again."
        ), 502

    return jsonify({
        "success": True,
        "job_role": job_role,
        "questions": cleaned_questions
    })


# =========================================================
# RESUME UPLOAD
# =========================================================

@bp.post("/api/resume/upload")
@login_required
def upload():

    path, ext, err = validate_and_save(request.files.get("file"))

    if err:
        return jsonify(error=err), 400

    try:
        text = resume_service.extract_text(path, ext)

    except Exception:
        if os.path.exists(path):
            os.remove(path)

        return jsonify(
            error="Could not read this file. It may be corrupted or password-protected."
        ), 422

    if len(text) < 30:
        if os.path.exists(path):
            os.remove(path)

        return jsonify(
            error="No readable text found. Scanned image PDFs are not supported yet."
        ), 422

    resume = Resume(
        user_id=session["user_id"],
        source="upload",
        stored_filename=os.path.basename(path),
        title=(request.files["file"].filename or "Uploaded resume")[:160],
        extracted_text=text
    )

    db.session.add(resume)
    db.session.commit()

    return jsonify(
        resume=resume.to_dict(),
        text=text
    ), 201


# =========================================================
# RESUME ANALYZER
# FIXED: RETRIEVE EXTRACTED TEXT USING RESUME ID
# =========================================================

@bp.post("/api/resume/analyze")
@login_required
def analyze():

    data = request.get_json(silent=True) or {}

    # First, check whether resume text was sent directly.
    text = str(data.get("text") or "").strip()

    # Retrieve the uploaded resume using its ID if needed.
    resume_id = data.get("resume_id") or data.get("id")
    resume = None

    if resume_id:

        resume = _own(resume_id)

        if not resume:
            return jsonify(
                error="Resume not found or you do not have permission to access it."
            ), 404

        if not text:
            text = str(resume.extracted_text or "").strip()

    # Validate resume text.
    if len(text) < 30:
        return jsonify(
            error="Could not find readable resume text. Please upload your resume again."
        ), 400

    # Read optional job description.
    job_description = str(
        data.get("job_description") or ""
    ).strip()[:10000]

    # Run actual resume analysis.
    result = resume_service.analyze(
        text[:30000],
        job_description
    )

    # Generate optional AI feedback.
    ai_feedback = None

    if ai_service.is_configured():

        ai_feedback = ai_service.generate(
            "You are an ATS and resume expert. "
            "In under 150 words, give 4 specific, honest improvement tips. "
            f"Local ATS score: {result['score']}/100.\n\n"
            f"Resume:\n{text[:6000]}\n\n"
            f"Job description:\n{job_description[:3000]}"
        )

    result["ai_feedback"] = ai_feedback

    # Update the saved ATS score.
    if resume:
        resume.ats_score = result["score"]
        db.session.commit()

    return jsonify(result)


# =========================================================
# AI RESUME SUMMARY
# =========================================================

@bp.post("/api/resume/ai-summary")
@login_required
def ai_summary():

    if not ai_service.is_configured():
        return jsonify(
            error="AI is not configured. Add GEMINI_API_KEY to the server .env file."
        ), 503

    d = request.get_json(silent=True) or {}

    text = ai_service.generate(
        "Write a professional 3-sentence resume summary in first person without using the word 'I'. "
        f"Target role: {d.get('role', '')}. Skills: {d.get('skills', '')}. "
        f"Experience notes: {str(d.get('experience', ''))[:1500]}. "
        "Do not invent employers or numbers."
    )

    if not text:
        return jsonify(
            error="The AI service did not respond. Please try again."
        ), 502

    return jsonify(summary=text.strip())


# =========================================================
# SAVE RESUME
# =========================================================

@bp.post("/api/resume/save")
@login_required
def save():

    data = request.get_json(silent=True) or {}

    form = data.get("data")

    if not isinstance(form, dict):
        return jsonify(error="Missing resume data."), 400

    resume = _own(data["id"]) if data.get("id") else None

    if resume is None:
        resume = Resume(
            user_id=session["user_id"],
            source="builder"
        )

        db.session.add(resume)

    resume.title = (
        data.get("title")
        or form.get("full_name")
        or "Untitled resume"
    )[:160]

    resume.builder_data = json.dumps(form)

    db.session.commit()

    return jsonify(resume=resume.to_dict())


# =========================================================
# SAVED RESUME LIST
# =========================================================

@bp.get("/api/resume/list")
@login_required
def list_resumes():

    rows = Resume.query.filter_by(
        user_id=session["user_id"]
    ).order_by(Resume.updated_at.desc()).all()

    return jsonify(
        resumes=[r.to_dict() for r in rows]
    )


# =========================================================
# OPEN SAVED RESUME
# =========================================================

@bp.get("/api/resume/<int:resume_id>")
@login_required
def get_resume(resume_id):

    resume = _own(resume_id)

    if not resume:
        return jsonify(error="Resume not found."), 404

    return jsonify(resume=resume.to_dict(full=True))


# =========================================================
# DELETE RESUME
# =========================================================

@bp.delete("/api/resume/<int:resume_id>")
@login_required
def delete_resume(resume_id):

    resume = _own(resume_id)

    if not resume:
        return jsonify(error="Resume not found."), 404

    if resume.stored_filename:

        from flask import current_app

        path = os.path.join(
            current_app.config["UPLOAD_FOLDER"],
            os.path.basename(resume.stored_filename)
        )

        if os.path.exists(path):
            os.remove(path)

    db.session.delete(resume)
    db.session.commit()

    return jsonify(ok=True)