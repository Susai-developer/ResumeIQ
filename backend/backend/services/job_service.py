import json
import re
import time
import urllib.parse
import urllib.request

from html import unescape
from html.parser import HTMLParser
from threading import Lock


# =========================================================
# JOB API CONFIGURATION
# =========================================================

REMOTIVE_API_URL = "https://remotive.com/api/remote-jobs"

ARBEITNOW_API_URL = "https://www.arbeitnow.com/api/job-board-api"

CACHE_DURATION = 8 * 60 * 60

_cache = {
    "jobs": [],
    "updated_at": 0
}

_cache_lock = Lock()


# =========================================================
# SKILL DATABASE
# =========================================================

KNOWN_SKILLS = [
    "Python", "Java", "JavaScript", "TypeScript",
    "C", "C++", "C#", "PHP", "Ruby",
    "Flask", "Django", "FastAPI", "Spring Boot",
    "React", "Angular", "Vue.js", "Node.js",
    "HTML", "CSS", "SQL", "MySQL", "PostgreSQL",
    "MongoDB", "Redis", "Docker", "Kubernetes",
    "AWS", "Azure", "Google Cloud",
    "Git", "GitHub", "REST API", "GraphQL",
    "Linux", "Bash", "CI/CD", "Terraform",
    "Pandas", "NumPy", "Scikit-learn",
    "Machine Learning", "Deep Learning",
    "Power BI", "Tableau", "Excel",
    "Figma", "UI/UX", "Testing",
    "Data Analysis", "Data Visualization",
    "Accounting", "Finance", "Marketing",
    "Sales", "Communication", "Management",
    "Human Resources", "Recruitment",
    "Customer Service", "Administration",
    "Project Management", "Business Analysis",
    "Teaching", "Research", "Healthcare",
    "Operations", "Supply Chain",
    "Digital Marketing", "SEO",
    "Content Writing", "Graphic Design",
    "Microsoft Office", "Word", "PowerPoint"
]


# =========================================================
# EDUCATION FIELD CLASSIFICATION
# =========================================================

EDUCATION_FIELDS = {
    "commerce": [
        "commerce",
        "accounting",
        "accounts",
        "finance",
        "banking",
        "taxation",
        "auditing",
        "business commerce"
    ],

    "science": [
        "science",
        "physics",
        "chemistry",
        "mathematics",
        "maths",
        "biology",
        "biotechnology",
        "microbiology",
        "zoology",
        "botany",
        "statistics",
        "environmental science"
    ],

    "arts": [
        "arts",
        "history",
        "english",
        "literature",
        "economics",
        "sociology",
        "psychology",
        "political science",
        "geography",
        "social work",
        "journalism"
    ],

    "management": [
        "management",
        "business administration",
        "business management",
        "human resources",
        "marketing",
        "operations management",
        "international business"
    ],

    "engineering": [
        "engineering",
        "computer science",
        "information technology",
        "mechanical engineering",
        "civil engineering",
        "electrical engineering",
        "electronics",
        "chemical engineering",
        "artificial intelligence",
        "data science"
    ],

    "education": [
        "education",
        "teaching",
        "teacher training",
        "pedagogy"
    ],

    "healthcare": [
        "healthcare",
        "nursing",
        "pharmacy",
        "medicine",
        "medical",
        "physiotherapy",
        "public health",
        "health science"
    ],

    "law": [
        "law",
        "legal studies",
        "corporate law"
    ],

    "agriculture": [
        "agriculture",
        "agricultural science",
        "horticulture",
        "forestry",
        "fisheries"
    ],

    "design": [
        "design",
        "graphic design",
        "fashion design",
        "interior design",
        "visual communication",
        "fine arts"
    ]
}


# =========================================================
# DEGREE KEYWORDS
# =========================================================

