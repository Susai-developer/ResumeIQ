from flask import Blueprint, jsonify, render_template, request

from ..services import skill_service
from ..utils.decorators import login_required

bp = Blueprint("roadmap", __name__)


@bp.route("/roadmap")
@login_required
def roadmap_page():
    return render_template("career/learning_roadmap.html", active="roadmap", page_title="Learning Roadmap",
                           roles=skill_service.roles())


@bp.post("/api/roadmap")
@login_required
def build():
    d = request.get_json(silent=True) or {}
    skills = [s for s in (d.get("skills") or "").split(",") if s.strip()]
    result = skill_service.roadmap(d.get("role", ""), skills)
    if result is None:
        return jsonify(error="Please choose a target role."), 400
    return jsonify(result)
