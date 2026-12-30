import os
import uuid

from flask import current_app

MAGIC = {"pdf": b"%PDF", "docx": b"PK"}


def validate_and_save(file_storage):
    """Return (stored_path, extension, error). Validates extension, size and file signature."""
    if not file_storage or not file_storage.filename:
        return None, None, "No file selected."
    name = file_storage.filename
    ext = name.rsplit(".", 1)[-1].lower() if "." in name else ""
    if ext not in current_app.config["ALLOWED_EXTENSIONS"]:
        return None, None, "Only PDF and DOCX files are allowed."
    head = file_storage.stream.read(8)
    file_storage.stream.seek(0)
    if not head.startswith(MAGIC[ext]):
        return None, None, "File content does not match its extension."
    stored = f"{uuid.uuid4().hex}.{ext}"
    path = os.path.join(current_app.config["UPLOAD_FOLDER"], stored)
    file_storage.save(path)
    if os.path.getsize(path) > current_app.config["MAX_CONTENT_LENGTH"]:
        os.remove(path)
        return None, None, "File is too large. Maximum size is 5 MB."
    return path, ext, None