DEGREE_KEYWORDS = {
    "bachelor": [
        "bachelor",
        "b.a",
        "ba ",
        "b.sc",
        "bsc",
        "b.com",
        "bcom",
        "bba",
        "bca",
        "b.tech",
        "btech",
        "b.e",
        "be ",
        "llb",
        "b.pharm",
        "bpharm"
    ],

    "master": [
        "master",
        "m.a",
        "ma ",
        "m.sc",
        "msc",
        "m.com",
        "mcom",
        "mba",
        "mca",
        "m.tech",
        "mtech",
        "m.e",
        "me ",
        "llm",
        "mph",
        "m.pharm"
    ],

    "diploma": [
        "diploma",
        "polytechnic"
    ],

    "doctorate": [
        "phd",
        "doctorate",
        "doctoral"
    ]
}


# =========================================================
# JOB FIELD CLASSIFICATION
# =========================================================

JOB_FIELD_KEYWORDS = {
    "commerce": [
        "accountant",
        "accounting",
        "accounts executive",
        "finance",
        "financial analyst",
        "banking",
        "bank officer",
        "taxation",
        "auditor",
        "payroll",
        "bookkeeper",
        "accounts payable",
        "accounts receivable"
    ],

    "science": [
        "laboratory",
        "lab technician",
        "research assistant",
        "research scientist",
        "scientist",
        "quality control",
        "quality assurance",
        "biologist",
        "chemist",
        "microbiologist",
        "data analyst",
        "statistician"
    ],

    "arts": [
        "content writer",
        "writer",
        "editor",
        "journalist",
        "social worker",
        "research assistant",
        "communications",
        "public relations",
        "translator",
        "language specialist"
    ],

    "management": [
        "business analyst",
        "business development",
        "management trainee",
        "hr executive",
        "human resources",
        "recruiter",
        "recruitment",
        "marketing executive",
        "operations executive",
        "project coordinator",
        "sales executive"
    ],

    "engineering": [
        "engineer",
        "developer",
        "programmer",
        "software",
        "technician",
        "network administrator",
        "systems administrator",
        "mechanical",
        "electrical",
        "civil",
        "electronics",
        "data engineer"
    ],

    "education": [
        "teacher",
        "lecturer",
        "tutor",
        "educator",
        "academic coordinator",
        "education coordinator",
        "trainer"
    ],

    "healthcare": [
        "nurse",
        "pharmacist",
        "medical",
        "healthcare",
        "clinical",
        "physiotherapist",
        "health assistant",
        "medical laboratory"
    ],

    "law": [
        "legal",
        "lawyer",
        "legal assistant",
        "paralegal",
        "compliance officer"
    ],

    "agriculture": [
        "agriculture",
        "agricultural",
        "farm manager",
        "agronomist",
        "horticulture"
    ],

    "design": [
        "graphic designer",
        "designer",
        "ui designer",
        "ux designer",
        "visual designer",
        "fashion designer",
        "interior designer"
    ]
}


# =========================================================
# TEXT HELPERS
# =========================================================

def clean_text(value):
    if value is None:
        return ""

    if isinstance(value, (list, tuple, set)):
        return " ".join(
            clean_text(item) for item in value
        )

    if isinstance(value, dict):
        return " ".join(
            clean_text(item)
            for item in value.values()
        )

    value = unescape(str(value))

    value = re.sub(
        r"<[^>]+>",
        " ",
        value
    )

    value = re.sub(
        r"\s+",
        " ",
        value
    )

    return value.strip()


def contains_phrase(text, phrase):
    text = clean_text(text).lower()
    phrase = clean_text(phrase).lower()

    if not text or not phrase:
        return False

    pattern = (
        r"(?<![a-z0-9])"
        + re.escape(phrase)
        + r"(?![a-z0-9])"
    )

    return bool(re.search(pattern, text))


def normalize_list(value):
    if value is None:
        return []

    if isinstance(value, str):
        return [
            item.strip()
            for item in re.split(r"[,;\n]", value)
            if item.strip()
        ]

    if isinstance(value, dict):
        return [
            clean_text(item)
            for item in value.values()
            if clean_text(item)
        ]

    if isinstance(value, (list, tuple, set)):
        return [
            clean_text(item)
            for item in value
            if clean_text(item)
        ]

    return []


# =========================================================
# SKILL EXTRACTION
# =========================================================

def extract_skills(text):

    text = clean_text(text).lower()

    found = []

    for skill in KNOWN_SKILLS:

        if contains_phrase(text, skill):
            found.append(skill)

    return found


