import re

GENERAL = [
    "Tell me about yourself and why you are interested in this role.",
    "Describe a challenging problem you solved and how you approached it.",
    "Tell me about a time you worked in a team and faced a disagreement.",
    "What is your biggest strength, and what are you working to improve?",
    "Where do you see your career in three years?",
]
ROLE_QUESTIONS = {
    "Python Developer": ["Explain the difference between a list and a tuple in Python.", "How do decorators work in Python?", "How would you design a REST API for a resume-upload service?", "What is the difference between a process and a thread, and how does the GIL affect Python?"],
    "Full Stack Developer": ["Walk me through what happens when a user submits a form on a web app.", "How do you manage state and authentication across frontend and backend?", "How would you optimize a slow database query?", "What is CORS and why does it exist?"],
    "Frontend Developer": ["Explain the CSS box model and how flexbox differs from grid.", "How do you make a page accessible?", "What causes unnecessary re-renders in React and how do you avoid them?", "How would you improve a slow page load?"],
    "Data Analyst": ["Explain the difference between INNER JOIN and LEFT JOIN.", "How do you handle missing or inconsistent data?", "Describe a time your analysis changed a decision.", "How would you present findings to a non-technical audience?"],
    "Data Scientist": ["Explain overfitting and how to prevent it.", "How do you choose between precision and recall?", "Describe how you would evaluate a classification model.", "When would you use a simpler model over a complex one?"],
    "DevOps Engineer": ["What is the difference between a container and a virtual machine?", "Describe a CI/CD pipeline you would build for a web app.", "How do you monitor a production service?", "How would you handle a failed deployment?"],
    "UI/UX Designer": ["Walk me through your design process on a recent project.", "How do you validate a design with real users?", "How do you balance business goals with user needs?", "How do you design for accessibility?"],
}
TIPS = [
    "Use the STAR method: Situation, Task, Action, Result.",
    "Keep answers to about two minutes and finish with the outcome.",
    "Quantify impact where you honestly can.",
    "Prepare two or three questions to ask the interviewer.",
    "Research the company's product and recent news before the interview.",
]


def questions_for(role):
    return {"general": GENERAL, "technical": ROLE_QUESTIONS.get(role, []), "tips": TIPS}


def heuristic_feedback(answer):
    words = len(answer.split())
    star = sum(1 for k in ["situation", "task", "action", "result", "because", "so that", "outcome"] if k in answer.lower())
    metrics = len(re.findall(r"\d+", answer))
    score = min(100, 25 + min(35, words // 3) + min(20, star * 5) + min(20, metrics * 7))
    tips = []
    if words < 40:
        tips.append("Your answer is brief. Add context, your specific actions and the result.")
    if star < 2:
        tips.append("Structure the answer with the STAR method.")
    if metrics == 0:
        tips.append("Include a measurable outcome if you can.")
    return {"score": score, "feedback": " ".join(tips) or "Clear and well-structured answer. Keep it concise."}
