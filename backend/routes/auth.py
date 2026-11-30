
from flask import Blueprint, request, jsonify, session
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime

from backend.extensions import db
from backend.models import User

auth_bp = Blueprint("auth", __name__)


# USER SIGNUP
@auth_bp.route("/signup", methods=["POST"])
def signup():

    data = request.get_json(silent=True) or {}

    full_name = data.get("full_name", "").strip()
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not full_name or not email or not password:
        return jsonify({
            "message": "All fields are required"
        }), 400

    if len(password) < 8:
        return jsonify({
            "message": "Password must contain at least 8 characters"
        }), 400

    existing_user = User.query.filter_by(email=email).first()

    if existing_user:
        return jsonify({
            "message": "Email already registered"
        }), 409

    hashed_password = generate_password_hash(password)

    new_user = User(
        full_name=full_name,
        email=email,
        password_hash=hashed_password,
        created_at=datetime.utcnow()
    )

    try:
        db.session.add(new_user)
        db.session.commit()

        return jsonify({
            "message": "Account created successfully!"
        }), 201

    except Exception:
        db.session.rollback()
        return jsonify({
            "message": "Unable to create account"
        }), 500


# USER LOGIN
@auth_bp.route("/login", methods=["POST"])
def login():

    data = request.get_json(silent=True) or {}

    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    user = User.query.filter_by(email=email).first()

    if not user or not check_password_hash(
        user.password_hash, password
    ):
        return jsonify({
            "message": "Invalid email or password"
        }), 401

    session.clear()
    session["user_id"] = user.id

    return jsonify({
        "message": "Login successful!",
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email
        }
    })


# CHECK LOGIN STATUS
@auth_bp.route("/me", methods=["GET"])
def current_user():

    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "message": "Please login first"
        }), 401

    user = db.session.get(User, user_id)

    if not user:
        session.clear()
        return jsonify({
            "message": "User not found"
        }), 404

    return jsonify({
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email
    })


# USER LOGOUT
@auth_bp.route("/logout", methods=["POST"])
def logout():

    session.clear()

    return jsonify({
        "message": "Logout successful!"
    })
