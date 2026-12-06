// Local browser convenience bookmarks for the Hintboxd host studio ("My links" tab).
// Stored strictly in localStorage on this browser (never sent to the server or player).
// URL bookmarks (/host/#H) remain the authoritative backup.

const STORAGE_KEY = 'hintboxd.host.links.v1';
const DISMISSED_NOTIFS_KEY = 'hintboxd.host.dismissed_notifs.v1';

function getStorage(storageOverride) {
  if (storageOverride) return storageOverride;
  if (typeof localStorage !== 'undefined') return localStorage;
  return null;
}

export function getSavedHostLinks(storageOverride) {
  const store = getStorage(storageOverride);
  if (!store) return [];
  try {
    const raw = store.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getSavedHostLinkBySecret(hostSecret, storageOverride) {
  return getSavedHostLinks(storageOverride).find((item) => item.hostSecret === hostSecret) || null;
}

export function saveHostLinkEntry(
  { hostSecret, playerToken, quizId = 'broke-club', recipientName = '', occasion = '', label = '' },
  storageOverride,
) {
  const store = getStorage(storageOverride);
  const cleanName = typeof recipientName === 'string' ? recipientName.trim() : '';
  const cleanOccasion = typeof occasion === 'string' ? occasion.trim() : '';
  const existing = getSavedHostLinkBySecret(hostSecret, storageOverride);
  const resolvedName = cleanName || existing?.recipientName || '';
  const resolvedOccasion = cleanOccasion || existing?.occasion || '';
  const resolvedLabel =
    resolvedName || label || existing?.label || 'Broke Club Gift Hunt';

  const entry = {
    hostSecret,
    playerToken: playerToken || existing?.playerToken || '',
    quizId,
    recipientName: resolvedName,
    occasion: resolvedOccasion,
    label: resolvedLabel,
    createdAt: existing?.createdAt || new Date().toISOString(),
  };

  const list = getSavedHostLinks(storageOverride).filter((item) => item.hostSecret !== hostSecret);
  list.unshift(entry);
  const trimmed = list.slice(0, 40);

  if (store) {
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore storage quota errors
    }
  }
  return trimmed;
}

export function updateHostLinkRecipient(
  hostSecret,
  { recipientName = '', occasion },
  storageOverride,
) {
  const store = getStorage(storageOverride);
  const cleanName = typeof recipientName === 'string' ? recipientName.trim() : '';
  const list = getSavedHostLinks(storageOverride).map((item) => {
    if (item.hostSecret !== hostSecret) return item;
    const nextOccasion =
      occasion !== undefined
        ? (typeof occasion === 'string' ? occasion.trim() : '')
        : item.occasion || '';
    return {
      ...item,
      recipientName: cleanName,
      occasion: nextOccasion,
      label: cleanName || item.label || 'Broke Club Gift Hunt',
    };
  });

  if (store) {
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignore storage quota errors
    }
  }
  return list;
}

export function removeSavedHostLink(hostSecret, storageOverride) {
  const store = getStorage(storageOverride);
  const list = getSavedHostLinks(storageOverride).filter((item) => item.hostSecret !== hostSecret);
  if (store) {
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignore storage quota errors
    }
  }
  return list;
}

export function getDismissedInsightSecrets(storageOverride) {
  const store = getStorage(storageOverride);
  if (!store) return [];
  try {
    const raw = store.getItem(DISMISSED_NOTIFS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function dismissInsightNotification(hostSecret, storageOverride) {
  const store = getStorage(storageOverride);
  const existing = getDismissedInsightSecrets(storageOverride);
  if (existing.includes(hostSecret)) return existing;
  const next = [hostSecret, ...existing].slice(0, 80);
  if (store) {
    try {
      store.setItem(DISMISSED_NOTIFS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}
