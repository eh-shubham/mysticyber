import hmac
import json
import os
import secrets
import sqlite3
import threading
import time
from datetime import timedelta
from functools import wraps
from pathlib import Path, PurePosixPath

from flask import Blueprint, Flask, abort, current_app, g, jsonify, request, send_from_directory, session
from werkzeug.security import check_password_hash, generate_password_hash

try:
    from .content import COLLECTIONS, DEFAULT_CONTENT, clean_item, clean_settings
    from .auth import (
        create_user as create_user_record,
        get_user_by_email,
        get_user_by_id,
        init_auth_db,
        list_audit,
        list_users,
        normalize_email,
        public_user,
        record_audit,
        update_user as update_user_record,
    )
    from .threats import get_threat_feed
except ImportError:
    from content import COLLECTIONS, DEFAULT_CONTENT, clean_item, clean_settings
    from auth import (
        create_user as create_user_record,
        get_user_by_email,
        get_user_by_id,
        init_auth_db,
        list_audit,
        list_users,
        normalize_email,
        public_user,
        record_audit,
        update_user as update_user_record,
    )
    from threats import get_threat_feed

ROOT = Path(__file__).resolve().parent.parent
PUBLIC_ASSET_SUFFIXES = {
    ".css", ".js", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".gif",
    ".ico", ".woff", ".woff2", ".ttf", ".otf", ".geojson"
}


def load_env():
    env_path = Path(__file__).resolve().parent / ".env"
    if not env_path.exists():
        return
    for line in env_path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


load_env()
bp = Blueprint("api", __name__, url_prefix="/api")
LOGIN_ATTEMPTS = {}
LOGIN_LOCK = threading.Lock()


def get_db():
    if "db" not in g:
        g.db = sqlite3.connect(current_app.config["DATABASE"])
        g.db.row_factory = sqlite3.Row
    return g.db


def close_db(error=None):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db():
    db = get_db()
    db.executescript(
        """
        CREATE TABLE IF NOT EXISTS content (
            collection TEXT NOT NULL,
            id TEXT NOT NULL,
            position INTEGER NOT NULL,
            data TEXT NOT NULL,
            PRIMARY KEY (collection, id)
        );
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS meta (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );
        """
    )
    init_auth_db(db, os.environ.get("ADMIN_EMAIL", ""), current_app.config.get("ADMIN_PASSWORD_HASH"))
    seeded = db.execute("SELECT value FROM meta WHERE key = 'seeded'").fetchone()
    if seeded is None:
        for collection in COLLECTIONS:
            for position, item in enumerate(DEFAULT_CONTENT[collection]):
                db.execute(
                    "INSERT OR REPLACE INTO content (collection, id, position, data) VALUES (?, ?, ?, ?)",
                    (collection, item["id"], position, json.dumps(item))
                )
        for key, value in DEFAULT_CONTENT["settings"].items():
            db.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (key, value))
        db.execute("INSERT OR REPLACE INTO meta (key, value) VALUES ('seeded', '1')")
    db.commit()


def get_collection(collection):
    rows = get_db().execute(
        "SELECT data FROM content WHERE collection = ? ORDER BY position", (collection,)
    ).fetchall()
    return [json.loads(row["data"]) for row in rows]


def get_item(collection, item_id):
    row = get_db().execute(
        "SELECT position, data FROM content WHERE collection = ? AND id = ?", (collection, item_id)
    ).fetchone()
    if row is None:
        return None
    return {"position": row["position"], "item": json.loads(row["data"])}


def save_item(collection, item):
    db = get_db()
    existing = get_item(collection, item["id"])
    if existing:
        position = existing["position"]
    else:
        row = db.execute(
            "SELECT COALESCE(MAX(position), -1) + 1 FROM content WHERE collection = ?", (collection,)
        ).fetchone()
        position = row[0]
    db.execute(
        "INSERT OR REPLACE INTO content (collection, id, position, data) VALUES (?, ?, ?, ?)",
        (collection, item["id"], position, json.dumps(item))
    )
    db.commit()


def delete_item(collection, item_id):
    db = get_db()
    db.execute("DELETE FROM content WHERE collection = ? AND id = ?", (collection, item_id))
    db.commit()


def get_settings():
    rows = get_db().execute("SELECT key, value FROM settings").fetchall()
    settings = dict(DEFAULT_CONTENT["settings"])
    settings.update({row["key"]: row["value"] for row in rows})
    return settings


def save_settings(settings):
    db = get_db()
    for key, value in settings.items():
        db.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (key, value))
    db.commit()


def public_content():
    return {
        "settings": get_settings(),
        **{collection: get_collection(collection) for collection in COLLECTIONS}
    }


def current_user():
    user_id = session.get("user_id")
    if not user_id:
        return None
    user = get_user_by_id(get_db(), user_id)
    if user is None or not user["active"]:
        session.clear()
        return None
    return user


