from flask import Blueprint, jsonify, redirect, render_template, request, session, url_for
from sqlalchemy import func

from ..extensions import db
from ..models import InterviewSession, JobApplication, Resume, User
from ..utils.decorators import login_required

bp = Blueprint("main", __name__)


@bp.route("/")
def index():
    return render_template("index.html")


@bp.route("/dashboard")
@login_required
def dashboard():
    return render_template("dashboard.html", active="dashboard", page_title="Dashboard")


@bp.route("/profile")
@login_required
def profile_page():
    return render_template("account/profile.html", active="profile", page_title="My Profile")


@bp.get("/api/dashboard/stats")
@login_required
def stats():
    uid = session["user_id"]
    resumes = Resume.query.filter_by(user_id=uid).order_by(Resume.updated_at.desc()).all()
    scores = [r.ats_score for r in resumes if r.ats_score is not None]
    by_status = dict(
        db.session.query(JobApplication.status, func.count(JobApplication.id))
        .filter_by(user_id=uid).group_by(JobApplication.status).all()
    )
    sessions = InterviewSession.query.filter_by(user_id=uid).all()
    return jsonify(
        resumes=len(resumes),
        avg_score=round(sum(scores) / len(scores)) if scores else None,
        applications=sum(by_status.values()),
        by_status=by_status,
        interviews=len(sessions),
        best_interview=max((s.score for s in sessions), default=None),
        recent_resumes=[r.to_dict() for r in resumes[:5]],
    )


@bp.route("/api/profile", methods=["GET", "PUT"])
@login_required
def profile():
    user = db.session.get(User, session["user_id"])
    if request.method == "GET":
        return jsonify(user=user.to_dict())
    data = request.get_json(silent=True) or {}
    name = (data.get("full_name") or "").strip()
    if not name:
        return jsonify(error="Name cannot be empty."), 400
    user.full_name = name[:120]
    user.phone = (data.get("phone") or "")[:40]
    user.location = (data.get("location") or "")[:120]
    user.target_role = (data.get("target_role") or "")[:120]
    user.skills = ", ".join(s.strip() for s in (data.get("skills") or "").split(",") if s.strip())[:2000]
    db.session.commit()
    session["user_name"] = user.full_name
    return jsonify(user=user.to_dict())
