from datetime import datetime, timezone

try:
    from .auth import normalize_email
except ImportError:
    from auth import normalize_email

SERVICES = {
    "VAPT",
    "Security Operations Center",
    "Governance, Risk & Compliance",
    "IT Support",
    "Corporate Training",
    "Cybersecurity Training",
    "General consultation",
}


def utc_now():
    return datetime.now(timezone.utc).isoformat()


def init_enquiries_db(db):
    db.executescript(
        """
        CREATE TABLE IF NOT EXISTS enquiries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            company TEXT NOT NULL DEFAULT '',
            service TEXT NOT NULL,
            message TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'new',
            email_status TEXT NOT NULL DEFAULT 'pending',
            email_error TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        """
    )
    db.commit()


def clean_text(value, field, max_length, required=True, minimum=0, multiline=False):
    text = str(value or "").strip()
    if required and not text:
        raise ValueError(f"{field} is required")
    if len(text) < minimum:
        raise ValueError(f"{field} is too short")
    if len(text) > max_length:
        raise ValueError(f"{field} is too long")
    for char in text:
        code = ord(char)
        if code == 0 or code == 127 or (code < 32 and not (multiline and char in "\n\r\t")):
            raise ValueError(f"{field} contains invalid characters")
    return text


def clean_enquiry(data):
    if not isinstance(data, dict):
        raise ValueError("Enquiry must be an object")
    name = clean_text(data.get("name"), "Name", 120, minimum=2)
    try:
        email = normalize_email(data.get("email", ""))
    except ValueError:
        raise ValueError("A valid email address is required") from None
    company = clean_text(data.get("company"), "Company", 160, required=False)
    service = clean_text(data.get("service"), "Service", 100)
    if service not in SERVICES:
        raise ValueError("Select a valid service")
    message = clean_text(data.get("message"), "Message", 5000, minimum=10, multiline=True)
    return {"name": name, "email": email, "company": company, "service": service, "message": message}


def public_enquiry(row):
    if row is None:
        return None
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "company": row["company"],
        "service": row["service"],
        "message": row["message"],
        "status": row["status"],
        "emailStatus": row["email_status"],
        "emailError": row["email_error"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def get_enquiry(db, enquiry_id):
    return db.execute("SELECT * FROM enquiries WHERE id = ?", (enquiry_id,)).fetchone()


def create_enquiry(db, data):
    enquiry = clean_enquiry(data)
    now = utc_now()
    cursor = db.execute(
        """
        INSERT INTO enquiries (name, email, company, service, message, status, email_status, email_error, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, 'new', 'pending', '', ?, ?)
        """,
        (enquiry["name"], enquiry["email"], enquiry["company"], enquiry["service"], enquiry["message"], now, now),
    )
    db.commit()
    return get_enquiry(db, cursor.lastrowid)


def list_enquiries(db, limit=100):
    rows = db.execute(
        "SELECT * FROM enquiries ORDER BY id DESC LIMIT ?",
        (max(1, min(int(limit), 200)),),
    ).fetchall()
    return [public_enquiry(row) for row in rows]


def update_enquiry_status(db, enquiry_id, status):
    if status not in {"new", "read"}:
        raise ValueError("Status must be new or read")
    if get_enquiry(db, enquiry_id) is None:
        return None
    db.execute("UPDATE enquiries SET status = ?, updated_at = ? WHERE id = ?", (status, utc_now(), enquiry_id))
    db.commit()
    return get_enquiry(db, enquiry_id)


def update_enquiry_delivery(db, enquiry_id, email_status, email_error=""):
    if email_status not in {"pending", "sent", "failed"}:
        raise ValueError("Invalid email status")
    db.execute(
        "UPDATE enquiries SET email_status = ?, email_error = ?, updated_at = ? WHERE id = ?",
        (email_status, str(email_error or "")[:300], utc_now(), enquiry_id),
    )
    db.commit()
    return get_enquiry(db, enquiry_id)
