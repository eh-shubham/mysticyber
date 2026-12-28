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
  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!contactForm.reportValidity()) return;

    const data = new FormData(contactForm);
    const payload = {
      name: String(data.get('name') || '').trim(),
      email: String(data.get('email') || '').trim(),
      company: String(data.get('company') || '').trim(),
      service: String(data.get('service') || '').trim(),
      message: String(data.get('message') || '').trim(),
      website: String(data.get('website') || '').trim()
    };
    const submitButton = contactForm.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;
    setFormStatus('Sending your enquiry…');
    try {
      const response = await fetch('/api/public/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Unable to send your enquiry. Please try again.');
      setFormStatus(result.message || 'Thank you. Your enquiry has been received.');
      if (response.status === 201 && result.emailSent !== false) contactForm.reset();
    } catch (error) {
      const message = error instanceof TypeError
        ? 'Unable to reach the enquiry service. Please try again later.'
        : error.message;
      setFormStatus(message || 'Unable to send your enquiry. Please try again.', true);
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
}
