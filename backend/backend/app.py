import os

from flask import Flask, jsonify, send_from_directory, session

from .config import Config
from .extensions import cors, db


def create_app():
    app = Flask(
        __name__,
        template_folder=Config.TEMPLATE_FOLDER,
        static_folder=Config.STATIC_FOLDER,
        static_url_path="/static",
    )
    app.config.from_object(Config)
    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)

    db.init_app(app)
    cors.init_app(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"] or []}},
        supports_credentials=True,
    )

    from . import models  # noqa: F401  (registers tables)
    from .routes import register_blueprints

    register_blueprints(app)

    with app.app_context():
        # create_all only creates MISSING tables. It never alters existing ones.
        db.create_all()

    @app.context_processor
    def inject_user():
        return {"current_user_name": session.get("user_name", ""), "ai_ready": bool(app.config["GEMINI_API_KEY"])}

    @app.route("/manifest.webmanifest")
    def manifest():
        return send_from_directory(app.static_folder, "manifest.webmanifest", mimetype="application/manifest+json")

    @app.route("/sw.js")
    def service_worker():
        resp = send_from_directory(app.static_folder, "sw.js", mimetype="application/javascript")
        resp.headers["Cache-Control"] = "no-cache"
        return resp

    @app.errorhandler(413)
    def too_large(_):
        return jsonify(error="File is too large. Maximum size is 5 MB."), 413

    @app.errorhandler(404)
    def not_found(_):
        from flask import request, render_template

        if request.path.startswith("/api/"):
            return jsonify(error="Not found"), 404
        return render_template("index.html"), 404

    return app
