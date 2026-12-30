import re

from flask import Blueprint, jsonify, redirect, render_template, request, session, url_for

from ..extensions import db
from ..models import User

bp = Blueprint("auth", __name__)
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


@bp.route("/login")
def login_page():
    if session.get("user_id"):
        return redirect(url_for("main.dashboard"))
    return render_template("login.html")


@bp.route("/signup")
def signup_page():
    if session.get("user_id"):
        return redirect(url_for("main.dashboard"))
    return render_template("signup.html")


@bp.route("/logout")
def logout_page():
    session.clear()
    return redirect(url_for("main.index"))


@bp.post("/api/auth/signup")
def signup():
    data = request.get_json(silent=True) or {}
    name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    if not name or len(name) > 120:
        return jsonify(error="Please enter your full name."), 400
    if not EMAIL_RE.match(email):
        return jsonify(error="Please enter a valid email address."), 400
    if len(password) < 8:
        return jsonify(error="Password must be at least 8 characters."), 400
    if User.query.filter_by(email=email).first():
        return jsonify(error="An account with this email already exists."), 409
    user = User(full_name=name, email=email)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()
    session.clear()
    session["user_id"], session["user_name"] = user.id, user.full_name
    return jsonify(user=user.to_dict(), redirect=url_for("main.dashboard")), 201


@bp.post("/api/auth/login")
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(data.get("password") or ""):
        return jsonify(error="Incorrect email or password."), 401
    session.clear()
    session["user_id"], session["user_name"] = user.id, user.full_name
    return jsonify(user=user.to_dict(), redirect=url_for("main.dashboard"))


@bp.post("/api/auth/logout")
def logout():
    session.clear()
    return jsonify(ok=True, redirect=url_for("main.index"))


@bp.get("/api/auth/me")
def me():
    if not session.get("user_id"):
        return jsonify(error="Authentication required"), 401
    user = db.session.get(User, session["user_id"])
    if not user:
        session.clear()
        return jsonify(error="Authentication required"), 401
    return jsonify(user=user.to_dict())
