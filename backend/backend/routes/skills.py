from flask import Blueprint, jsonify, render_template, request

from ..services import skill_service
from ..utils.decorators import login_required

bp = Blueprint("skills", __name__)


@bp.route("/skills")
@login_required
def gap_page():
    return render_template("career/skill_gap_analysis.html", active="skills", page_title="Skill Gap Analysis",
                           roles=skill_service.roles())


@bp.post("/api/skills/gap")
@login_required
def gap():
    d = request.get_json(silent=True) or {}
    skills = [s for s in (d.get("skills") or "").split(",") if s.strip()]
    result = skill_service.skill_gap(d.get("role", ""), skills)
    if result is None:
        return jsonify(error="Please choose a target role."), 400
    return jsonify(result)
