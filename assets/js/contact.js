const config = window.MYSTICYBERS_CONFIG || {};
const contactForm = document.querySelector('#enquiry-form');
const formStatus = document.querySelector('#form-status');
const emailTargets = document.querySelectorAll('[data-contact-email]');
const phoneTargets = document.querySelectorAll('[data-contact-phone]');
const addressTargets = document.querySelectorAll('[data-contact-address]');
const hoursTargets = document.querySelectorAll('[data-contact-hours]');
const contactDetails = document.querySelector('#contact-details');

function applyConfig() {
  if (config.contactEmail) {
    emailTargets.forEach((target) => {
      target.textContent = config.contactEmail;
      if (target.tagName === 'A') target.href = `mailto:${encodeURIComponent(config.contactEmail)}`;
    });
  }

  if (config.phone) {
    phoneTargets.forEach((target) => {
      target.textContent = config.phone;
      if (target.tagName === 'A') target.href = `tel:${config.phone.replace(/[^+\d]/g, '')}`;
    });
  }

  if (config.address) addressTargets.forEach((target) => { target.textContent = config.address; });
  if (config.officeHours) hoursTargets.forEach((target) => { target.textContent = config.officeHours; });

  const detailVisibility = [
    ['[data-contact-email-item]', config.contactEmail],
    ['[data-contact-phone-item]', config.phone],
    ['[data-contact-address-item]', config.address],
    ['[data-contact-hours-item]', config.officeHours]
  ];

  detailVisibility.forEach(([selector, value]) => {
    const item = document.querySelector(selector);
    if (item) item.hidden = !value;
  });

  if (contactDetails && (config.contactEmail || config.phone || config.address || config.officeHours)) {
    contactDetails.hidden = false;
  }
}

applyConfig();

async function loadBackendSettings() {
  try {
    const response = await fetch('/api/public/content');
    if (!response.ok) return;
    const data = await response.json();
    if (data.settings) {
      Object.assign(config, data.settings);
      applyConfig();
    }
  } catch {
    return;
  }
}

loadBackendSettings();

function setFormStatus(message, isError = false) {
  if (!formStatus) return;
  formStatus.textContent = message;
  formStatus.classList.toggle('is-error', isError);
}

if (contactForm) {
  contactForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!contactForm.reportValidity()) return;

    const data = new FormData(contactForm);
    const name = String(data.get('name') || '').trim();
    const email = String(data.get('email') || '').trim();
    const company = String(data.get('company') || '').trim();
    const service = String(data.get('service') || '').trim();
    const message = String(data.get('message') || '').trim();
    const subject = `Website enquiry: ${service || 'Cybersecurity services'}`;
    const body = [
      `Name: ${name}`,
      `Email: ${email}`,
      `Company: ${company || 'Not provided'}`,
      `Service: ${service || 'Not selected'}`,
      '',
      message
    ].join('\n');

    if (!config.contactEmail) {
      setFormStatus('Direct email delivery is not configured yet. Please add the contact email in the backend settings before use.', true);
      return;
    }

    window.location.href = `mailto:${encodeURIComponent(config.contactEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setFormStatus('Your email application should open with the enquiry ready to send.');
  });
}