# =========================================================
# APPLICATION LINK EXTRACTION
# =========================================================

class JobLinkParser(HTMLParser):

    def __init__(self):
        super().__init__()

        self.links = []
        self.current_link = None

    def handle_starttag(self, tag, attrs):

        if tag.lower() != "a":
            return

        attributes = dict(attrs)

        href = attributes.get("href", "")

        if not href:
            return

        self.current_link = {
            "url": unescape(href.strip()),
            "text": ""
        }

    def handle_data(self, data):

        if self.current_link is not None:
            self.current_link["text"] += data

    def handle_endtag(self, tag):

        if tag.lower() == "a" and self.current_link:

            self.links.append(self.current_link)

            self.current_link = None


def valid_https_url(value):

    if not value:
        return ""

    try:

        value = str(value).strip()

        parsed = urllib.parse.urlparse(value)

        if parsed.scheme != "https":
            return ""

        if not parsed.hostname:
            return ""

        if parsed.username or parsed.password:
            return ""

        return value

    except Exception:
        return ""


def extract_application_url(job):

    direct_fields = [
        "application_url",
        "apply_url",
        "application_link"
    ]

    for field in direct_fields:

        direct_url = valid_https_url(
            job.get(field, "")
        )

        if direct_url:
            return direct_url

    description = job.get("description", "")

    parser = JobLinkParser()

    try:
        parser.feed(str(description))

    except Exception:
        return ""

    provider_url = job.get("url", "")

    provider_host = ""

    try:

        provider_host = (
            urllib.parse.urlparse(
                provider_url
            ).hostname or ""
        ).lower()

    except Exception:
        pass

    application_words = (
        "apply",
        "application",
        "apply now",
        "careers",
        "submit application"
    )

    for link in parser.links:

        url = valid_https_url(link["url"])

        if not url:
            continue

        link_text = link["text"].lower().strip()

        if not any(
            word in link_text
            for word in application_words
        ):
            continue

        try:

            link_host = (
                urllib.parse.urlparse(url).hostname or ""
            ).lower()

        except Exception:
            continue

        if link_host == provider_host:
            continue

        return url

    return ""


# =========================================================
# FETCH REMOTIVE JOBS
# =========================================================

def fetch_remotive_jobs():

    try:

        params = urllib.parse.urlencode({
            "limit": 100
        })

        url = f"{REMOTIVE_API_URL}?{params}"

        request = urllib.request.Request(
            url,
            headers={
                "User-Agent": "ResumeIQ Job Recommendation Platform"
            }
        )

        with urllib.request.urlopen(
            request,
            timeout=20
        ) as response:

            data = json.loads(
                response.read().decode("utf-8")
            )

        jobs = data.get("jobs", [])

        for job in jobs:
            job["_resumeiq_source"] = "Remotive"

        print(
            f"Remotive: {len(jobs)} jobs fetched."
        )

        return jobs

    except Exception as error:

        print(f"Remotive API Error: {error}")

        return []


# =========================================================
# FETCH ARBEITNOW JOBS
# =========================================================

def fetch_arbeitnow_jobs():

    jobs = []

    try:

        # Fetch the first two available pages.
        for page in range(1, 3):

            params = urllib.parse.urlencode({
                "page": page
            })

            url = f"{ARBEITNOW_API_URL}?{params}"

            request = urllib.request.Request(
                url,
                headers={
                    "User-Agent": "ResumeIQ Job Recommendation Platform"
                }
            )

            with urllib.request.urlopen(
                request,
                timeout=20
            ) as response:

                data = json.loads(
                    response.read().decode("utf-8")
                )

            page_jobs = data.get("data", [])

            if not isinstance(page_jobs, list):
                break

            for job in page_jobs:

                job["_resumeiq_source"] = "Arbeitnow"

                jobs.append(job)

            if not page_jobs:
                break

        print(
            f"Arbeitnow: {len(jobs)} jobs fetched."
        )

        return jobs

    except Exception as error:

        print(f"Arbeitnow API Error: {error}")

        return jobs


# =========================================================
# FETCH AND COMBINE JOBS
# =========================================================

