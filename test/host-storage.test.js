import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dismissInsightNotification,
  getDismissedInsightSecrets,
  getSavedHostLinkBySecret,
  getSavedHostLinks,
  removeSavedHostLink,
  saveHostLinkEntry,
  updateHostLinkRecipient,
} from '../src/lib/host-storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('host-storage saves recipient name & occasion, supports renaming, and deletes cleanly', () => {
  const storage = createMemoryStorage();
  const secretA = 'a'.repeat(64);
  const secretB = 'b'.repeat(64);

  saveHostLinkEntry(
    {
      hostSecret: secretA,
      playerToken: '1'.repeat(64),
      recipientName: '  Maya  ',
      occasion: '  Birthday · Dec 30 ',
    },
    storage,
  );
  saveHostLinkEntry(
    {
      hostSecret: secretB,
      playerToken: '2'.repeat(64),
      recipientName: '',
    },
    storage,
  );

  const list = getSavedHostLinks(storage);
  assert.equal(list.length, 2);

  const entryA = getSavedHostLinkBySecret(secretA, storage);
  assert.equal(entryA.recipientName, 'Maya');
  assert.equal(entryA.occasion, 'Birthday · Dec 30');
  assert.equal(entryA.label, 'Maya');

  const entryB = getSavedHostLinkBySecret(secretB, storage);
  assert.equal(entryB.recipientName, '');
  assert.equal(entryB.label, 'Broke Club Gift Hunt');

  // Rename recipient B later
  updateHostLinkRecipient(secretB, { recipientName: 'Alex', occasion: 'Graduation' }, storage);
  const renamedB = getSavedHostLinkBySecret(secretB, storage);
  assert.equal(renamedB.recipientName, 'Alex');
  assert.equal(renamedB.occasion, 'Graduation');
  assert.equal(renamedB.label, 'Alex');

  // Remove A leaves B intact
  removeSavedHostLink(secretA, storage);
  assert.equal(getSavedHostLinks(storage).length, 1);
  assert.equal(getSavedHostLinkBySecret(secretA, storage), null);
  assert.equal(getSavedHostLinkBySecret(secretB, storage).recipientName, 'Alex');
});

test('dismissInsightNotification persists and deduplicates dismissed notification secrets', () => {
  const storage = createMemoryStorage();
  const secret = 'c'.repeat(64);

  assert.deepEqual(getDismissedInsightSecrets(storage), []);
  dismissInsightNotification(secret, storage);
  dismissInsightNotification(secret, storage);
  assert.deepEqual(getDismissedInsightSecrets(storage), [secret]);
});
