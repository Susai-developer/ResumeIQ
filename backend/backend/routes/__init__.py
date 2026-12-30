def register_blueprints(app):
    from .assistant import bp as assistant_bp
    from .auth import bp as auth_bp
    from .interview import bp as interview_bp
    from .jobs import bp as jobs_bp
    from .main import bp as main_bp
    from .resume import bp as resume_bp
    from .roadmap import bp as roadmap_bp
    from .settings import bp as settings_bp
    from .skills import bp as skills_bp

    for bp in (main_bp, auth_bp, resume_bp, jobs_bp, skills_bp, roadmap_bp, interview_bp, assistant_bp, settings_bp):
        app.register_blueprint(bp)
