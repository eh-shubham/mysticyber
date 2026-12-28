import os
import tempfile
import unittest
from pathlib import Path

TEMP_DIR = tempfile.mkdtemp()
os.environ["DATABASE_PATH"] = str(Path(TEMP_DIR) / "import.db")
os.environ["ADMIN_EMAIL"] = "admin@example.com"
os.environ["ADMIN_PASSWORD"] = "StrongPass123!"
os.environ["SECRET_KEY"] = "test-secret"

from backend.app import create_app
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


if __name__ == "__main__":
    unittest.main()
