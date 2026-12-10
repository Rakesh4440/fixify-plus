import { API_ORIGIN } from '../services/api.js';

export function cn(...classes) {
  return classes.flat().filter(Boolean).join(' ');
}

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export function formatINR(value) {
  if (value === undefined || value === null || value === '' || Number.isNaN(Number(value))) return '';
  return inr.format(Number(value));
}

export function priceLabel(listing) {
  if (!listing?.price && listing?.price !== 0) return 'Price on request';
  const amount = formatINR(listing.price);
  if (listing.type === 'rental') return `${amount} / ${listing.rentalDurationUnit || 'day'}`;
  return `From ${amount}`;
}

export function imageUrl(path) {
  if (!path) return '';
  return path.startsWith('http') ? path : `${API_ORIGIN}${path}`;
}

export function toE164IN(phone) {
  let digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  digits = digits.replace(/^0+/, '');
  if (digits.startsWith('91') && digits.length >= 12) return digits;
  if (digits.length === 10) return `91${digits}`;
  return `91${digits.slice(-10)}`;
}

export function whatsappLink(phone, title) {
  if (!phone) return '';
  const text = `Hi, I found your listing on Fixify+: ${title || ''}`;
  return `https://wa.me/${toE164IN(phone)}?text=${encodeURIComponent(text)}`;
}

export function callLink(phone) {
  return phone ? `tel:${String(phone).replace(/\s/g, '')}` : '';
}

export function ensurePlus91(phone) {
  const s = String(phone || '').trim().replace(/[\s-]/g, '');
  if (!s) return '';
  if (s.startsWith('+')) return s;
  const digits = s.replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length >= 12) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  return `+91${digits.slice(-10)}`;
}

export function locationLabel(item) {
  return [item?.area, item?.city].filter(Boolean).join(', ');
}

export function initials(name = '') {
  return (
    String(name)
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'U'
  );
}

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
export function timeAgo(date) {
  if (!date) return '';
  const diff = (new Date(date).getTime() - Date.now()) / 1000;
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60]
  ];
  for (const [unit, seconds] of units) {
    if (Math.abs(diff) >= seconds) return rtf.format(Math.round(diff / seconds), unit);
  }
  return 'just now';
}

export function formatDateTime(date) {
  if (!date) return '';
  return new Date(date).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatDate(date) {
  if (!date) return '';
  return new Date(date).toLocaleDateString('en-IN', { dateStyle: 'medium' });
}

export function capitalize(value = '') {
  return String(value).replace(/\b\w/g, (c) => c.toUpperCase());
}

export const ROLE_LABELS = {
  user: 'Customer',
  provider: 'Provider',
  community: 'Community provider',
  admin: 'Admin'
};

export const LISTING_ROLES = ['provider', 'community', 'admin'];

/** Password strength 0-4 with a label, used by the register / reset forms. */
export function passwordStrength(password = '') {
  const checks = {
    length: password.length >= 8,
    letter: /[A-Za-z]/.test(password),
    number: /\d/.test(password),
    mixed: /[a-z]/.test(password) && /[A-Z]/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password)
  };
  let score = 0;
  if (checks.length) score += 1;
  if (checks.letter && checks.number) score += 1;
  if (checks.mixed) score += 1;
  if (checks.symbol || password.length >= 12) score += 1;
  const labels = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'];
  return { score, label: labels[score], checks, valid: checks.length && checks.letter && checks.number };
}
