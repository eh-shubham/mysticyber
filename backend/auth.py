import re
from datetime import datetime, timezone

from werkzeug.security import generate_password_hash

ROLES = {"admin", "editor", "viewer"}
EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def utc_now():
    return datetime.now(timezone.utc).isoformat()


def normalize_email(value):
    email = str(value or "").strip().lower()
    if len(email) > 254 or not EMAIL_PATTERN.fullmatch(email) or re.search(r"[?&#]", email):
        raise ValueError("A valid email address is required")
    return email


def validate_password(value):
    password = str(value or "")
    if len(password) < 12:
        raise ValueError("Password must be at least 12 characters")
    if not any(char.islower() for char in password):
        raise ValueError("Password must include a lowercase letter")
    if not any(char.isupper() for char in password):
        raise ValueError("Password must include an uppercase letter")
    if not any(char.isdigit() for char in password):
        raise ValueError("Password must include a number")
    if not any(not char.isalnum() for char in password):
        raise ValueError("Password must include a symbol")
    return password


def normalize_role(value):
    role = str(value or "").strip().lower()
    if role not in ROLES:
        raise ValueError("Role must be admin, editor, or viewer")
    return role


def normalize_active(value):
    if isinstance(value, str):
        return value.strip().lower() not in {"0", "false", "no", "off", ""}
    return bool(value)


def init_auth_db(db, bootstrap_email, bootstrap_password_hash):
    db.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT NOT NULL UNIQUE COLLATE NOCASE,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL CHECK (role IN ('admin', 'editor', 'viewer')),
            active INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS audit_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            actor_email TEXT NOT NULL,
            action TEXT NOT NULL,
            target TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );
        """
    )
    count = db.execute("SELECT COUNT(*) AS count FROM users").fetchone()["count"]
    if count == 0 and bootstrap_email and bootstrap_password_hash:
        email = normalize_email(bootstrap_email)
        now = utc_now()
        db.execute(
            "INSERT INTO users (email, password_hash, role, active, created_at, updated_at) VALUES (?, ?, 'admin', 1, ?, ?)",
            (email, bootstrap_password_hash, now, now),
        )
    db.commit()


def get_user_by_email(db, email):
    return db.execute("SELECT * FROM users WHERE email = ? COLLATE NOCASE", (str(email or "").strip(),)).fetchone()


def get_user_by_id(db, user_id):
    return db.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()


def list_users(db):
    return db.execute("SELECT * FROM users ORDER BY id").fetchall()


def public_user(user):
    if user is None:
        return None
    return {
        "id": user["id"],
        "email": user["email"],
        "role": user["role"],
        "active": bool(user["active"]),
        "createdAt": user["created_at"],
        "updatedAt": user["updated_at"],
    }


def ensure_another_active_admin(db, user, new_role, new_active):
    if user["role"] == "admin" and user["active"] and (new_role != "admin" or not new_active):
        count = db.execute(
            "SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND active = 1 AND id != ?",
            (user["id"],),
        ).fetchone()["count"]
        if count == 0:
            raise ValueError("At least one active admin is required")


def create_user(db, email, password, role="viewer", active=True):
    email = normalize_email(email)
    password = validate_password(password)
    role = normalize_role(role)
    active = normalize_active(active)
    if get_user_by_email(db, email):
        raise ValueError("A user with this email already exists")
    now = utc_now()
    db.execute(
        "INSERT INTO users (email, password_hash, role, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
        (email, generate_password_hash(password), role, int(active), now, now),
    )
    db.commit()
    return get_user_by_email(db, email)


def update_user(db, user_id, email=None, password=None, role=None, active=None):
    user = get_user_by_id(db, user_id)
    if user is None:
        return None
    new_email = normalize_email(email) if email is not None else user["email"]
    new_role = normalize_role(role) if role is not None else user["role"]
    new_active = normalize_active(active) if active is not None else bool(user["active"])
    existing = get_user_by_email(db, new_email)
    if existing and existing["id"] != user["id"]:
        raise ValueError("A user with this email already exists")
    ensure_another_active_admin(db, user, new_role, new_active)
    password_hash = user["password_hash"]
    if password:
        password_hash = generate_password_hash(validate_password(password))
    db.execute(
        "UPDATE users SET email = ?, password_hash = ?, role = ?, active = ?, updated_at = ? WHERE id = ?",
        (new_email, password_hash, new_role, int(new_active), utc_now(), user["id"]),
    )
    db.commit()
    return get_user_by_id(db, user["id"])


def record_audit(db, actor_email, action, target=""):
    db.execute(
        "INSERT INTO audit_log (actor_email, action, target, created_at) VALUES (?, ?, ?, ?)",
        (str(actor_email or "system"), str(action), str(target or ""), utc_now()),
    )


def list_audit(db, limit=100):
    rows = db.execute(
        "SELECT id, actor_email, action, target, created_at FROM audit_log ORDER BY id DESC LIMIT ?",
        (max(1, min(int(limit), 200)),),
    ).fetchall()
    return [
        {
            "id": row["id"],
            "actorEmail": row["actor_email"],
            "action": row["action"],
            "target": row["target"],
            "createdAt": row["created_at"],
        }
        for row in rows
    ]
