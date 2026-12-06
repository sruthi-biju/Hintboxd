// Local browser metadata for the Hintboxd host studio ("My links" tab).
// Stores ONLY local convenience metadata (nicknames, INR budget cap, chosen gift, exclusions, expiry).
// For new session-authenticated invitations, NEVER writes long-lived host read secrets to localStorage.
// Legacy #H entries remain readable so existing users keep access.

const STORAGE_KEY = 'hintboxd.host.links.v1';
const DISMISSED_NOTIFS_KEY = 'hintboxd.host.dismissed_notifs.v1';

function getStorage(storageOverride) {
  if (storageOverride) return storageOverride;
  if (typeof localStorage !== 'undefined') return localStorage;
  return null;
}

function getEntryId(item) {
  return item?.invitationId || item?.hostSecret || '';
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

export function getSavedHostLinkById(idOrSecret, storageOverride) {
  if (!idOrSecret) return null;
  return (
    getSavedHostLinks(storageOverride).find(
      (item) => item.invitationId === idOrSecret || item.hostSecret === idOrSecret,
    ) || null
  );
}

// Backward-compatible alias
export function getSavedHostLinkBySecret(hostSecret, storageOverride) {
  return getSavedHostLinkById(hostSecret, storageOverride);
}

export function saveHostLinkEntry(
  {
    invitationId = '',
    hostSecret = '',
    playerToken = '',
    quizId = 'broke-club',
    quizVersion = 2,
    recipientName = '',
    occasion = '',
    budgetMaxInr = null,
    expiresAt = null,
    label = '',
  },
  storageOverride,
) {
  const store = getStorage(storageOverride);
  const keyId = invitationId || hostSecret;
  if (!keyId) return getSavedHostLinks(storageOverride);

  const cleanName = typeof recipientName === 'string' ? recipientName.trim() : '';
  const cleanOccasion = typeof occasion === 'string' ? occasion.trim() : '';
  const existing = getSavedHostLinkById(keyId, storageOverride);
  const resolvedName = cleanName || existing?.recipientName || '';
  const resolvedOccasion = cleanOccasion || existing?.occasion || '';
  const resolvedLabel = resolvedName || label || existing?.label || 'Broke Club Gift Hunt';

  const entry = {
    invitationId: invitationId || existing?.invitationId || '',
    // Only preserve legacy hostSecret if explicitly provided (new session-based invites pass '')
    ...(hostSecret || existing?.hostSecret
      ? { hostSecret: hostSecret || existing?.hostSecret }
      : {}),
    playerToken: playerToken || existing?.playerToken || '',
    quizId: quizId || existing?.quizId || 'broke-club',
    quizVersion: quizVersion || existing?.quizVersion || 2,
    recipientName: resolvedName,
    occasion: resolvedOccasion,
    budgetMaxInr:
      budgetMaxInr !== undefined ? budgetMaxInr : (existing?.budgetMaxInr ?? null),
    chosenGiftId: existing?.chosenGiftId || null,
    chosenGiftTitle: existing?.chosenGiftTitle || null,
    excludedGiftIds: Array.isArray(existing?.excludedGiftIds) ? existing.excludedGiftIds : [],
    shortlistIds: Array.isArray(existing?.shortlistIds) ? existing.shortlistIds : null,
    excludedReasons: existing?.excludedReasons || {},
    revoked: Boolean(existing?.revoked),
    label: resolvedLabel,
    createdAt: existing?.createdAt || new Date().toISOString(),
    expiresAt: expiresAt || existing?.expiresAt || null,
  };

  const list = getSavedHostLinks(storageOverride).filter(
    (item) => getEntryId(item) !== keyId && item.hostSecret !== keyId && item.invitationId !== keyId,
  );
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

export function updateHostLinkMetadata(idOrSecret, patch, storageOverride) {
  const store = getStorage(storageOverride);
  const list = getSavedHostLinks(storageOverride).map((item) => {
    if (item.invitationId !== idOrSecret && item.hostSecret !== idOrSecret) return item;
    const nextName =
      patch.recipientName !== undefined
        ? String(patch.recipientName || '').trim()
        : item.recipientName || '';
    const nextOccasion =
      patch.occasion !== undefined
        ? String(patch.occasion || '').trim()
        : item.occasion || '';
    return {
      ...item,
      ...patch,
      recipientName: nextName,
      occasion: nextOccasion,
      label: nextName || item.label || 'Broke Club Gift Hunt',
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

export function updateHostLinkRecipient(
  idOrSecret,
  { recipientName = '', occasion },
  storageOverride,
) {
  return updateHostLinkMetadata(idOrSecret, { recipientName, occasion }, storageOverride);
}

export function removeSavedHostLink(idOrSecret, storageOverride) {
  const store = getStorage(storageOverride);
  const list = getSavedHostLinks(storageOverride).filter(
    (item) => item.invitationId !== idOrSecret && item.hostSecret !== idOrSecret,
  );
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

export function dismissInsightNotification(idOrSecret, storageOverride) {
  const store = getStorage(storageOverride);
  const existing = getDismissedInsightSecrets(storageOverride);
  if (existing.includes(idOrSecret)) return existing;
  const next = [idOrSecret, ...existing].slice(0, 80);
  if (store) {
    try {
      store.setItem(DISMISSED_NOTIFS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}
