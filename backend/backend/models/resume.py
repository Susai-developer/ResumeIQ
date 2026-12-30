from datetime import datetime

from ..extensions import db


class Resume(db.Model):
    __tablename__ = "resumes"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    title = db.Column(db.String(160), default="Untitled resume")
    source = db.Column(db.String(20), default="builder")  # builder | upload
    stored_filename = db.Column(db.String(255), default="")
    extracted_text = db.Column(db.Text(length=4294967295))
    builder_data = db.Column(db.Text(length=4294967295))  # JSON string from the builder form
    ats_score = db.Column(db.Integer)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def to_dict(self, full=False):
        data = {
            "id": self.id,
            "title": self.title,
            "source": self.source,
            "ats_score": self.ats_score,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if full:
            data["builder_data"] = self.builder_data
            data["extracted_text"] = self.extracted_text
        return data
