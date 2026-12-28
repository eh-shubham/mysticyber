# Mysticyber Technologies LLP

A responsive cybersecurity website for Mysticyber Technologies LLP with an optional Flask + SQLite backend for authenticated content management.

## Pages

- `index.html` — Home, gallery, training partners, and Who we protect
- `about.html` — Company, mission, vision, values, and trust transparency
- `services.html` — VAPT, SOC, GRC, IT support, dark web monitoring, cloud security, and incident response
- `training.html` — Corporate and cybersecurity training
- `blog.html` — Daily security briefings
- `contact.html` — Consultation enquiry form
- `privacy.html` — Privacy Policy for Ahmedabad, Gujarat, India
- `admin.html` — Authenticated backend CMS

## Backend CMS

The backend provides secure login, CSRF protection, SQLite storage, and content APIs. The admin panel supports adding, editing, and deleting services, partners, protected organizations, blog posts, and gallery items, plus company and contact settings.

Local setup:

```bash
python3 -m venv .venv
. .venv/bin/activate
pip install -r backend/requirements.txt
cp backend/.env.example backend/.env
```

Edit `backend/.env` and set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `SECRET_KEY`. Then run:

```bash
python backend/app.py
```

Open `http://127.0.0.1:5000/admin.html`. Set `COOKIE_SECURE=1` when using HTTPS. Never commit `backend/.env` or the SQLite database.

## Security blog

`blog.html` rotates a short briefing each day using the visitor's local date. It uses backend posts when the API is available and static posts as fallback.

## Themes

The website defaults to Dark with a reference-inspired near-black interface, red-orange highlights, orange glow, and yellow accents. Press Start 2P is used for the hero display heading and Space Mono for body and interface text; both fonts are self-hosted. Use the header **Theme** button to switch between Dark and White; the preference is saved in the browser's local storage.

## Run the static site

Open `index.html` in a browser, or serve the repository with Python:

```bash
python3 -m http.server 8081 --bind 127.0.0.1
```

Then visit `http://localhost:8081`.

## Contact configuration

Contact details can be managed in the backend **Settings** section. `assets/js/config.js` remains the static fallback.

```js
window.MYSTICYBERS_CONFIG = {
  contactEmail: 'security@example.com',
  phone: '+91 00000 00000',
  address: 'Registered office address',
  officeHours: 'Monday to Friday, 9:00 AM to 6:00 PM'
};
```

The enquiry form opens the visitor's email application with a prefilled message. It does not store or transmit form data to a server.

## Backend tests

```bash
python -m unittest backend.test_app -v
```

## Project structure

```text
assets/
  css/styles.css
  css/admin.css
  js/config.js
  js/contact.js
  js/main.js
  js/admin.js
  js/blog.js
  js/content.js
  js/theme.js
  images/
  fonts/
backend/
  app.py
  content.py
  requirements.txt
  test_app.py
  .env.example
```
