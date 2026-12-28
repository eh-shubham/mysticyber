# Mysticyber Technologies LLP

A responsive, dependency-free website for Mysticyber Technologies LLP, covering cybersecurity training, VAPT, security operations, GRC, and IT support.

## Pages

- `index.html` — Home, original-illustration gallery, training partners, and Who we protect
- `about.html` — Company, mission, vision, and values
- `services.html` — VAPT, SOC, GRC, and IT support
- `training.html` — Corporate and cybersecurity training
- `blog.html` — Daily security briefings
- `contact.html` — Consultation enquiry form
- `privacy.html` — Privacy Policy for Ahmedabad, Gujarat, India
- `admin.html` — Local admin content studio

## Admin content studio

Open `admin.html` to use the local content studio. It supports:

- Adding, editing, and deleting services, training partners, protected organizations, and blog briefings
- Updating company and contact settings
- Exporting and importing the content model as JSON
- Resetting the original demo content

Changes are stored in this browser's local storage. The static HTML is not automatically regenerated. This is a local prototype, not a shared production CMS; a backend with authentication and authorization is required for multi-user website management.

## Security blog

`blog.html` rotates a short briefing each day using the visitor's local date. It uses the static posts by default and can use posts saved in the local admin content model.

## Themes

The website defaults to Dark with deep navy, soft teal, and warm gold accents. Use the header **Theme** selector to switch to White; the preference is saved in the browser's local storage.

## Run locally

Open `index.html` in a browser, or serve the repository with Python:

```bash
python3 -m http.server 8080 --bind 127.0.0.1
```

Then visit `http://localhost:8080`.

## Contact configuration

Add the business contact details in `assets/js/config.js`:

```js
window.MYSTICYBERS_CONFIG = {
  contactEmail: 'security@example.com',
  phone: '+91 00000 00000',
  address: 'Registered office address',
  officeHours: 'Monday to Friday, 9:00 AM to 6:00 PM'
};
```

The enquiry form opens the visitor's email application with a prefilled message. It does not store or transmit form data to a server. Configure a real contact email before use.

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
  js/theme.js
  images/logo-mark.svg
  images/hero-security.svg
  images/partners/
  images/protected/
  images/gallery/
```
