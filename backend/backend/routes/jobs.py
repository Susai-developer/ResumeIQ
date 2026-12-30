import json

from flask import Blueprint, jsonify, render_template, request, session

from ..extensions import db
from ..models import JobApplication
from ..models.user import User
from ..models.resume import Resume
from ..models.job import STATUSES
from ..services import job_service, skill_service
from ..utils.decorators import login_required


bp = Blueprint("jobs", __name__)


# =========================================================
# JOB RECOMMENDATIONS PAGE
# =========================================================

@bp.route("/jobs")
@login_required
def recommendations_page():

    return render_template(
        "career/job_recommendations.html",
        active="jobs",
        page_title="Job Recommendations",
        roles=skill_service.roles()
    )


# =========================================================
# JOB TRACKER PAGE
# =========================================================

@bp.route("/tracker")
@login_required
def tracker_page():

    return render_template(
        "account/job_tracker.html",
        active="tracker",
        page_title="Job Tracker",
        statuses=STATUSES
    )


# =========================================================
# GET CURRENT USER
# =========================================================

def get_current_user():

    user_id = session.get("user_id")

    if not user_id:
        return None

    return User.query.filter_by(
        id=user_id
    ).first()


# =========================================================
# GET LATEST SAVED RESUME
# =========================================================

def get_latest_resume(user_id):

    return Resume.query.filter_by(
        user_id=user_id
    ).order_by(
        Resume.updated_at.desc()
    ).first()


# =========================================================
# PARSE SAVED RESUME DATA
# =========================================================

def parse_resume_data(resume):

    if not resume or not resume.builder_data:
        return {}

    try:

        data = json.loads(
            resume.builder_data
        )

        if isinstance(data, dict):
            return data

        return {}

    except (ValueError, TypeError):

        print("ResumeIQ: Unable to parse saved resume data.")

        return {}


# =========================================================
# EXTRACT EDUCATION INFORMATION
# =========================================================

def get_education_data(builder_data):

    education = builder_data.get(
        "education",
        []
    )

    if isinstance(education, list):

        return [
            item
            for item in education
            if isinstance(item, dict)
        ]

    if isinstance(education, dict):

        return education

    if isinstance(education, str):

        return education.strip()

    return []


# =========================================================
# EXTRACT EXPERIENCE INFORMATION
# =========================================================

def get_experience_data(builder_data):

    # Check common experience fields.

    experience = builder_data.get(
        "years_experience"
    )

    if experience is None:

        experience = builder_data.get(
            "experience_years"
        )

    if experience is None:

        experience = builder_data.get(
            "experience_level"
        )

    # If a structured experience section exists,
    # pass its contents to the matching service.

    if experience is None:

        experience = builder_data.get(
            "experience",
            []
        )

    return experience


# =========================================================
# GET USER SKILLS
# =========================================================

def get_user_skills(user, requested_skills):

    if requested_skills:

        return requested_skills

    saved_skills = getattr(
        user,
        "skills",
        ""
    ) or ""

    if isinstance(saved_skills, list):

        return [
            str(skill).strip()
            for skill in saved_skills
            if str(skill).strip()
        ]

    return [
        skill.strip()
        for skill in str(saved_skills).split(",")
        if skill.strip()
    ]


# =========================================================
# REAL JOB RECOMMENDATIONS API
# =========================================================

