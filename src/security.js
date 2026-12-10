/**
 * Shiv Shakti Flour Mill & Masala Centre - Web Security Architecture
 *
 * PART 1: 5 Layers of Security Across Entire App & Website
 * PART 2: 5 Layers of Firewall / Defense Guards
 * PART 3: 5 Layers of Payment Security (Future-Ready, Currently Gated)
 */

export const PAYMENT_FEATURE_FLAGS = {
  ONLINE_PAYMENT_LIVE: false,
  DEFAULT_PAYMENT_MODE: 'COUNTER_PICKUP_CASH_UPI',
};

// PART 1: Input Validation, Sanitization & Auditability
export function sanitizeInput(input, maxLength = 200) {
  if (!input || typeof input !== 'string') return '';
  const cleaned = input
    .replace(/<[^>]*>/g, '') // Remove HTML/script tags
    .replace(/[<>'\\/\\\\=;]/g, '') // Remove injection characters
    .replace(/(?i)\b(script|javascript|eval|expression|onerror|onload|onclick)\b/gi, '')
    .trim();
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength) : cleaned;
}

export function sanitizeNumber(value, min = 0, max = 1000000) {
  const num = Number(value);
  if (isNaN(num)) return min;
  return Math.min(Math.max(num, min), max);
}

export function logSecurityEvent(tag, eventName, details = '') {
  const safeDetails = sanitizeInput(details, 100);
  console.info(`[SecurityAudit][${tag}] ${eventName} | ${safeDetails}`);
}

// PART 2: Web Firewall & Defense Guards
const lastActionTimestamps = new Map();

export function validateEndpointUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const lower = url.trim().toLowerCase();
  return lower.startsWith('https://') || lower.startsWith('data:') || lower.startsWith('blob:');
}

export function validateOrderPayload(order) {
  if (!order || typeof order !== 'object') return false;
  if (typeof order.totalAmount !== 'number' || order.totalAmount < 0) return false;
  if (!Array.isArray(order.items) && !Array.isArray(order.itemsList)) return false;
  return true;
}

export function isRateLimited(actionKey, cooldownMs = 2500) {
  const now = Date.now();
  const lastTime = lastActionTimestamps.get(actionKey) || 0;
  if (now - lastTime < cooldownMs) {
    return true; // Rate limited!
  }
  lastActionTimestamps.set(actionKey, now);
  return false;
}

export function clearSensitiveSessionData() {
  try {
    localStorage.removeItem('shiv_shakti_user');
    localStorage.removeItem('shiv_shakti_user_email');
    localStorage.removeItem('shiv_shakti_cart');
    sessionStorage.clear();
    logSecurityEvent('SessionGuard', 'Web session cleared successfully');
  } catch (e) {
    console.error('Error clearing web session:', e);
  }
}

// PART 3: Future-Ready Payment Security Architecture
export function calculateAuthoritativeOrderTotal(cartItems, catalog, discountAmount = 0) {
  let calculatedSubtotal = 0;
  for (const [productId, qty] of Object.entries(cartItems)) {
    if (qty <= 0) continue;
    const item = catalog.find((p) => p.id === productId || p.productId === productId);
    if (!item) continue;
    const unitPrice = item.storePrice || item.price || 0;
    calculatedSubtotal += unitPrice * qty;
  }
  const deliveryFee = calculatedSubtotal > 500 || calculatedSubtotal === 0 ? 0 : 30;
  const finalTotal = Math.max(0, calculatedSubtotal + deliveryFee - discountAmount);
  return finalTotal;
}

export function generateIdempotencyKey(userId, timestamp = Date.now()) {
  const randomStr = Math.random().toString(36).substring(2, 10);
  return `idemp_${userId || 'guest'}_${timestamp}_${randomStr}`;
}

export const PAYMENT_STATES = {
  CREATED: 'CREATED',
  PENDING: 'PENDING',
  PAID: 'PAID',
  FAILED: 'FAILED',
  REFUNDED: 'REFUNDED',
};
