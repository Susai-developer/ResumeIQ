"""Google Gemini access. The API key stays on the server and is never sent to the browser."""

import json
import time
import re
import urllib.request
import urllib.error

from flask import current_app

ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"


def is_configured():
    return bool(current_app.config.get("GEMINI_API_KEY"))


def _call(contents, system=None, timeout=60):
    key = current_app.config.get("GEMINI_API_KEY")

    if not key:
        return None

    body = {"contents": contents}

    if system:
        body["systemInstruction"] = {
            "parts": [{"text": system}]
        }

    req = urllib.request.Request(
        ENDPOINT.format(model=current_app.config["GEMINI_MODEL"]),
        data=json.dumps(body).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": key,
        },
    )

    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                data = json.load(resp)

            return data["candidates"][0]["content"]["parts"][0]["text"]

        except urllib.error.HTTPError as exc:
            error_body = exc.read().decode("utf-8", errors="replace")

            if exc.code in (429, 500, 502, 503, 504) and attempt < 2:
                current_app.logger.warning(
                    "Gemini temporary error %s. Retrying...",
                    exc.code
                )
                time.sleep(2 ** (attempt + 1))
                continue

            current_app.logger.error(
                "Gemini HTTP error: status=%s, details=%s",
                exc.code,
                error_body[:1000]
            )
            return None

        except Exception as exc:
            current_app.logger.error(
                "Gemini connection failed: %s",
                type(exc).__name__
            )
            return None

    return None


def generate(prompt, system=None):
    return _call(
        [{"role": "user", "parts": [{"text": prompt}]}],
        system
    )


def generate_json(prompt, system=None):
    text = generate(
        prompt + "\n\nRespond with valid JSON only, no markdown fences.",
        system
    )

    if not text:
        return None

    text = re.sub(
        r"^```(?:json)?|```$",
        "",
        text.strip(),
        flags=re.M
    ).strip()

    try:
        return json.loads(text)

    except ValueError:
        return None


def chat(history, message, system=None):
    contents = []

    for turn in history[-12:]:
        role = "user" if turn.get("role") == "user" else "model"

        contents.append({
            "role": role,
            "parts": [{
                "text": str(turn.get("text", ""))[:2000]
            }]
        })

    contents.append({
        "role": "user",
        "parts": [{
            "text": message[:2000]
        }]
    })

    return _call(contents, system)