def role_required(*roles):
    def decorator(function):
        @wraps(function)
        def wrapper(*args, **kwargs):
            user = current_user()
            if user is None:
                return jsonify(error="Authentication required"), 401
            if roles and user["role"] not in roles:
                return jsonify(error="Insufficient permissions"), 403
            g.current_user = user
            return function(*args, **kwargs)
        return wrapper
    return decorator


def login_allowed(ip):
    with LOGIN_LOCK:
        now = time.time()
        attempts = [value for value in LOGIN_ATTEMPTS.get(ip, []) if now - value < 900]
        LOGIN_ATTEMPTS[ip] = attempts
        return len(attempts) < 5


def record_failed_login(ip):
    with LOGIN_LOCK:
        LOGIN_ATTEMPTS.setdefault(ip, []).append(time.time())


def clear_failed_logins(ip):
    with LOGIN_LOCK:
        LOGIN_ATTEMPTS.pop(ip, None)


@bp.before_request
def csrf_protect():
    if request.method in {"POST", "PUT", "PATCH", "DELETE"} and request.path.startswith("/api/admin/"):
        expected = session.get("csrf_token", "")
        provided = request.headers.get("X-CSRF-Token", "")
        if not expected or not hmac.compare_digest(provided, expected):
            return jsonify(error="Invalid CSRF token"), 403
    return None


@bp.get("/admin/csrf")
def csrf_token():
    if "csrf_token" not in session:
        session["csrf_token"] = secrets.token_urlsafe(32)
    return jsonify(csrf_token=session["csrf_token"])


@bp.post("/admin/login")
def login():
    db = get_db()
    if db.execute("SELECT 1 FROM users LIMIT 1").fetchone() is None:
        return jsonify(error="Admin credentials are not configured"), 503
    ip = request.remote_addr or "unknown"
    if not login_allowed(ip):
        return jsonify(error="Too many login attempts. Try again later."), 429
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error="JSON object required"), 400
    try:
        submitted_email = normalize_email(data.get("email", ""))
    except ValueError:
        submitted_email = ""
    submitted_password = str(data.get("password", ""))
    user = get_user_by_email(db, submitted_email) if submitted_email else None
    password_hash = user["password_hash"] if user else current_app.config["DUMMY_PASSWORD_HASH"]
    valid_password = check_password_hash(password_hash, submitted_password)
    if user is None or not user["active"] or not valid_password:
        record_failed_login(ip)
        return jsonify(error="Invalid email or password"), 401
    clear_failed_logins(ip)
    session.clear()
    session.permanent = True
    session["user_id"] = user["id"]
    session["email"] = user["email"]
    session["role"] = user["role"]
    session["csrf_token"] = secrets.token_urlsafe(32)
    record_audit(db, user["email"], "login", user["email"])
    db.commit()
    return jsonify(ok=True, email=user["email"], role=user["role"], userId=user["id"])


@bp.post("/admin/logout")
@role_required("admin", "editor", "viewer")
def logout():
    session.clear()
    return jsonify(ok=True)


@bp.get("/admin/me")
def me():
    user = current_user()
    if user is None:
        return jsonify(authenticated=False)
    return jsonify(authenticated=True, email=user["email"], role=user["role"], userId=user["id"])


@bp.get("/public/content")
def public_content_route():
    return jsonify(public_content())


@bp.get("/public/threats")
def public_threats_route():
    return jsonify(get_threat_feed(get_settings()))


@bp.get("/admin/content")
@role_required("admin", "editor", "viewer")
def admin_content():
    return jsonify(public_content())


@bp.post("/admin/content/<collection>")
@role_required("admin", "editor")
def create_content_item(collection):
    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict):
        return jsonify(error="Item must be an object"), 400
    if not data.get("id"):
        data["id"] = f"{collection}-{secrets.token_hex(4)}"
    try:
        item = clean_item(collection, data)
    except ValueError as error:
        return jsonify(error=str(error)), 400
    save_item(collection, item)
    record_audit(get_db(), g.current_user["email"], "content_created", f"{collection}/{item['id']}")
    get_db().commit()
    return jsonify(item), 201


@bp.put("/admin/content/<collection>/<item_id>")
@role_required("admin", "editor")
def update_content_item(collection, item_id):
    if get_item(collection, item_id) is None:
        return jsonify(error="Item not found"), 404
    try:
        item = clean_item(collection, request.get_json(silent=True) or {}, item_id=item_id)
    except ValueError as error:
        return jsonify(error=str(error)), 400
    save_item(collection, item)
    record_audit(get_db(), g.current_user["email"], "content_updated", f"{collection}/{item_id}")
    get_db().commit()
    return jsonify(item)


@bp.delete("/admin/content/<collection>/<item_id>")
@role_required("admin", "editor")
def remove_content_item(collection, item_id):
    if get_item(collection, item_id) is None:
        return jsonify(error="Item not found"), 404
    delete_item(collection, item_id)
    record_audit(get_db(), g.current_user["email"], "content_deleted", f"{collection}/{item_id}")
    get_db().commit()
    return "", 204


