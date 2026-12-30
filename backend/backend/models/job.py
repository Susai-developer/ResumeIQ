from datetime import datetime

from ..extensions import db

STATUSES = ["Saved", "Applied", "Interview", "Offer", "Rejected"]


class JobApplication(db.Model):
    __tablename__ = "job_applications"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    company = db.Column(db.String(160), nullable=False)
    role = db.Column(db.String(160), nullable=False)
    status = db.Column(db.String(20), default="Saved")
    link = db.Column(db.String(500), default="")
    notes = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "company": self.company,
            "role": self.role,
            "status": self.status,
            "link": self.link or "",
            "notes": self.notes or "",
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
