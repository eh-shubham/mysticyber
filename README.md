# Mysticyber Technologies LLP

A responsive, dependency-free website for Mysticyber Technologies LLP, covering cybersecurity training, VAPT, security operations, GRC, and IT support.

## Pages

- `index.html` — Home
- `about.html` — Company, mission, vision, and values
- `services.html` — VAPT, SOC, GRC, and IT support
- `training.html` — Corporate and cybersecurity training
- `contact.html` — Consultation enquiry form

## Run locally

Open `index.html` in a browser, or serve the repository with Python:

```bash
python3 -m http.server 8080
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

The enquiry form opens the visitor's email application with a prefilled message. It does not store or transmit form data to a server. Configure a real contact email before publishing.

## Project structure

```text
assets/
  css/styles.css
  js/config.js
  js/contact.js
  js/main.js
  images/logo-mark.svg
  images/hero-security.svg
```

## Deployment

The site is plain HTML, CSS, JavaScript, and SVG. It has no package dependencies or build step and can be deployed to any static web hosting provider.
