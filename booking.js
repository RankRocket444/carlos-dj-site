'use strict';

const form         = document.getElementById('booking-form');
const formCard     = document.getElementById('form-card');
const errorBanner  = document.getElementById('booking-error-banner');
const errorText    = document.getElementById('error-banner-text');
const submitBtn    = document.getElementById('btn-submit');
const dateInput    = document.getElementById('field-date');
const modalOverlay = document.getElementById('modal-overlay');
const modalClose   = document.getElementById('modal-close');

// IDs of every required field, in top-to-bottom order
const fieldIds = [
  'field-name',
  'field-email',
  'field-date',
  'field-type',
  'field-venue',
  'field-budget',
  'field-details',
];

// Set today as the earliest selectable date
const today = new Date().toISOString().split('T')[0];
dateInput.setAttribute('min', today);

// ── Validation ────────────────────────────────────────────────────────────────

function getError(el) {
  const val = el.value.trim();
  if (!val) return `${el.dataset.label} is required.`;
  if (el.type === 'email' && el.validity.typeMismatch) return 'Please enter a valid email address.';
  if (el.type === 'date' && el.value < today) return 'Please choose a future date.';
  return '';
}

function showFieldError(el, message) {
  el.classList.add('input-invalid');
  const errEl = document.getElementById(el.id.replace('field-', 'error-'));
  if (errEl) errEl.textContent = message;
}

function clearFieldError(el) {
  el.classList.remove('input-invalid');
  const errEl = document.getElementById(el.id.replace('field-', 'error-'));
  if (errEl) errEl.textContent = '';
}

// Clear each field's error as soon as the user corrects it
fieldIds.forEach(id => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('input',  () => clearFieldError(el));
  el.addEventListener('change', () => clearFieldError(el));
});

// ── Button helpers ────────────────────────────────────────────────────────────

function setButtonLoading() {
  submitBtn.disabled  = true;
  submitBtn.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span>Sending…';
}

function resetButton() {
  submitBtn.disabled  = false;
  submitBtn.innerHTML = 'Send Booking Request';
}

// ── Modal ─────────────────────────────────────────────────────────────────────

function openModal() {
  formCard.hidden        = true;
  modalOverlay.hidden    = false;
  document.body.style.overflow = 'hidden';
  modalClose.focus();
}

modalClose.addEventListener('click', () => {
  location.reload();
});

// ── Submission ────────────────────────────────────────────────────────────────

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorBanner.hidden = true;

  // Validate all fields before touching the network
  let valid = true;
  fieldIds.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const msg = getError(el);
    if (msg) {
      showFieldError(el, msg);
      valid = false;
    } else {
      clearFieldError(el);
    }
  });

  if (!valid) return;

  setButtonLoading();

  try {
    const response = await fetch(form.action, {
      method:  'POST',
      headers: { 'Accept': 'application/json' },
      body:    new FormData(form),
    });

    if (response.ok) {
      openModal();
    } else {
      const data = await response.json().catch(() => ({}));
      errorText.textContent = data.error || 'Submission failed. Please try again.';
      errorBanner.hidden    = false;
      resetButton();
    }
  } catch {
    errorText.textContent = 'Network error. Please check your connection and try again.';
    errorBanner.hidden    = false;
    resetButton();
  }
});
