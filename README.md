# ResumeIQ: Build • Analyze • Grow

Flask + MySQL + Gemini career platform, with an Android app wrapper.

## 1. Run the website

```bash
python -m venv venv
venv\Scripts\activate          # Windows   (Mac/Linux: source venv/bin/activate)
pip install -r requirements.txt
copy .env.example .env         # Mac/Linux: cp .env.example .env   then edit .env
python run.py
```

Open http://localhost:5000.

MySQL: create the database once (`CREATE DATABASE resumeiq_db CHARACTER SET utf8mb4;`) and put your
credentials in `.env`. On first start the app creates any **missing** tables (`users`, `resumes`,
`job_applications`, `interview_sessions`). It never alters or drops existing tables.

**If `resumeiq_db` already has a `users` table from an older version**, compare it with
`backend/models/user.py` before running (columns: id, full_name, email, password_hash, phone, location,
target_role, skills, created_at). If they differ, tell me your `SHOW CREATE TABLE users;` output and I'll write a safe migration.
Old password hashes only work if they were made with Werkzeug's `generate_password_hash`.

AI features (summary writer, resume feedback, assistant, mock-interview scoring) turn on when
`GEMINI_API_KEY` is set in `.env`. The key stays on the server. Without it, the app still works using
rule-based scoring and clearly says AI is off.

## 2. Android app

The Android app is a native shell (`android/`) that loads your deployed website, supports PDF/DOCX
upload through the Android file picker, the back button, and an offline screen.

**Quick test on the emulator**
1. Run `python run.py` on your PC.
2. Open the `android/` folder in Android Studio (it will download Gradle and generate the wrapper).
3. Press Run. Debug builds load `http://10.0.2.2:5000` (your PC, as seen by the emulator).
   For a real phone on the same Wi-Fi set `RESUMEIQ_DEBUG_URL=http://<your-PC-LAN-IP>:5000` in `android/gradle.properties`
   and start Flask with host 0.0.0.0 (already the default in `run.py`).

**Release APK/AAB**
1. Deploy the Flask app on a server with **HTTPS** (e.g. gunicorn behind nginx, or a PaaS) and set `SESSION_COOKIE_SECURE=1`.
2. Set `RESUMEIQ_RELEASE_URL=https://your-domain` in `android/gradle.properties`.
3. In Android Studio: Build → Generate Signed Bundle / APK.
4. Remove the `10.0.2.2` / `localhost` entries from `res/xml/network_security_config.xml` for production.

The website is also an installable PWA (manifest + service worker), so on HTTPS Chrome offers "Add to Home screen".

## 3. Project layout

```
backend/   app.py (factory), config.py, extensions.py, models/, routes/, services/, utils/, uploads/
frontend/  templates/ (base.html + partials, one folder per module), static/ (css, js, images, icons)
android/   Kotlin WebView app
run.py     entry point
```

## 4. Known limits (not built yet)

- Job Recommendations use a built-in sample catalog, not a live job-board feed.
- Notification alerts and email preferences are placeholders (marked Pending in the UI).
- Scanned/image-only PDFs are rejected (no OCR).
- "Print / Save as PDF" in the builder uses the browser's print dialog; it does not work inside the Android app.
- No password-reset email flow, login rate limiting or CSRF tokens yet. Session cookies use SameSite=Lax.
- Not tested against a live MySQL server or the Gemini API in the build environment.
