import json

from flask import Blueprint, jsonify, render_template, request, session

from ..extensions import db
from ..models import InterviewSession
from ..services import ai_service, interview_service, skill_service
from ..utils.decorators import login_required

bp = Blueprint("interview", __name__)


@bp.route("/interview/prep")
@login_required
def prep_page():
    return render_template("interview/interview_preparation.html", active="prep", page_title="Interview Preparation",
                           roles=skill_service.roles())


@bp.route("/interview/mock")
@login_required
def mock_page():
    return render_template("interview/ai_mock_interview.html", active="mock", page_title="AI Mock Interview",
                           roles=skill_service.roles())


@bp.get("/api/interview/questions")
@login_required
def questions():
    return jsonify(interview_service.questions_for(request.args.get("role", "")))


@bp.post("/api/interview/evaluate")
@login_required
def evaluate():
    d = request.get_json(silent=True) or {}
    question, answer = (d.get("question") or "").strip(), (d.get("answer") or "").strip()
    if len(answer) < 5:
        return jsonify(error="Please type an answer first."), 400
    result = None
    if ai_service.is_configured():
        result = ai_service.generate_json(
            f"You are an interviewer for a {d.get('role', 'software')} role. Question: {question}\nCandidate answer: {answer[:3000]}\n"
            'Return JSON: {"score": integer 0-100, "feedback": "2-3 sentences of specific, constructive feedback"}'
        )
    if isinstance(result, dict) and isinstance(result.get("score"), (int, float)):
        result = {"score": max(0, min(100, int(result["score"]))), "feedback": str(result.get("feedback", "")), "ai_used": True}
    else:
        result = {**interview_service.heuristic_feedback(answer), "ai_used": False}
    return jsonify(result)


@bp.post("/api/interview/finish")
@login_required
def finish():
    d = request.get_json(silent=True) or {}
    items = d.get("transcript") if isinstance(d.get("transcript"), list) else []
    scores = [int(i.get("score", 0)) for i in items if isinstance(i, dict)]
    avg = round(sum(scores) / len(scores)) if scores else 0
    row = InterviewSession(user_id=session["user_id"], role=(d.get("role") or "General")[:120], score=avg,
                           transcript=json.dumps(items)[:60000])
    db.session.add(row)
    db.session.commit()
    return jsonify(session=row.to_dict()), 201