def fetch_jobs(force_refresh=False):

    with _cache_lock:

        current_time = time.time()

        cache_valid = (
            _cache["jobs"]
            and current_time - _cache["updated_at"] < CACHE_DURATION
        )

        if cache_valid and not force_refresh:
            return _cache["jobs"]

        combined_jobs = []

        remotive_jobs = fetch_remotive_jobs()

        arbeitnow_jobs = fetch_arbeitnow_jobs()

        combined_jobs.extend(remotive_jobs)
        combined_jobs.extend(arbeitnow_jobs)

        if combined_jobs:

            _cache["jobs"] = combined_jobs

            _cache["updated_at"] = current_time

            return combined_jobs

        return _cache["jobs"]


# =========================================================
# NORMALIZE JOB INFORMATION
# =========================================================

def normalize_job(job):

    source = job.get(
        "_resumeiq_source",
        "Remotive"
    )

    raw_description = job.get(
        "description",
        ""
    )

    description = clean_text(raw_description)

    tags = job.get("tags", [])

    if not isinstance(tags, list):
        tags = []

    required_skills = set(
        str(tag).strip()
        for tag in tags
        if str(tag).strip()
    )

    required_skills.update(
        extract_skills(description)
    )

    required_skills = sorted(
        required_skills,
        key=str.lower
    )

    provider_url = valid_https_url(
        job.get("url", "")
    )

    company_application_url = extract_application_url(
        job
    )

    if source == "Arbeitnow":

        location = job.get(
            "location",
            "Not specified"
        )

        if job.get("remote"):

            if location and location != "Not specified":
                location = f"{location} (Remote)"

            else:
                location = "Remote"

        salary = job.get(
            "salary",
            "Not specified"
        )

        level = "Not specified"

        company = job.get(
            "company_name",
            "Unknown Company"
        )

        publication_date = job.get(
            "created_at",
            ""
        )

        company_logo = ""

    else:

        location = job.get(
            "candidate_required_location",
            "Remote"
        )

        salary = job.get(
            "salary",
            "Not specified"
        )

        level = job.get(
            "seniority",
            "Not specified"
        )

        company = job.get(
            "company_name",
            "Unknown Company"
        )

        publication_date = job.get(
            "publication_date",
            ""
        )

        company_logo = job.get(
            "company_logo",
            ""
        )

    return {
        "title": job.get("title", ""),

        "org": company,

        "role": job.get("title", ""),

        "level": level,

        "skills": required_skills,

        "location": location,

        "salary": salary,

        "description": description,

        "url": provider_url,

        "provider_url": provider_url,

        "company_application_url": company_application_url,

        "company_logo": company_logo,

        "publication_date": publication_date,

        "source": source
    }


# =========================================================
# REMOVE DUPLICATE JOBS
# =========================================================

def remove_duplicate_jobs(jobs):

    unique_jobs = []

    seen = set()

    for job in jobs:

        title = re.sub(
            r"\s+",
            " ",
            job.get("title", "").lower()
        ).strip()

        company = re.sub(
            r"\s+",
            " ",
            job.get("org", "").lower()
        ).strip()

        key = (title, company)

        if not title or key in seen:
            continue

        seen.add(key)

        unique_jobs.append(job)

    return unique_jobs


# =========================================================
# EDUCATION DATA HELPERS
# =========================================================

def education_to_text(education):

    if not education:
        return ""

    if isinstance(education, str):
        return education.strip()

    if isinstance(education, dict):

        values = []

        for key in (
            "degree",
            "qualification",
            "field",
            "field_of_study",
            "specialization",
            "course",
            "school",
            "institution"
        ):

            value = education.get(key)

            if value:
                values.append(clean_text(value))

        return " ".join(values)

    if isinstance(education, (list, tuple)):

        values = []

        for item in education:

            item_text = education_to_text(item)

            if item_text:
                values.append(item_text)

        return " ".join(values)

    return ""


def detect_education_fields(education_text):

    text = clean_text(education_text).lower()

    detected = []

    for field, keywords in EDUCATION_FIELDS.items():

        if any(
            contains_phrase(text, keyword)
            for keyword in keywords
        ):
            detected.append(field)

    return detected


