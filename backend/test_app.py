import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

TEMP_DIR = tempfile.mkdtemp()
os.environ["DATABASE_PATH"] = str(Path(TEMP_DIR) / "import.db")
os.environ["ADMIN_EMAIL"] = "admin@example.com"
os.environ["ADMIN_PASSWORD"] = "StrongPass123!"
os.environ["SECRET_KEY"] = "test-secret"

from backend.app import create_app, get_collection
from backend.threats import get_threat_feed, normalize_events, reset_cache
from werkzeug.security import generate_password_hash


class BackendTest(unittest.TestCase):
    def setUp(self):
        database = str(Path(TEMP_DIR) / f"{self._testMethodName}.db")
        self.app = create_app({
            "TESTING": True,
            "DATABASE": database,
            "ADMIN_PASSWORD_HASH": generate_password_hash("StrongPass123!")
        })
        self.client = self.app.test_client()

    def csrf(self):
        return self.client.get("/api/admin/csrf").get_json()["csrf_token"]

    def login(self):
        response = self.client.post(
            "/api/admin/login",
            json={"email": "admin@example.com", "password": "StrongPass123!"},
            headers={"X-CSRF-Token": self.csrf()}
        )
        self.assertEqual(response.status_code, 200)
        return self.csrf()

    def login_client(self, client, email, password):
        token = client.get("/api/admin/csrf").get_json()["csrf_token"]
        response = client.post(
            "/api/admin/login",
            json={"email": email, "password": password},
            headers={"X-CSRF-Token": token}
        )
        self.assertEqual(response.status_code, 200)
        return client.get("/api/admin/csrf").get_json()["csrf_token"]

    def test_public_content(self):
        response = self.client.get("/api/public/content")
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(len(data["services"]), 9)
        self.assertEqual(len(data["partners"]), 3)
        self.assertEqual(len(data["posts"]), 7)

    def test_admin_requires_authentication(self):
        response = self.client.get("/api/admin/content")
        self.assertEqual(response.status_code, 401)

    def test_csrf_is_required(self):
        response = self.client.post(
            "/api/admin/login",
            json={"email": "admin@example.com", "password": "StrongPass123!"}
        )
        self.assertEqual(response.status_code, 403)

    def test_login_and_crud(self):
        token = self.login()
        created = self.client.post(
            "/api/admin/content/partners",
            json={
                "name": "Test Partner",
                "url": "https://example.com/",
                "logo": "assets/images/partners/red-white.png",
                "description": "Test description"
            },
            headers={"X-CSRF-Token": token}
        )
        self.assertEqual(created.status_code, 201)
        item_id = created.get_json()["id"]
        updated = self.client.put(
            f"/api/admin/content/partners/{item_id}",
            json={
                "name": "Test Partner Updated",
                "url": "https://example.com/",
                "logo": "assets/images/partners/red-white.png",
                "description": "Updated description"
            },
            headers={"X-CSRF-Token": token}
        )
        self.assertEqual(updated.status_code, 200)
        deleted = self.client.delete(
            f"/api/admin/content/partners/{item_id}",
            headers={"X-CSRF-Token": token}
        )
        self.assertEqual(deleted.status_code, 204)

    def test_settings_update(self):
        token = self.login()
        response = self.client.put(
            "/api/admin/settings",
            json={
                "companyName": "Mysticyber Technologies LLP",
                "tagline": "Secure by design.",
                "contactEmail": "security@example.com",
                "phone": "",
                "address": "Ahmedabad, Gujarat, India",
                "officeHours": ""
            },
            headers={"X-CSRF-Token": token}
        )
        self.assertEqual(response.status_code, 200)
        public = self.client.get("/api/public/content").get_json()
        self.assertEqual(public["settings"]["tagline"], "Secure by design.")

    def test_external_urls_require_https(self):
        token = self.login()
        response = self.client.post(
            "/api/admin/content/partners",
            json={
                "name": "Insecure Partner",
                "url": "http://example.com/",
                "logo": "assets/images/partners/red-white.png"
            },
            headers={"X-CSRF-Token": token}
        )
        self.assertEqual(response.status_code, 400)

    def test_static_files_protect_backend(self):
        self.assertEqual(self.client.get("/backend/app.py").status_code, 404)
        self.assertEqual(self.client.get("/backend/mysticyber.db").status_code, 404)
        self.assertEqual(self.client.get("/backend/.env").status_code, 404)

    def test_static_traversal_is_blocked(self):
        paths = [
            "/assets/../backend/app.py",
            "/assets/%2e%2e/backend/app.py",
            "/assets/..%2fbackend/app.py",
            "/%2e%2e/backend/app.py",
            "/assets/../../backend/app.py",
            "/README.md",
        ]
        for path in paths:
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 404)
        response = self.client.get("/assets/css/styles.css")
        self.assertEqual(response.status_code, 200)
        response.close()
        response = self.client.get("/assets/fonts/inter-variable.ttf")
        self.assertEqual(response.status_code, 200)
        response.close()

    def test_unsafe_urls_are_rejected(self):
        token = self.login()
        unsafe_urls = [
            "//evil.example/x",
            "/\\evil.example/x",
            "http://example.com/x",
            "javascript:alert(1)",
            "/backend/app.py",
            "assets/../backend/app.py",
            "assets/%2e%2e/backend/app.py",
            "/assets/%2E%2E/backend/app.py",
        ]
        for url in unsafe_urls:
            with self.subTest(url=url):
                response = self.client.post(
                    "/api/admin/content/partners",
                    json={
                        "name": "Unsafe Partner",
                        "url": "https://example.com/",
                        "logo": url,
                    },
                    headers={"X-CSRF-Token": token},
                )
                self.assertEqual(response.status_code, 400)

    def test_login_rejects_non_object_json(self):
        token = self.csrf()
        for payload in (["admin@example.com"], "admin@example.com", 42):
            with self.subTest(payload=payload):
                response = self.client.post(
                    "/api/admin/login",
                    json=payload,
                    headers={"X-CSRF-Token": token},
                )
                self.assertEqual(response.status_code, 400)

    def test_request_size_limit(self):
        token = self.csrf()
        response = self.client.post(
            "/api/admin/login",
            data="x" * (33 * 1024),
            content_type="application/json",
            headers={"X-CSRF-Token": token},
        )
        self.assertEqual(response.status_code, 413)

    def test_admin_mutations_require_authentication(self):
        token = self.csrf()
        requests = [
            ("post", "/api/admin/content/services", {"title": "Test", "description": "Test", "link": "services.html#vapt"}),
            ("put", "/api/admin/settings", {}),
            ("delete", "/api/admin/content/services/service-vapt", None),
        ]
        for method, path, payload in requests:
            with self.subTest(method=method, path=path):
                kwargs = {"headers": {"X-CSRF-Token": token}}
                if payload is not None:
                    kwargs["json"] = payload
                response = getattr(self.client, method)(path, **kwargs)
                self.assertEqual(response.status_code, 401)

    def test_login_rate_limit(self):
        token = self.csrf()
        remote_addr = "203.0.113.57"
        for attempt in range(5):
            response = self.client.post(
                "/api/admin/login",
                json={"email": "wrong@example.com", "password": "wrong"},
                headers={"X-CSRF-Token": token},
                environ_overrides={"REMOTE_ADDR": remote_addr},
            )
            self.assertEqual(response.status_code, 401)
        response = self.client.post(
            "/api/admin/login",
            json={"email": "wrong@example.com", "password": "wrong"},
            headers={"X-CSRF-Token": token},
            environ_overrides={"REMOTE_ADDR": remote_addr},
        )
        self.assertEqual(response.status_code, 429)

    def test_sql_injection_cannot_change_queries(self):
        with self.app.app_context():
            self.assertEqual(get_collection("services' OR 1=1 --"), [])
            self.assertEqual(len(get_collection("services")), 9)

    def test_security_headers_and_session_cookies(self):
        response = self.client.get("/api/public/content")
        self.assertEqual(response.headers["X-Content-Type-Options"], "nosniff")
        self.assertEqual(response.headers["X-Frame-Options"], "DENY")
        self.assertIn("object-src 'none'", response.headers["Content-Security-Policy"])
        self.assertNotIn("unsafe-inline", response.headers["Content-Security-Policy"])
        self.assertIn("Permissions-Policy", response.headers)
        self.assertIn("Cross-Origin-Opener-Policy", response.headers)
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        secure_response = self.client.get("/api/public/content", base_url="https://localhost")
        self.assertIn("Strict-Transport-Security", secure_response.headers)
        cookie = self.client.get("/api/admin/csrf").headers["Set-Cookie"]
        self.assertIn("HttpOnly", cookie)
        self.assertIn("SameSite=Strict", cookie)
        self.assertTrue(self.app.config["SESSION_COOKIE_HTTPONLY"])
        self.assertEqual(self.app.config["SESSION_COOKIE_SAMESITE"], "Strict")
    def test_role_based_permissions(self):
        token = self.login()
        editor = self.client.post(
            "/api/admin/users",
            json={"email": "editor@example.com", "password": "StrongPass123!", "role": "editor", "active": True},
            headers={"X-CSRF-Token": token},
        )
        self.assertEqual(editor.status_code, 201)
        editor_id = editor.get_json()["id"]
        viewer = self.client.post(
            "/api/admin/users",
            json={"email": "viewer@example.com", "password": "StrongPass123!", "role": "viewer", "active": True},
            headers={"X-CSRF-Token": token},
        )
        self.assertEqual(viewer.status_code, 201)

        editor_client = self.app.test_client()
        editor_token = self.login_client(editor_client, "editor@example.com", "StrongPass123!")
        self.assertEqual(editor_client.get("/api/admin/content").status_code, 200)
        created = editor_client.post(
            "/api/admin/content/partners",
            json={"name": "Editor Partner", "url": "https://example.com/", "logo": "assets/images/logo-mark.svg"},
            headers={"X-CSRF-Token": editor_token},
        )
        self.assertEqual(created.status_code, 201)
        self.assertEqual(
            editor_client.put("/api/admin/settings", json={}, headers={"X-CSRF-Token": editor_token}).status_code,
            403,
        )
        self.assertEqual(editor_client.get("/api/admin/users").status_code, 403)

        viewer_client = self.app.test_client()
        viewer_token = self.login_client(viewer_client, "viewer@example.com", "StrongPass123!")
        self.assertEqual(viewer_client.get("/api/admin/content").status_code, 200)
        self.assertEqual(
            viewer_client.post("/api/admin/content/partners", json={}, headers={"X-CSRF-Token": viewer_token}).status_code,
            403,
        )
        activity = self.client.get("/api/admin/activity")
        self.assertEqual(activity.status_code, 200)
        actions = {item["action"] for item in activity.get_json()["activities"]}
        self.assertTrue({"login", "user_created", "content_created"}.issubset(actions))

        self.assertEqual(
            self.client.delete(f"/api/admin/users/{editor_id}", headers={"X-CSRF-Token": token}).status_code,
            204,
        )
        self.assertEqual(editor_client.get("/api/admin/content").status_code, 401)

    def test_user_validation_and_self_protection(self):
        token = self.login()
        weak = self.client.post(
            "/api/admin/users",
            json={"email": "weak@example.com", "password": "weak", "role": "viewer"},
            headers={"X-CSRF-Token": token},
        )
        self.assertEqual(weak.status_code, 400)
        invalid_role = self.client.post(
            "/api/admin/users",
            json={"email": "role@example.com", "password": "StrongPass123!", "role": "owner"},
            headers={"X-CSRF-Token": token},
        )
        self.assertEqual(invalid_role.status_code, 400)
        admin_id = self.client.get("/api/admin/users").get_json()["users"][0]["id"]
        self.assertEqual(
            self.client.put(f"/api/admin/users/{admin_id}", json={"role": "viewer"}, headers={"X-CSRF-Token": token}).status_code,
            400,
        )
        self.assertEqual(
            self.client.delete(f"/api/admin/users/{admin_id}", headers={"X-CSRF-Token": token}).status_code,
            400,
        )

    def test_threat_feed_normalization_cache_and_failures(self):
        reset_cache()
        payload = {
            "updated": "2026-12-27",
            "attacks": [
                {
                    "id": "2026-12-27-example",
                    "date": "2026-12-27",
                    "countries": ["US", "IN"],
                    "attackType": "data-breach",
                    "confirmed": True,
                    "title": "Example report",
                    "url": "https://fmcybersecurity.com/en/insights/attacks/united-states/#2026-12-27-example",
                },
                {
                    "id": "2026-12-27-missing-country",
                    "date": "2026-12-27",
                    "countries": [""],
                    "attackType": "data-breach",
                },
                {
                    "id": "2026-12-27-unknown-type",
                    "date": "2026-12-27",
                    "countries": ["US"],
                    "attackType": "unknown",
                },
                {
                    "id": "2026-12-26-unsafe-url",
                    "date": "2026-12-26",
                    "countries": ["NL"],
                    "attackType": "ransomware",
                    "confirmed": False,
                    "url": "javascript:alert(1)",
                },
            ],
        }
        normalized = normalize_events(payload, 10)
        self.assertEqual(len(normalized), 2)
        self.assertEqual(normalized[0]["countries"], ["US", "IN"])
        self.assertEqual(normalized[0]["typeLabel"], "Data breach")
        self.assertEqual(normalized[1]["url"], "")
        priority_first = normalize_events({"attacks": [
            {"id": "non-priority", "date": "2026-12-26", "countries": ["NL"], "attackType": "data-breach"},
            {"id": "priority", "date": "2026-12-25", "countries": ["CA"], "attackType": "data-breach"},
        ]}, 10)
        self.assertEqual(priority_first[0]["countries"], ["CA"])
        settings = {"threatMapEnabled": "1", "threatRefreshSeconds": "15", "threatMaxEvents": "10"}
        with patch("backend.threats.fetch_payload", return_value=payload):
            live = get_threat_feed(settings)
        self.assertEqual(live["status"], "live")
        self.assertEqual(live["source"], "FM CyberSecurity")
        self.assertEqual(live["license"], "CC BY 4.0")
        self.assertEqual(live["feedUpdated"], "2026-12-27")
        self.assertEqual(len(live["events"]), 2)
        with patch("backend.threats.fetch_payload", side_effect=AssertionError("cache was not used")):
            cached = get_threat_feed(settings)
        self.assertEqual(cached["events"], live["events"])
        reset_cache()
        with patch("backend.threats.fetch_payload", side_effect=OSError("offline")):
            unavailable = get_threat_feed(settings)
        self.assertEqual(unavailable["status"], "unavailable")
        self.assertEqual(unavailable["events"], [])
        reset_cache()
        disabled = get_threat_feed({"threatMapEnabled": "0"})
        self.assertFalse(disabled["enabled"])

    def test_threat_settings_validation(self):
        token = self.login()
        settings = {
            "companyName": "Mysticyber Technologies LLP",
            "tagline": "Secure by design.",
            "contactEmail": "security@example.com",
            "phone": "",
            "address": "Ahmedabad, Gujarat, India",
            "officeHours": "",
            "threatMapEnabled": "yes",
            "threatRefreshSeconds": "15",
            "threatMaxEvents": "100",
        }
        response = self.client.put("/api/admin/settings", json=settings, headers={"X-CSRF-Token": token})
        self.assertEqual(response.status_code, 400)
        settings.update({"threatMapEnabled": "1", "threatRefreshSeconds": "1"})
        response = self.client.put("/api/admin/settings", json=settings, headers={"X-CSRF-Token": token})
        self.assertEqual(response.status_code, 400)
        settings.update({"threatRefreshSeconds": "30", "threatMaxEvents": "50"})
        response = self.client.put("/api/admin/settings", json=settings, headers={"X-CSRF-Token": token})
        self.assertEqual(response.status_code, 200)
        public = self.client.get("/api/public/content").get_json()
        self.assertEqual(public["settings"]["threatRefreshSeconds"], "30")
        self.assertEqual(public["settings"]["threatMaxEvents"], "50")


if __name__ == "__main__":
    unittest.main()
