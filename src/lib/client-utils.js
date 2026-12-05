// Shared browser utilities (crypto helpers, API calls, clipboard fallback, safe DOM helpers).

export const TOKEN_REGEX = /^[a-f0-9]{64}$/;

export function isValidToken(value) {
  return typeof value === 'string' && TOKEN_REGEX.test(value);
}

export function bytesToHex(bufferOrArray) {
  return Array.from(new Uint8Array(bufferOrArray), (n) => n.toString(16).padStart(2, '0')).join('');
}

export function generateHostSecret() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function derivePlayerToken(hostSecret) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(hostSecret));
  return bytesToHex(digest);
}

export async function postResults(payload) {
  let response;
  try {
    response = await fetch('/.netlify/functions/results', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (networkErr) {
    const err = new Error('Network error. Check your connection and try again.');
    err.code = 'NETWORK_ERROR';
    err.status = 0;
    err.cause = networkErr;
    throw err;
  }

  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    const err = new Error(
      (body && body.message) ||
        (response.status === 404
          ? 'Challenge not found or deleted.'
          : response.status === 409
            ? 'Already submitted.'
            : response.status === 400
              ? 'Invalid request.'
              : 'Server unavailable. Please try again.'),
    );
    err.status = response.status;
    err.code = (body && body.error) || `HTTP_${response.status}`;
    err.body = body;
    throw err;
  }

  return body;
}

/**
 * Reliable copy with modern Clipboard API, legacy textarea fallback, and manual copy fallback.
 */
export async function copyTextWithFallback(text, fallbackContainer = null) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return { copied: true, method: 'clipboard' };
    } catch {
      // Fall through to execCommand fallback
    }
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.top = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand && document.execCommand('copy');
    document.body.removeChild(ta);
    if (ok) return { copied: true, method: 'execCommand' };
  } catch {
    // Fall through to visible manual-select box
  }

  if (fallbackContainer) {
    fallbackContainer.innerHTML = '';
    const label = document.createElement('small');
    label.textContent = 'Clipboard blocked — select and copy below:';
    const box = document.createElement('textarea');
    box.value = text;
    box.readOnly = true;
    box.rows = Math.min(6, Math.max(2, text.split('\n').length));
    box.className = 'copy-fallback-box';
    box.addEventListener('focus', () => box.select());
    fallbackContainer.append(label, box);
    fallbackContainer.hidden = false;
    box.focus();
    box.select();
  }

  return { copied: false, method: 'manual' };
}

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'className') node.className = v;
    else if (k === 'textContent') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v === true) {
      node.setAttribute(k, '');
    } else {
      node.setAttribute(k, String(v));
    }
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === undefined || child === null || child === false) continue;
    node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}
