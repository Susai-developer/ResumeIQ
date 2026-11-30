
from flask import Flask, jsonify
from sqlalchemy import text

from backend.config import Config
from backend.extensions import db
from backend.models import User
from flask_cors import CORS
from backend.routes.auth import auth_bp

# Create Flask application
app = Flask(__name__)
CORS(
    app,
    origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "http://127.0.0.1:5501"
    ],
    supports_credentials=True
)
app.config.from_object(Config)

# Initialize database
db.init_app(app)

# Register authentication routes
app.register_blueprint(auth_bp, url_prefix="/api/auth")


@app.route("/")
def home():
    return jsonify({
        "message": "Welcome to ResumeIQ!",
        "status": "Backend is running"
    })


@app.route("/test-db")
def test_db():
    try:
        db.session.execute(text("SELECT 1"))
        return jsonify({
            "message": "MySQL connection successful!",
            "database": "resumeiq_db"
        })
    except Exception as error:
        db.session.rollback()
        return jsonify({
            "message": "Database connection failed",
            "error": str(error)
        }), 500


@app.route("/create-tables")
def create_tables():
    try:
        db.create_all()
        return jsonify({
            "message": "ResumeIQ database tables created successfully!"
        })
    except Exception as error:
        db.session.rollback()
        return jsonify({
            "message": "Table creation failed",
            "error": str(error)
        }), 500


if __name__ == "__main__":
    app.run(debug=True)