@bp.post("/api/jobs/recommendations")
@login_required
def recommendations():

    d = request.get_json(silent=True) or {}

    try:

        # -------------------------------------------------
        # CURRENT USER
        # -------------------------------------------------

        user = get_current_user()

        if not user:

            return jsonify(
                error="User account not found. Please log in again."
            ), 401

        # -------------------------------------------------
        # USER SKILLS
        # -------------------------------------------------

        raw_skills = d.get("skills") or ""

        if isinstance(raw_skills, list):

            requested_skills = [
                str(skill).strip()
                for skill in raw_skills
                if str(skill).strip()
            ]

        else:

            requested_skills = [
                skill.strip()
                for skill in str(raw_skills).split(",")
                if skill.strip()
            ]

        skills = get_user_skills(
            user,
            requested_skills
        )

        # -------------------------------------------------
        # TARGET ROLE
        # -------------------------------------------------

        target_role = (
            d.get("role")
            or getattr(user, "target_role", "")
            or ""
        )

        target_role = str(
            target_role
        ).strip()

        # -------------------------------------------------
        # LATEST SAVED RESUME
        # -------------------------------------------------

        resume = get_latest_resume(
            user.id
        )

        builder_data = parse_resume_data(
            resume
        )

        # -------------------------------------------------
        # EDUCATION INFORMATION
        # -------------------------------------------------

        education = get_education_data(
            builder_data
        )

        # -------------------------------------------------
        # EXPERIENCE INFORMATION
        # -------------------------------------------------

        experience = get_experience_data(
            builder_data
        )

        # -------------------------------------------------
        # VALIDATE SEARCH INFORMATION
        # -------------------------------------------------

        if not skills and not target_role and not education:

            return jsonify(
                error=(
                    "Please enter your target job role or add "
                    "your education details and skills to your profile."
                )
            ), 400

        # -------------------------------------------------
        # GET REAL JOB RECOMMENDATIONS
        # -------------------------------------------------

        jobs = job_service.recommend(
            skills=skills,
            target_role=target_role,
            education=education,
            experience=experience
        )

        # -------------------------------------------------
        # RESPONSE
        # -------------------------------------------------

        return jsonify(
            jobs=jobs,
            source=job_service.get_source_info(),
            total=len(jobs)
        )

    except Exception as error:

        print(
            f"Job recommendation error: {error}"
        )

        return jsonify(
            error=(
                "Unable to retrieve job recommendations. "
                "Please try again later."
            )
        ), 500


# =========================================================
# JOB TRACKER
# =========================================================

def _own(app_id):

    return JobApplication.query.filter_by(
        id=app_id,
        user_id=session["user_id"]
    ).first()


# =========================================================
# LIST JOB APPLICATIONS
# =========================================================

@bp.get("/api/tracker")
@login_required
def list_apps():

    rows = JobApplication.query.filter_by(
        user_id=session["user_id"]
    ).order_by(
        JobApplication.created_at.desc()
    ).all()

    return jsonify(
        applications=[
            row.to_dict()
            for row in rows
        ],
        statuses=STATUSES
    )


# =========================================================
# ADD JOB APPLICATION
# =========================================================

@bp.post("/api/tracker")
@login_required
def add_app():

    d = request.get_json(silent=True) or {}

    company = (
        d.get("company") or ""
    ).strip()

    role = (
        d.get("role") or ""
    ).strip()

    if not company or not role:

        return jsonify(
            error="Company and role are required."
        ), 400

    status = (
        d.get("status")
        if d.get("status") in STATUSES
        else "Saved"
    )

    row = JobApplication(
        user_id=session["user_id"],
        company=company[:160],
        role=role[:160],
        status=status,
        link=(d.get("link") or "")[:500],
        notes=(d.get("notes") or "")[:2000]
    )

    db.session.add(row)

    db.session.commit()

    return jsonify(
        application=row.to_dict()
    ), 201


# =========================================================
# UPDATE JOB APPLICATION
# =========================================================

@bp.put("/api/tracker/<int:app_id>")
@login_required
def update_app(app_id):

    row = _own(app_id)

    if not row:

        return jsonify(
            error="Not found."
        ), 404

    d = request.get_json(silent=True) or {}

    if d.get("status") in STATUSES:

        row.status = d["status"]

    if "notes" in d:

        row.notes = (
            d["notes"] or ""
        )[:2000]

    db.session.commit()

    return jsonify(
        application=row.to_dict()
    )


# =========================================================
# DELETE JOB APPLICATION
# =========================================================

@bp.delete("/api/tracker/<int:app_id>")
@login_required
def delete_app(app_id):

    row = _own(app_id)

    if not row:

        return jsonify(
            error="Not found."
        ), 404

    db.session.delete(row)

    db.session.commit()

    return jsonify(
        ok=True
    )