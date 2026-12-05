// Local browser convenience bookmarks for the Hintboxd host dashboard ("My links" tab).
// Stored strictly in localStorage on this browser; URL bookmarks remain the source of truth.

const STORAGE_KEY = 'hintboxd.host.links.v1';

export function getSavedHostLinks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHostLinkEntry({ hostSecret, playerToken, quizId = 'broke-club', label = '' }) {
  try {
    const list = getSavedHostLinks().filter((item) => item.hostSecret !== hostSecret);
    list.unshift({
      hostSecret,
      playerToken,
      quizId,
      label: label || 'Broke Club Challenge',
      createdAt: new Date().toISOString(),
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 30)));
    return list;
  } catch {
    return [];
  }
}

export function removeSavedHostLink(hostSecret) {
  try {
    const list = getSavedHostLinks().filter((item) => item.hostSecret !== hostSecret);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return list;
  } catch {
    return [];
  }
}
