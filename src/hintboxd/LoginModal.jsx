import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, Sparkles, X } from 'lucide-react';
import { postResults } from '../lib/client-utils.js';

export function LoginModal({
  open,
  reasonMessage,
  onClose,
  onAuthenticated,
  onOpenPolicy,
}) {
  const [mode, setMode] = useState('signup'); // 'signin' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const emailRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    setBusy(false);
    setPassword('');
    setConfirmPassword('');
    const t = setTimeout(() => {
      emailRef.current?.focus();
    }, 60);
    return () => clearTimeout(t);
  }, [open]);

  const switchMode = (nextMode) => {
    if (busy) return;
    setMode(nextMode);
    setError('');
    setConfirmPassword('');
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    setError('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'signup') {
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
      if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
        setError('Password must include at least one letter and one number.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      if (!acceptedPolicies) {
        setError('Please confirm you are 18+ and accept our Privacy Policy, Terms of Service, and Cookie Notice.');
        return;
      }
    } else if (!password) {
      setError('Please enter your password.');
      return;
    }

    setBusy(true);
    try {
      const payload =
        mode === 'signup'
          ? {
              action: 'auth_signup',
              email: trimmedEmail,
              password,
              acceptedPolicies: true,
            }
          : {
              action: 'auth_login',
              email: trimmedEmail,
              password,
            };

      const data = await postResults(payload);
      setPassword('');
      setConfirmPassword('');
      onAuthenticated(data);
    } catch (err) {
      setError(err?.message || 'Could not sign in right now. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleClose = () => {
    if (busy) return;
    setError('');
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="hb-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="hb-login-title"
        >
          <motion.div
            className="hb-modal"
            style={{ maxWidth: 460 }}
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span className="hb-eyebrow" style={{ marginBottom: 0 }}>
                <ShieldCheck size={13} /> CROSS-DEVICE ACCOUNT
              </span>
              <button
                type="button"
                className="hb-icon-close"
                onClick={handleClose}
                aria-label="Close sign in"
              >
                <X size={16} />
              </button>
            </div>

            <div className="hb-auth-switch" role="tablist" aria-label="Account mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                className={`hb-auth-switch-btn ${mode === 'signup' ? 'active' : ''}`}
                onClick={() => switchMode('signup')}
              >
                Create account
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                className={`hb-auth-switch-btn ${mode === 'signin' ? 'active' : ''}`}
                onClick={() => switchMode('signin')}
              >
                Sign in
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <h2
                id="hb-login-title"
                style={{ fontFamily: "'Playfair Display', serif", margin: '0 0 8px', fontSize: 26 }}
              >
                {mode === 'signup' ? 'Create your giver account' : 'Welcome back'}
              </h2>
              <p style={{ margin: '0 0 16px', color: 'var(--hb-muted)', fontSize: 13.5, lineHeight: 1.55 }}>
                {reasonMessage ||
                  'Sign in to create up to 3 active quiz links and access your reports and gift shortlists from any device.'}
              </p>

              <label className="hb-field-label" htmlFor="hb-login-email">
                <Mail size={13} /> Email address
              </label>
              <input
                ref={emailRef}
                id="hb-login-email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                className="hb-text-input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
              />

              <label className="hb-field-label" htmlFor="hb-login-password">
                <Lock size={13} /> Password
              </label>
              <div className="hb-password-wrap">
                <input
                  id="hb-login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  minLength={mode === 'signup' ? 8 : 1}
                  maxLength={128}
                  className="hb-text-input"
                  style={{ paddingRight: 44 }}
                  placeholder={mode === 'signup' ? 'At least 8 chars (letter + number)' : 'Enter your password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={busy}
                />
                <button
                  type="button"
                  className="hb-password-toggle"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              {mode === 'signup' && (
                <>
                  <label className="hb-field-label" htmlFor="hb-login-confirm">
                    <Lock size={13} /> Confirm password
                  </label>
                  <input
                    id="hb-login-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    maxLength={128}
                    className="hb-text-input"
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={busy}
                  />

                  <label className="hb-policy-check" htmlFor="hb-policy-accept">
                    <input
                      id="hb-policy-accept"
                      type="checkbox"
                      checked={acceptedPolicies}
                      onChange={(e) => setAcceptedPolicies(e.target.checked)}
                      disabled={busy}
                    />
                    <span>
                      I confirm I am 18+ and agree to the{' '}
                      <button
                        type="button"
                        className="hb-inline-policy-link"
                        onClick={() => onOpenPolicy?.('privacy')}
                      >
                        Privacy Policy
                      </button>
                      ,{' '}
                      <button
                        type="button"
                        className="hb-inline-policy-link"
                        onClick={() => onOpenPolicy?.('terms')}
                      >
                        Terms of Service
                      </button>
                      , and{' '}
                      <button
                        type="button"
                        className="hb-inline-policy-link"
                        onClick={() => onOpenPolicy?.('cookies')}
                      >
                        Cookie Notice
                      </button>
                      .
                    </span>
                  </label>
                </>
              )}

              {error && (
                <div className="hb-form-error" role="alert">
                  {error}
                </div>
              )}

              <motion.button
                type="submit"
                className="hb-btn-primary"
                style={{ width: '100%', justifyContent: 'center', marginTop: 14 }}
                disabled={busy}
                whileHover={{ scale: 1.015 }}
                whileTap={{ scale: 0.98 }}
              >
                <Sparkles size={15} />{' '}
                {busy
                  ? mode === 'signup'
                    ? 'Creating account…'
                    : 'Signing in…'
                  : mode === 'signup'
                    ? 'Create account & continue'
                    : 'Sign in'}
              </motion.button>

              <p className="hb-field-hint" style={{ marginTop: 12 }}>
                Your recipient never creates an account or sees Hintboxd on QuizPop!. Passwords are salted and hashed with <code>scrypt</code>.
              </p>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