def detect_degree_level(education_text):

    text = clean_text(education_text).lower()

    for level, keywords in DEGREE_KEYWORDS.items():

        if any(
            contains_phrase(text, keyword)
            for keyword in keywords
        ):
            return level

    return ""


def detect_job_fields(job_text):

    text = clean_text(job_text).lower()

    detected = []

    for field, keywords in JOB_FIELD_KEYWORDS.items():

        if any(
            contains_phrase(text, keyword)
            for keyword in keywords
        ):
            detected.append(field)

    return detected


# =========================================================
# EXPERIENCE MATCHING
# =========================================================

def extract_years(value):

    text = clean_text(value).lower()

    if not text:
        return None

    patterns = [
        r"(\d+)\s*\+?\s*(?:years|year|yrs|yr)",
        r"(\d+)\s*-\s*(\d+)\s*(?:years|year|yrs|yr)"
    ]

    for pattern in patterns:

        match = re.search(pattern, text)

        if match:

            try:

                if len(match.groups()) == 2:
                    return int(match.group(1))

                return int(match.group(1))

            except (ValueError, TypeError):
                continue

    if "fresher" in text or "entry level" in text:
        return 0

    if "no experience" in text:
        return 0

    return None


def experience_match(user_experience, job_text):

    user_years = extract_years(user_experience)

    if user_years is None:
        return None

    job_text = clean_text(job_text).lower()

    required_years = extract_years(job_text)

    if required_years is not None:

        if user_years >= required_years:
            return 100

        if required_years == 0:
            return 100

        return round(
            (user_years / required_years) * 100
        )

    entry_level_terms = [
        "entry level",
        "entry-level",
        "fresher",
        "graduate",
        "junior",
        "internship",
        "intern"
    ]

    senior_terms = [
        "senior",
        "lead",
        "principal",
        "director",
        "head of"
    ]

    if user_years == 0:

        if any(
            term in job_text
            for term in senior_terms
        ):
            return 0

        if any(
            term in job_text
            for term in entry_level_terms
        ):
            return 100

        return None

    if any(
        term in job_text
        for term in senior_terms
    ) and user_years < 5:
        return 30

    return None


# =========================================================
# EDUCATION MATCHING
# =========================================================

def education_match(education, job):

    education_text = education_to_text(education)

    if not education_text:
        return None

    job_text = " ".join([
        clean_text(job.get("title", "")),
        clean_text(job.get("description", "")),
        clean_text(job.get("level", ""))
    ]).lower()

    if not job_text:
        return None

    user_fields = detect_education_fields(
        education_text
    )

    job_fields = detect_job_fields(
        job_text
    )

    user_degree = detect_degree_level(
        education_text
    )

    job_degree = detect_degree_level(
        job_text
    )

    # A field match is only counted when a job's
    # title or description clearly indicates a field.

    if user_fields and job_fields:

        if set(user_fields).intersection(job_fields):
            return 100

        return 0

    # Compare degree levels only when the job
    # explicitly mentions a qualification.

    if user_degree and job_degree:

        degree_order = {
            "diploma": 1,
            "bachelor": 2,
            "master": 3,
            "doctorate": 4
        }

        user_level = degree_order.get(
            user_degree,
            0
        )

        job_level = degree_order.get(
            job_degree,
            0
        )

        if user_level >= job_level:
            return 100

        return 40

    # If the listing does not provide education
    # requirements, do not assume the candidate
    # is unqualified.

    return None


# =========================================================
# JOB TITLE MATCHING
# =========================================================

def role_match(target_role, job):

    target_role = clean_text(target_role).lower()

    if not target_role:
        return None

    job_title = clean_text(
        job.get("title", "")
    ).lower()

    job_description = clean_text(
        job.get("description", "")
    ).lower()

    if not job_title:
        return None

    if target_role == job_title:
        return 100

    if target_role in job_title:
        return 100

    if job_title in target_role:
        return 90

    target_words = {
        word
        for word in re.findall(
            r"[a-z0-9]+",
            target_role
        )
        if len(word) > 2
    }

    title_words = {
        word
        for word in re.findall(
            r"[a-z0-9]+",
            job_title
        )
        if len(word) > 2
    }

    if not target_words:
        return None

    overlap = target_words.intersection(
        title_words
    )

    if overlap:

        return round(
            len(overlap) / len(target_words) * 100
        )

    # A role mentioned only in the description
    # receives a lower relevance score.

    if target_role in job_description:
        return 65

    return 0


