ROLE_SKILLS = {
    "Python Developer": ["Python", "Flask", "Django", "SQL", "REST APIs", "Git", "Testing", "Docker", "Linux"],
    "Full Stack Developer": ["HTML", "CSS", "JavaScript", "React", "Node.js", "SQL", "REST APIs", "Git", "Docker"],
    "Frontend Developer": ["HTML", "CSS", "JavaScript", "React", "TypeScript", "Responsive Design", "Git", "Testing", "Accessibility"],
    "Data Analyst": ["SQL", "Excel", "Python", "Pandas", "Data Visualization", "Statistics", "Power BI", "Tableau"],
    "Data Scientist": ["Python", "Statistics", "Machine Learning", "Pandas", "NumPy", "SQL", "Scikit-learn", "Deep Learning", "Data Visualization"],
    "DevOps Engineer": ["Linux", "Docker", "Kubernetes", "CI/CD", "Git", "AWS", "Terraform", "Monitoring", "Bash"],
    "UI/UX Designer": ["Figma", "User Research", "Wireframing", "Prototyping", "Design Systems", "Accessibility", "Usability Testing"],
}


def roles():
    return sorted(ROLE_SKILLS)


def _norm(s):
    return s.strip().lower()


def skill_gap(role, skills):
    required = ROLE_SKILLS.get(role)
    if required is None:
        return None
    skills = [s.strip() for s in skills if s.strip()]
    have = {_norm(s) for s in skills}
    matched = [s for s in required if _norm(s) in have]
    missing = [s for s in required if _norm(s) not in have]
    extra = [s for s in skills if _norm(s) not in {_norm(r) for r in required}]
    return {
        "role": role,
        "required": required,
        "matched": matched,
        "missing": missing,
        "extra": extra,
        "readiness": round(100 * len(matched) / len(required)),
    }


def roadmap(role, skills):
    gap = skill_gap(role, skills)
    if gap is None:
        return None
    missing = gap["missing"]
    phases = []
    for i in range(0, len(missing), 3):
        group = missing[i:i + 3]
        phases.append({
            "title": f"Phase {len(phases) + 1}: {', '.join(group)}",
            "weeks": 2 * len(group),
            "tasks": [t for s in group for t in (f"Learn the fundamentals of {s}", f"Build a small project that uses {s}")],
        })
    if phases:
        phases.append({
            "title": f"Final phase: Portfolio and applications for {role}",
            "weeks": 2,
            "tasks": ["Combine your projects into one portfolio piece", "Update your resume and run it through the Analyzer",
                      "Practice with the AI Mock Interview"],
        })
    return {"role": role, "readiness": gap["readiness"], "missing": missing, "phases": phases}
