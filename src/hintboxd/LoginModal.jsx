import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, KeyRound, Mail, ShieldCheck, Sparkles, X } from 'lucide-react';
import { postResults } from '../lib/client-utils.js';

export function LoginModal({
  open,
  reasonMessage,
  onClose,
  onAuthenticated,
  onOpenPolicy,
}) {
  const [step, setStep] = useState('email'); // 'email' | 'code'
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [devCode, setDevCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const emailRef = useRef(null);
  const codeRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    setBusy(false);
    const t = setTimeout(() => {
      if (step === 'email') emailRef.current?.focus();
      else codeRef.current?.focus();
    }, 60);
    return () => clearTimeout(t);
  }, [open, step]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleRequestCode = async (e) => {
    e?.preventDefault?.();
    setError('');
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!acceptedPolicies) {
      setError('Please confirm you are 18+ and accept our Privacy Policy, Terms of Service, and Cookie Notice.');
      return;
    }

    setBusy(true);
    try {
      const data = await postResults({
        action: 'auth_request',
        email: trimmed,
        acceptedPolicies: true,
      });
      setEmail(trimmed);
      setCode('');
      setDevCode(data?.devCode || '');
      setCooldown(30);
      setStep('code');
    } catch (err) {
      setError(err?.message || 'Could not send login code. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCode = async (e) => {
    e?.preventDefault?.();
    setError('');
    const cleanCode = code.trim().replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Enter the 6-digit login code sent to your email.');
      return;
    }

    setBusy(true);
    try {
      const data = await postResults({
        action: 'auth_verify',
        email: email.trim().toLowerCase(),
        code: cleanCode,
        acceptedPolicies: true,
      });
      setStep('email');
      setCode('');
      setDevCode('');
      onAuthenticated(data);
    } catch (err) {
      setError(err?.message || 'Verification failed. Please check the code and try again.');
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
                <ShieldCheck size={13} /> PASSWORDLESS EMAIL SIGN-IN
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

            {step === 'email' ? (
              <form onSubmit={handleRequestCode}>
                <h2
                  id="hb-login-title"
                  style={{ fontFamily: "'Playfair Display', serif", margin: '0 0 8px', fontSize: 28 }}
                >
                  Sign in with email
                </h2>
                <p style={{ margin: '0 0 16px', color: 'var(--hb-muted)', fontSize: 14, lineHeight: 1.55 }}>
                  {reasonMessage ||
                    'Sign in to create up to 3 active quiz links and access your reports and gift shortlists from any device.'}
                </p>

                <label className="hb-field-label" htmlFor="hb-login-email">
                  <Mail size={13} /> Your email address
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
                  <Sparkles size={15} /> {busy ? 'Sending code…' : 'Send 6-digit login code'}
                </motion.button>

                <p className="hb-field-hint" style={{ marginTop: 12 }}>
                  No passwords stored. Your recipient never signs in or sees Hintboxd on QuizPop!
                </p>
              </form>
            ) : (
              <form onSubmit={handleVerifyCode}>
                <button
                  type="button"
                  className="hb-btn-ghost"
                  style={{ padding: '4px 0', marginBottom: 8, fontSize: 13 }}
                  onClick={() => {
                    setStep('email');
                    setError('');
                  }}
                >
                  <ArrowLeft size={14} /> Change email
                </button>

                <h2
                  id="hb-login-title"
                  style={{ fontFamily: "'Playfair Display', serif", margin: '0 0 8px', fontSize: 26 }}
                >
                  Enter your 6-digit code
                </h2>
                <p style={{ margin: '0 0 14px', color: 'var(--hb-muted)', fontSize: 14, lineHeight: 1.5 }}>
                  We sent a one-time sign-in code to <strong style={{ color: 'var(--hb-cream)' }}>{email}</strong>. It expires in 10 minutes.
                </p>

                {devCode && (
                  <div className="hb-dev-code-banner" role="status">
                    <span>Local dev preview code (no email provider configured):</span>
                    <strong>{devCode}</strong>
                  </div>
                )}

                <label className="hb-field-label" htmlFor="hb-login-code">
                  <KeyRound size={13} /> 6-digit login code
                </label>
                <input
                  ref={codeRef}
                  id="hb-login-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  className="hb-text-input hb-otp-input"
                  placeholder="000000"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
                  disabled={busy}
                />

                {error && (
                  <div className="hb-form-error" role="alert">
                    {error}
                  </div>
                )}

                <motion.button
                  type="submit"
                  className="hb-btn-primary"
                  style={{ width: '100%', justifyContent: 'center', marginTop: 14 }}
                  disabled={busy || code.length !== 6}
                  whileHover={{ scale: 1.015 }}
                  whileTap={{ scale: 0.98 }}
                >
                  {busy ? 'Verifying…' : 'Verify & continue'}
                </motion.button>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, fontSize: 13 }}>
                  <span style={{ color: 'var(--hb-muted)' }}>Didn’t get it? Check spam or</span>
                  <button
                    type="button"
                    className="hb-inline-policy-link"
                    disabled={busy || cooldown > 0}
                    onClick={handleRequestCode}
                  >
                    {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