# =========================================================
# CALCULATE JOB MATCH
# =========================================================

def calculate_match(
    user_skills,
    job_skills,
    target_role="",
    education=None,
    experience=None,
    job=None
):

    job = job or {}

    user_skills = normalize_list(user_skills)

    job_skills = normalize_list(job_skills)

    have = {
        str(skill).lower().strip()
        for skill in user_skills
    }

    required = {
        str(skill).lower().strip()
        for skill in job_skills
    }

    matched = [
        skill
        for skill in job_skills
        if skill.lower().strip() in have
    ]

    missing = [
        skill
        for skill in job_skills
        if skill.lower().strip() not in have
    ]

    # Skills only count when the listing has
    # identifiable skills.

    skill_score = None

    if required:

        skill_score = round(
            len(matched) / len(required) * 100
        )

    # Calculate role relevance.

    title_score = role_match(
        target_role,
        job
    )

    # Calculate education relevance.

    education_score = education_match(
        education,
        job
    )

    # Calculate experience relevance.

    job_text = " ".join([
        clean_text(job.get("title", "")),
        clean_text(job.get("description", "")),
        clean_text(job.get("level", ""))
    ])

    experience_score = experience_match(
        experience,
        job_text
    )

    # Weighted matching.
    #
    # Role:       30%
    # Education:  30%
    # Skills:     25%
    # Experience: 15%
    #
    # Only available information contributes
    # to the final score.

    components = []

    if title_score is not None:

        components.append(
            (title_score, 30)
        )

    if education_score is not None:

        components.append(
            (education_score, 30)
        )

    if skill_score is not None:

        components.append(
            (skill_score, 25)
        )

    if experience_score is not None:

        components.append(
            (experience_score, 15)
        )

    if components:

        total_weight = sum(
            weight
            for score, weight in components
        )

        score = round(
            sum(
                value * weight
                for value, weight in components
            ) / total_weight
        )

    else:
        score = 0

    return score, matched, missing


# =========================================================
# RECOMMEND REAL JOBS
# =========================================================

def recommend(
    skills,
    target_role="",
    limit=8,
    education=None,
    experience=None
):

    jobs = fetch_jobs()

    results = []

    for raw_job in jobs:

        job = normalize_job(raw_job)

        if not job["provider_url"]:
            continue

        score, matched, missing = calculate_match(
            skills,
            job["skills"],
            target_role,
            education=education,
            experience=experience,
            job=job
        )

        job["match"] = score

        job["matched"] = matched

        job["missing"] = missing

        # Keep matching details available to the API.
        # Existing frontend fields remain unchanged.

        job["education_match"] = education_match(
            education,
            job
        )

        job["role_match"] = role_match(
            target_role,
            job
        )

        job["experience_match"] = experience_match(
            experience,
            " ".join([
                job.get("title", ""),
                job.get("description", ""),
                job.get("level", "")
            ])
        )

        results.append(job)

    results = remove_duplicate_jobs(results)

    results.sort(
        key=lambda item: (
            item["match"],
            bool(
                target_role
                and target_role.lower() in item["title"].lower()
            )
        ),
        reverse=True
    )

    return results[:limit]


# =========================================================
# API SOURCE INFORMATION
# =========================================================

def get_source_info():

    return {
        "name": "Remotive + Arbeitnow",

        "sources": [
            {
                "name": "Remotive",
                "url": "https://remotive.com/",
                "attribution": "Job listings provided by Remotive."
            },
            {
                "name": "Arbeitnow",
                "url": "https://www.arbeitnow.com/",
                "attribution": "Job listings provided by Arbeitnow."
            }
        ],

        "attribution": (
            "Job listings collected from Remotive "
            "and Arbeitnow."
        )
    }