@bp.put("/admin/settings")
@role_required("admin")
def update_settings():
    try:
        settings = clean_settings(request.get_json(silent=True) or {})
    except ValueError as error:
        return jsonify(error=str(error)), 400
    save_settings(settings)
    record_audit(get_db(), g.current_user["email"], "settings_updated", "settings")
    get_db().commit()
    return jsonify(settings)


@bp.get("/admin/users")
@role_required("admin")
def admin_users():
    return jsonify(users=[public_user(user) for user in list_users(get_db())])


@bp.post("/admin/users")
@role_required("admin")
def admin_create_user():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error="User must be an object"), 400
    try:
        user = create_user_record(
            get_db(), data.get("email"), data.get("password"), data.get("role", "viewer"), data.get("active", True)
        )
    except ValueError as error:
        return jsonify(error=str(error)), 400
    record_audit(get_db(), g.current_user["email"], "user_created", user["email"])
    get_db().commit()
    return jsonify(public_user(user)), 201


@bp.put("/admin/users/<int:user_id>")
@role_required("admin")
def admin_update_user(user_id):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error="User must be an object"), 400
    if g.current_user["id"] == user_id and ("role" in data or "active" in data):
        return jsonify(error="You cannot change your own role or status"), 400
    try:
        user = update_user_record(
            get_db(), user_id, data.get("email"), data.get("password") or None, data.get("role"), data.get("active")
        )
    except ValueError as error:
        return jsonify(error=str(error)), 400
    if user is None:
        return jsonify(error="User not found"), 404
    record_audit(get_db(), g.current_user["email"], "user_updated", user["email"])
    get_db().commit()
    return jsonify(public_user(user))


@bp.delete("/admin/users/<int:user_id>")
@role_required("admin")
def admin_deactivate_user(user_id):
    if g.current_user["id"] == user_id:
        return jsonify(error="You cannot deactivate your own account"), 400
    user = update_user_record(get_db(), user_id, active=False)
    if user is None:
        return jsonify(error="User not found"), 404
    record_audit(get_db(), g.current_user["email"], "user_deactivated", user["email"])
    get_db().commit()
    return "", 204


@bp.get("/admin/activity")
@role_required("admin")
def admin_activity():
    return jsonify(activities=list_audit(get_db(), 100))


def create_app(test_config=None):
    app = Flask(__name__)
    app.config.from_mapping(
        SECRET_KEY=os.environ.get("SECRET_KEY") or secrets.token_hex(32),
        DATABASE=os.environ.get("DATABASE_PATH", str(ROOT / "backend" / "mysticyber.db")),
        MAX_CONTENT_LENGTH=32 * 1024,
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Strict",
        SESSION_COOKIE_SECURE=os.environ.get("COOKIE_SECURE", "0") == "1",
        PERMANENT_SESSION_LIFETIME=timedelta(hours=1),
        DUMMY_PASSWORD_HASH=generate_password_hash(secrets.token_hex(32)),
        ADMIN_PASSWORD_HASH=os.environ.get("ADMIN_PASSWORD_HASH")
        or (generate_password_hash(os.environ["ADMIN_PASSWORD"]) if os.environ.get("ADMIN_PASSWORD") else None)
    )
    if test_config:
        app.config.update(test_config)
    app.register_blueprint(bp)
    app.teardown_request(close_db)

    with app.app_context():
        init_db()

    @app.after_request
    def security_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()")
        response.headers.setdefault("Cross-Origin-Opener-Policy", "same-origin")
        response.headers.setdefault("Cross-Origin-Resource-Policy", "same-origin")
        response.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'self'; img-src 'self' data: https:; style-src 'self'; script-src 'self'; connect-src 'self'; font-src 'self'; base-uri 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'none'"
        )
        if request.is_secure:
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        if request.path.startswith("/api/admin/") or request.path in {"/api/public/content", "/api/public/threats"}:
            response.headers.setdefault("Cache-Control", "no-store")
        return response

    @app.route("/", defaults={"path": "index.html"})
    @app.route("/<path:path>")
    def serve_static(path):
        if not path or "\\" in path or "\x00" in path:
            abort(404)
        relative = PurePosixPath(path)
        if relative.is_absolute() or any(part in {".", ".."} for part in relative.parts):
            abort(404)
        root = ROOT.resolve()
        target = (root / relative).resolve()
        try:
            target.relative_to(root)
        except ValueError:
            abort(404)
        is_public_page = target.parent == root and target.suffix == ".html"
        is_public_asset = (root / "assets").resolve() in target.parents and target.suffix.lower() in PUBLIC_ASSET_SUFFIXES
        if not target.is_file() or not (is_public_page or is_public_asset):
            abort(404)
        return send_from_directory(str(root), target.relative_to(root).as_posix())

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.environ.get("PORT", "5000")))
