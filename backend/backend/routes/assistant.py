from flask import Blueprint, jsonify, render_template, request

from ..services import ai_service
from ..utils.decorators import login_required

bp = Blueprint("assistant", __name__)

SYSTEM = ("You are ResumeIQ's career assistant. Give concise, practical, honest advice on resumes, job search, "
          "skills, interviews and career growth. Never invent facts about the user. Keep replies under 200 words.")


@bp.route("/assistant")
@login_required
def assistant_page():
    return render_template(
        "assistant/ai_assistant.html",
        active="assistant",
        page_title="AI Career Assistant",
        ai_ready=ai_service.is_configured()
    )


@bp.post("/api/assistant/chat")
@login_required
def chat():
    if not ai_service.is_configured():
        return jsonify(error="The AI assistant is not configured yet. Add GEMINI_API_KEY to the server .env file."), 503
    d = request.get_json(silent=True) or {}
    message = (d.get("message") or "").strip()
    if not message:
        return jsonify(error="Please type a message."), 400
    reply = ai_service.chat(d.get("history") or [], message, SYSTEM)
    if not reply:
        return jsonify(error="The AI service did not respond. Please try again."), 502
    return jsonify(reply=reply.strip())
