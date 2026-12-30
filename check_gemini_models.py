import os
import json
import urllib.request
from dotenv import load_dotenv

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    print("Gemini API key not found in .env")
    raise SystemExit

url = "https://generativelanguage.googleapis.com/v1beta/models"

request = urllib.request.Request(
    url,
    headers={"x-goog-api-key": api_key}
)

try:
    with urllib.request.urlopen(request, timeout=30) as response:
        data = json.load(response)

    print("\nModels supporting generateContent:\n")

    for model in data.get("models", []):
        if "generateContent" in model.get("supportedGenerationMethods", []):
            print(model["name"])

except Exception as error:
    print("Error:", error)