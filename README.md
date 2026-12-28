# Mysticyber Technologies LLP

A responsive cybersecurity website for Mysticyber Technologies LLP with an optional Flask + SQLite backend for authenticated content management.

## Pages

- `index.html` — Home, public cyber attack report map, gallery, training partners, and Who we protect
- `about.html` — Company, mission, vision, values, and trust transparency
- `services.html` — VAPT, SOC, GRC, IT support, dark web monitoring, cloud security, and incident response
- `training.html` — Corporate and cybersecurity training
- `blog.html` — Daily security briefings
- `contact.html` — Consultation enquiry form
- `privacy.html` — Privacy Policy for Ahmedabad, Gujarat, India
- `admin.html` — Authenticated backend CMS

## Backend CMS

The backend provides secure login, CSRF protection, SQLite storage, role-based permissions, user administration, audit activity, content APIs, and contact enquiry management. The admin panel supports adding, editing, and deleting services, partners, protected organizations, blog posts, and gallery items, plus company, contact, threat-map, and SMTP settings. The **Enquiries** panel lets admins review submissions, mark them read, and resend email delivery.

Roles are enforced by the API as well as the interface:

- **Admin:** full content, settings, mail configuration, enquiries, user, and audit access.
- **Editor:** content read and management only.
- **Viewer:** read-only content access.

The first account is created from `ADMIN_EMAIL` and `ADMIN_PASSWORD` during database initialization. Additional users are managed from the admin panel **Team** section. Deactivating a user immediately revokes their API access.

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

Open `http://127.0.0.1:5000/admin.html`. Set `COOKIE_SECURE=1` when using HTTPS. Never commit `backend/.env` or the SQLite database. The database contains enquiry personal data and SMTP configuration, so keep it private and back it up securely.

## Threat report map

The home page uses the public [FM CyberSecurity cyberattack API](https://fmcybersecurity.com/en/insights/attacks/) through a same-origin, cached Flask proxy. The backend allows only the fixed FM CyberSecurity endpoint, limits response size, validates country codes, attack types, dates, and report links, and caches successful responses. It does not collect visitor IP addresses or display raw attacker IPs.

The map shows publicly reported attacks by affected country, updated daily. It does not show attacker origin or confirmed attack paths. The default **India** view shows one visible India report at every screen resolution; **View more reports** reveals the remaining real FM CyberSecurity records, and **All** shows the global report list. FM CyberSecurity attribution and its CC BY 4.0 license are included on the map, and each report links to the source record. If the backend or feed is unavailable, the interface shows an unavailable message instead of invented events. Static-only previews therefore show the base map without live events.

Admins can enable or disable the map and configure its refresh interval and maximum report count in **Settings**. The default refresh is five minutes. Natural Earth country boundaries are self-hosted in `assets/data/`.

## Security blog

`blog.html` rotates a short briefing each day using the visitor's local date. It uses backend posts when the API is available and static posts as fallback.

## Themes

The website defaults to Dark with a reference-inspired near-black interface, red-orange highlights, orange glow, and yellow accents. Sora is used for professional headings and Inter for body and interface text; both variable fonts are self-hosted. Use the header **Theme** button to switch between Dark and White; the preference is saved in the browser's local storage.

## Run the static preview

For a visual-only preview, open `index.html` in a browser or serve the repository with Python:

```bash
python3 -m http.server 8081 --bind 127.0.0.1
```

Then visit `http://localhost:8081`. Static previews show the base map but not live threat reports, contact delivery, or admin APIs.

## Run the full backend

For live threat reports and the complete admin/contact APIs, start Flask instead:

```bash
python backend/app.py
```

Then visit `http://127.0.0.1:5000`. Keep your configured `backend/.env` private.

## Contact configuration

Contact details and SMTP delivery can be managed in the backend **Settings** section. Add the SMTP host, port, sender, authentication details, and one or more recipient emails. The contact form stores each enquiry in SQLite and attempts delivery to every configured recipient. The SMTP password is write-only and is never returned by the API; leave it blank when editing to preserve the existing password. Enquiry records and mail settings are available only to admins. `assets/js/config.js` remains the static fallback for displayed contact details.

```js
window.MYSTICYBERS_CONFIG = {
  contactEmail: 'security@example.com',
  phone: '+91 00000 00000',
  address: 'Registered office address',
  officeHours: 'Monday to Friday, 9:00 AM to 6:00 PM'
};
```

The enquiry form submits to the backend, stores the enquiry, and attempts delivery to the configured recipients. If SMTP is unavailable, the enquiry remains saved for admin review and resend.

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
  js/threat-map.js
  images/
  fonts/
  data/
backend/
  app.py
  auth.py
  content.py
  threats.py
  enquiries.py
  mailer.py
  requirements.txt
  test_app.py
  .env.example
```
