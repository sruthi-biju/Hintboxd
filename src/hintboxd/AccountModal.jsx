import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, KeyRound, LogOut, ShieldCheck, Trash2, UserCheck, X } from 'lucide-react';

export function AccountModal({
  open,
  user,
  activeLinkCount = 0,
  maxActiveLinks = 3,
  busy = false,
  onClose,
  onLogout,
  onLogoutAllDevices,
  onChangePassword,
  onDeleteAccount,
  onOpenPolicy,
}) {
  const [showChangePw, setShowChangePw] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  const [showDeleteZone, setShowDeleteZone] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteErr, setDeleteErr] = useState('');

  if (!user) return null;

  const pct = Math.min(100, Math.round((activeLinkCount / Math.max(1, maxActiveLinks)) * 100));

  const handleChangePwSubmit = async (e) => {
    e.preventDefault();
    setPwErr('');
    setPwMsg('');
    if (newPw.length < 8 || !/[a-zA-Z]/.test(newPw) || !/\d/.test(newPw)) {
      setPwErr('New password must be at least 8 characters and include a letter and a number.');
      return;
    }
    const res = await onChangePassword?.(currentPw, newPw);
    if (res?.ok) {
      setCurrentPw('');
      setNewPw('');
      setShowChangePw(false);
      setPwMsg('Password updated. Other devices have been signed out.');
    } else {
      setPwErr(res?.message || 'Could not update password.');
    }
  };

  const handleDeleteSubmit = async (e) => {
    e.preventDefault();
    setDeleteErr('');
    if (confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
      setDeleteErr('Please type your exact account email to confirm permanent deletion.');
      return;
    }
    if (!deletePassword) {
      setDeleteErr('Please enter your password to confirm deletion.');
      return;
    }
    const res = await onDeleteAccount(confirmEmail.trim().toLowerCase(), deletePassword);
    if (res?.ok) {
      setShowDeleteZone(false);
      setConfirmEmail('');
      setDeletePassword('');
    } else {
      setDeleteErr(res?.message || 'Could not delete account right now.');
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="hb-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="hb-account-title"
        >
          <motion.div
            className="hb-modal"
            style={{ maxWidth: 480 }}
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span className="hb-eyebrow" style={{ marginBottom: 0 }}>
                <UserCheck size={13} /> YOUR ACCOUNT &amp; DATA
              </span>
              <button type="button" className="hb-icon-close" onClick={onClose} aria-label="Close account modal">
                <X size={16} />
              </button>
            </div>

            <h2
              id="hb-account-title"
              style={{ fontFamily: "'Playfair Display', serif", margin: '0 0 4px', fontSize: 26, wordBreak: 'break-word' }}
            >
              {user.email}
            </h2>
            <p style={{ margin: '0 0 16px', color: 'var(--hb-muted)', fontSize: 13 }}>
              Signed in across devices · Policies accepted {user.policyVersion || 'v1.1'}
            </p>

            {/* Active link quota bar */}
            <div className="hb-quota-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 700 }}>Active quiz links</span>
                <span className="hb-pill free" style={{ margin: 0 }}>
                  {activeLinkCount} / {maxActiveLinks} active
                </span>
              </div>
              <div className="hb-quota-track" aria-hidden="true">
                <div className="hb-quota-fill" style={{ width: `${pct}%` }} />
              </div>
              <p style={{ margin: '8px 0 0', fontSize: 12.5, color: 'var(--hb-muted)', lineHeight: 1.45 }}>
                You can keep up to {maxActiveLinks} active links at a time. Revoking or deleting a link frees a slot immediately.
              </p>
            </div>

            {/* Session controls */}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
              <button
                type="button"
                className="hb-btn-secondary"
                style={{ flex: 1, justifyContent: 'center' }}
                disabled={busy}
                onClick={onLogout}
              >
                <LogOut size={14} /> Sign out
              </button>
              <button
                type="button"
                className="hb-btn-secondary"
                style={{ flex: 1, justifyContent: 'center' }}
                disabled={busy}
                onClick={onLogoutAllDevices}
              >
                <ShieldCheck size={14} /> Sign out all devices
              </button>
            </div>

            {/* Change password */}
            <div style={{ marginTop: 12 }}>
              {pwMsg && (
                <div className="hb-dev-code-banner" role="status" style={{ marginBottom: 10 }}>
                  <span>{pwMsg}</span>
                </div>
              )}
              {!showChangePw ? (
                <button
                  type="button"
                  className="hb-btn-secondary"
                  style={{ width: '100%', justifyContent: 'center' }}
                  disabled={busy}
                  onClick={() => {
                    setShowChangePw(true);
                    setPwMsg('');
                    setPwErr('');
                  }}
                >
                  <KeyRound size={14} /> Change password
                </button>
              ) : (
                <form onSubmit={handleChangePwSubmit} className="hb-quota-card" style={{ marginTop: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Change password</div>
                  <input
                    type="password"
                    autoComplete="current-password"
                    className="hb-text-input"
                    placeholder="Current password"
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    disabled={busy}
                  />
                  <input
                    type="password"
                    autoComplete="new-password"
                    className="hb-text-input"
                    placeholder="New password (8+ chars, letter + number)"
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    disabled={busy}
                  />
                  {pwErr && (
                    <div className="hb-form-error" role="alert" style={{ marginTop: 4, marginBottom: 8 }}>
                      {pwErr}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="hb-btn-secondary"
                      onClick={() => {
                        setShowChangePw(false);
                        setCurrentPw('');
                        setNewPw('');
                        setPwErr('');
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="hb-btn-primary"
                      style={{ flex: 1, justifyContent: 'center', padding: '9px 14px', fontSize: 13.5 }}
                      disabled={busy}
                    >
                      {busy ? 'Updating…' : 'Update password'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Policy links */}
            <div className="hb-account-policies">
              <button type="button" className="hb-inline-policy-link" onClick={() => onOpenPolicy?.('privacy')}>
                Privacy Policy
              </button>
              <span>·</span>
              <button type="button" className="hb-inline-policy-link" onClick={() => onOpenPolicy?.('terms')}>
                Terms of Service
              </button>
              <span>·</span>
              <button type="button" className="hb-inline-policy-link" onClick={() => onOpenPolicy?.('security')}>
                Security
              </button>
              <span>·</span>
              <button type="button" className="hb-inline-policy-link" onClick={() => onOpenPolicy?.('cookies')}>
                Cookies
              </button>
            </div>

            {/* Danger zone: Permanent account & data deletion */}
            <div className="hb-danger-zone">
              {!showDeleteZone ? (
                <button
                  type="button"
                  className="hb-btn-danger"
                  style={{ width: '100%', justifyContent: 'center' }}
                  disabled={busy}
                  onClick={() => setShowDeleteZone(true)}
                >
                  <Trash2 size={14} /> Delete my account & all links
                </button>
              ) : (
                <form onSubmit={handleDeleteSubmit}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#ff9090', fontWeight: 700, fontSize: 13.5, marginBottom: 6 }}>
                    <AlertTriangle size={15} /> Permanently delete account?
                  </div>
                  <p style={{ margin: '0 0 10px', fontSize: 12.5, color: 'var(--hb-muted)', lineHeight: 1.5 }}>
                    This immediately deletes your email account, signs out all devices, and permanently erases every quiz link and gift shortlist stored under your account. This cannot be undone.
                  </p>
                  <input
                    type="email"
                    className="hb-text-input"
                    placeholder={`Type ${user.email} to confirm`}
                    value={confirmEmail}
                    onChange={(e) => setConfirmEmail(e.target.value)}
                    disabled={busy}
                  />
                  <input
                    type="password"
                    autoComplete="current-password"
                    className="hb-text-input"
                    placeholder="Enter your password to confirm"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    disabled={busy}
                  />
                  {deleteErr && (
                    <div className="hb-form-error" role="alert" style={{ marginTop: 4, marginBottom: 8 }}>
                      {deleteErr}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                    <button
                      type="button"
                      className="hb-btn-secondary"
                      onClick={() => {
                        setShowDeleteZone(false);
                        setConfirmEmail('');
                        setDeletePassword('');
                        setDeleteErr('');
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="hb-btn-danger"
                      style={{ flex: 1, justifyContent: 'center' }}
                      disabled={busy}
                    >
                      {busy ? 'Deleting…' : 'Confirm permanent deletion'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
