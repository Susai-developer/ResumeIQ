from flask import Blueprint, jsonify, render_template, request, session

from ..extensions import db
from ..models import User
from ..utils.decorators import login_required

bp = Blueprint("settings", __name__)


@bp.route("/settings")
@login_required
def settings_page():
    return render_template("account/settings.html", active="settings", page_title="Settings")


@bp.post("/api/settings/password")
@login_required
def change_password():
    d = request.get_json(silent=True) or {}
    user = db.session.get(User, session["user_id"])
    if not user.check_password(d.get("current_password") or ""):
        return jsonify(error="Current password is incorrect."), 400
    new = d.get("new_password") or ""
    if len(new) < 8:
        return jsonify(error="New password must be at least 8 characters."), 400
    user.set_password(new)
    db.session.commit()
    return jsonify(ok=True)
