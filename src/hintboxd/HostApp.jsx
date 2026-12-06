import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Gift,
  KeyRound,
  LogIn,
  Pencil,
  Play,
  RefreshCw,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  XCircle,
} from 'lucide-react';
import { formatMoney as formatMoneyV1 } from '../lib/broke-club-v1.js';
import { formatMoney as formatMoneyV2 } from '../lib/broke-club-v2.js';
import {
  CHALLENGES,
  DEFAULT_QUIZ_ID,
  getActiveChallenges,
  getChallengeById,
} from '../lib/challenges-catalog.js';
import { analyzeSubmission } from '../lib/host-analysis.js';
import { POSTER_MANIFEST } from '../lib/poster-manifest.js';
import { ResponsiveImage } from '../components/ResponsiveImage.jsx';
import { MAX_ACTIVE_LINKS, decodeStoredRecord, isValidInvitationId, isValidToken } from '../lib/record-codec.js';
import {
  copyTextWithFallback,
  derivePlayerToken,
  generateIdempotencyKey,
  postResults,
} from '../lib/client-utils.js';
import {
  dismissInsightNotification,
  getDismissedInsightSecrets,
  getSavedHostLinkById,
  getSavedHostLinks,
  removeSavedHostLink,
  saveHostLinkEntry,
  updateHostLinkMetadata,
  updateHostLinkRecipient,
} from '../lib/host-storage.js';
import { HintboxdLogo } from './HintboxdLogo.jsx';
import { ScrollBackdrop } from './ScrollBackdrop.jsx';
import { GiftHero } from './GiftHero.jsx';
import { HowItWorksTutorial } from './HowItWorksTutorial.jsx';
import { PosterCarousel3D } from './PosterCarousel3D.jsx';
import { ClueArcShowcase } from './ClueArcShowcase.jsx';
import { HintboxdFooter } from './HintboxdFooter.jsx';
import { PreviewModal } from './PreviewModal.jsx';
import { CreateLinkModal } from './CreateLinkModal.jsx';
import { InsightsNotification } from './InsightsNotification.jsx';
import { ReportProgress, ShortlistReport, VerdictOnlyIdeas } from './ShortlistReport.jsx';
import { LoginModal } from './LoginModal.jsx';
import { AccountModal } from './AccountModal.jsx';
import { PoliciesView } from './PoliciesView.jsx';

function formatTime(date) {
  if (!date) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function formatExpiryShort(iso) {
  if (!iso) return '30-day link';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '30-day link';
  return `Expires ${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`;
}

function parseRouteHash(rawHash) {
  const clean = (rawHash || '').replace(/^#/, '').trim();
  if (!clean) return { mode: 'none', id: '' };
  if (clean.startsWith('inv:')) {
    const invId = clean.slice(4).toLowerCase();
    return isValidInvitationId(invId)
      ? { mode: 'session', id: invId }
      : { mode: 'invalid', id: clean };
  }
  const lowered = clean.toLowerCase();
  if (isValidToken(lowered)) {
    return { mode: 'legacy', id: lowered };
  }
  return { mode: 'invalid', id: clean };
}

function CopyFallbackBox({ text }) {
  if (!text) return null;
  return (
    <div style={{ marginTop: 8 }}>
      <small style={{ color: 'var(--hb-gold)', display: 'block', marginBottom: 4 }}>
        Clipboard blocked — select and copy manually:
      </small>
      <textarea
        className="hb-input"
        readOnly
        rows={2}
        value={text}
        onFocus={(e) => e.target.select()}
      />
    </div>
  );
}

export function HostApp() {
  const activeChallenges = getActiveChallenges();
  const primaryQuiz = getChallengeById(DEFAULT_QUIZ_ID);

  const [tab, setTab] = useState('discover');
  const [activeIndex, setActiveIndex] = useState(0);
  const [preview, setPreview] = useState(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createEntryStep, setCreateEntryStep] = useState('intro');
  const [createError, setCreateError] = useState('');
  const createIdemRef = useRef('');

  const [csrfToken, setCsrfToken] = useState('');
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [activeLinkCount, setActiveLinkCount] = useState(0);
  const [maxActiveLinks, setMaxActiveLinks] = useState(MAX_ACTIVE_LINKS);
  const [accountLinks, setAccountLinks] = useState([]);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginReason, setLoginReason] = useState('');
  const postLoginActionRef = useRef(null);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [activePolicy, setActivePolicy] = useState('privacy');
  const [accountBanner, setAccountBanner] = useState('');

  const [savedLinks, setSavedLinks] = useState(() => getSavedHostLinks());
  const [dismissedNotifs, setDismissedNotifs] = useState(() => getDismissedInsightSecrets());
  const [linkStatuses, setLinkStatuses] = useState({});
  const [checkingAllLinks, setCheckingAllLinks] = useState(false);
  const lastLinksRefreshRef = useRef(0);

  const [editingId, setEditingId] = useState('');
  const [editNameDraft, setEditNameDraft] = useState('');
  const [editOccasionDraft, setEditOccasionDraft] = useState('');
  const [copiedLinkId, setCopiedLinkId] = useState('');

  // Active report state (supports both session-owned `inv:<id>` and legacy `#<H>`)
  const [activeTarget, setActiveTarget] = useState(() =>
    typeof window !== 'undefined' ? parseRouteHash(window.location.hash) : { mode: 'none', id: '' },
  );
  const activeTargetRef = useRef(activeTarget);
  activeTargetRef.current = activeTarget;
  const latestReqIdRef = useRef(0);

  const [playerUrl, setPlayerUrl] = useState('');
  const [hostUrl, setHostUrl] = useState('');
  const [view, setView] = useState('studio'); // 'studio' | 'invalid' | 'panel' | 'deleted'
  const [busy, setBusy] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);
  const [error, setError] = useState(null);
  const [record, setRecord] = useState(null);
  const [lastChecked, setLastChecked] = useState(null);

  const [copiedPlayer, setCopiedPlayer] = useState(false);
  const [copiedHost, setCopiedHost] = useState(false);
  const [shareFeedback, setShareFeedback] = useState('');
  const [playerFallback, setPlayerFallback] = useState('');
  const [hostFallback, setHostFallback] = useState('');

  const mapServerItemToLink = useCallback((item) => {
    const meta = item.hostMeta || {};
    return {
      invitationId: item.invitationId,
      playerToken: item.playerToken || item.invitationId,
      quizId: item.quizId || DEFAULT_QUIZ_ID,
      quizVersion: item.quizVersion || 2,
      createdAt: item.createdAt || null,
      submittedAt: item.submittedAt || null,
      expiresAt: item.expiresAt || null,
      status: item.status || 'waiting',
      hasAnswers: Boolean(item.hasAnswers || item.status === 'submitted'),
      verdict: item.verdict || null,
      revoked: item.status === 'revoked',
      recipientName: meta.recipientName || '',
      occasion: meta.occasion || '',
      budgetMaxInr: meta.budgetMaxInr ?? null,
      chosenGiftId: meta.chosenGiftId || null,
      excludedGiftIds: Array.isArray(meta.excludedGiftIds) ? meta.excludedGiftIds : [],
      shortlistIds: meta.shortlistIds ?? null,
      excludedReasons: meta.replacementReasons || {},
      label: meta.recipientName || `Broke Club · ${item.createdAt ? new Date(item.createdAt).toLocaleDateString() : ''}`,
      serverSynced: true,
    };
  }, []);

  // Load authenticated email session on mount (NEVER auto-creates anonymous sessions)
  const checkSession = useCallback(async () => {
    try {
      const res = await postResults({ action: 'session' });
      if (res && res.authenticated && res.user) {
        setUser(res.user);
        setCsrfToken(res.csrfToken || '');
        setActiveLinkCount(res.activeLinkCount ?? 0);
        setMaxActiveLinks(res.maxActiveLinks ?? MAX_ACTIVE_LINKS);
        setAuthChecked(true);
        return res;
      }
      setUser(null);
      setCsrfToken('');
      setActiveLinkCount(0);
      setMaxActiveLinks(res?.maxActiveLinks ?? MAX_ACTIVE_LINKS);
      setAccountLinks([]);
    } catch {
      // Allow read-only browsing when offline
    } finally {
      setAuthChecked(true);
    }
    return null;
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  // Combined cross-device account links + any legacy #H local bookmarks
  const legacyOnlyLinks = savedLinks.filter((e) => Boolean(e.hostSecret));
  const visibleLinks = user ? [...accountLinks, ...legacyOnlyLinks] : legacyOnlyLinks;

  const refreshResults = useCallback(
    async (targetOverride, { silent = false, signal = undefined } = {}) => {
      const target = targetOverride || activeTargetRef.current;
      if (!target || target.mode === 'none' || target.mode === 'invalid') return;

      const reqId = ++latestReqIdRef.current;
      if (!silent) {
        setLoadingReport(true);
        setError(null);
      }

      try {
        const payload =
          target.mode === 'legacy'
            ? { action: 'read', key: target.id }
            : { action: 'read', invitationId: target.id };
        const data = await postResults(payload, { signal });
        if (reqId !== latestReqIdRef.current) return;
        const decoded = data.outcome ? data : decodeStoredRecord(data);
        const mergedRecord = {
          ...decoded,
          hostMeta: data.hostMeta || decoded.hostMeta || null,
          playerToken: data.playerToken || target.id,
        };
        setRecord(mergedRecord);
        if (target.mode === 'session' && mergedRecord.playerToken) {
          setPlayerUrl(`${window.location.origin}/play.html#${mergedRecord.playerToken}`);
        }
        setError(null);
        setLastChecked(new Date());

        const entryKey = target.id;
        setLinkStatuses((prev) => ({
          ...prev,
          [entryKey]: {
            status: mergedRecord.status || (mergedRecord.answers ? 'submitted' : 'waiting'),
            hasAnswers: Boolean(mergedRecord.answers),
            verdict: mergedRecord.outcome?.verdict || null,
            expiresAt: mergedRecord.expiresAt || null,
          },
        }));
        if (mergedRecord.answers) {
          setDismissedNotifs(dismissInsightNotification(entryKey));
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        if (reqId !== latestReqIdRef.current) return;
        if (err.status === 401) {
          setRecord(null);
          setError({
            message: 'Sign in with the email address that created this link to view this private report.',
            authRequired: true,
            retryable: false,
          });
        } else if (err.status === 404) {
          setView('deleted');
          setRecord(null);
          setError({
            message: 'This invitation was deleted, expired, or belongs to a different email account.',
            retryable: false,
          });
        } else if (!silent) {
          setError({
            message:
              err.message ||
              'Could not reach the server. Your gift report may still exist — tap Refresh.',
            retryable: true,
          });
        }
      } finally {
        if (!silent && reqId === latestReqIdRef.current) {
          setLoadingReport(false);
        }
      }
    },
    [],
  );

  // Deduplicated single cross-device refresh for My links (NEVER runs on Discover!)
  const refreshMyLinksStatuses = useCallback(
    async ({ force = false, isSignedIn = Boolean(user) } = {}) => {
      const now = Date.now();
      if (!force && now - lastLinksRefreshRef.current < 15_000) return;
      lastLinksRefreshRef.current = now;
      setCheckingAllLinks(true);

      try {
        const nextMap = {};

        // 1. Fetch authoritative account links + hostMeta from server in ONE call
        if (isSignedIn) {
          try {
            const listRes = await postResults({ action: 'list' });
            if (listRes.authenticated === false) {
              setUser(null);
              setAccountLinks([]);
              setActiveLinkCount(0);
            } else {
              const mapped = (listRes.items || []).map(mapServerItemToLink);
              setAccountLinks(mapped);
              if (typeof listRes.activeLinkCount === 'number') {
                setActiveLinkCount(listRes.activeLinkCount);
              }
              if (typeof listRes.maxActiveLinks === 'number') {
                setMaxActiveLinks(listRes.maxActiveLinks);
              }
              for (const item of mapped) {
                nextMap[item.invitationId] = {
                  status: item.status,
                  hasAnswers: item.hasAnswers,
                  verdict: item.verdict,
                  expiresAt: item.expiresAt,
                };
              }
            }
          } catch {
            // Leave previous status intact on transient error
          }
        }

        // 2. Legacy #H links (capped at 5 to respect rate & read limits)
        const legacyEntries = getSavedHostLinks().filter((e) => e.hostSecret).slice(0, 5);
        await Promise.all(
          legacyEntries.map(async (entry) => {
            try {
              const data = await postResults({ action: 'read', key: entry.hostSecret });
              const decoded = data.outcome ? data : decodeStoredRecord(data);
              nextMap[entry.hostSecret] = {
                status: decoded.status || (decoded.answers ? 'submitted' : 'waiting'),
                hasAnswers: Boolean(decoded.answers),
                verdict: decoded.outcome?.verdict || null,
                expiresAt: decoded.expiresAt || null,
              };
            } catch (err) {
              if (err.status === 404) {
                nextMap[entry.hostSecret] = { status: 'deleted', hasAnswers: false, verdict: null };
              }
            }
          }),
        );

        if (Object.keys(nextMap).length > 0) {
          setLinkStatuses((prev) => ({ ...prev, ...nextMap }));
        }
      } finally {
        setCheckingAllLinks(false);
      }
    },
    [user, mapServerItemToLink],
  );

  const openTarget = useCallback(
    async (parsed) => {
      activeTargetRef.current = parsed;
      setActiveTarget(parsed);
      setCopiedPlayer(false);
      setCopiedHost(false);
      setShareFeedback('');
      setPlayerFallback('');
      setHostFallback('');

      if (parsed.mode === 'none') {
        setRecord(null);
        setError(null);
        setView('studio');
        return;
      }
      if (parsed.mode === 'invalid') {
        setRecord(null);
        setView('invalid');
        return;
      }

      if (parsed.mode === 'legacy') {
        const pToken = await derivePlayerToken(parsed.id);
        setPlayerUrl(`${window.location.origin}/play.html#${pToken}`);
        setHostUrl(`${window.location.origin}/host/#${parsed.id}`);
      } else {
        const saved = getSavedHostLinkById(parsed.id);
        const pToken = saved?.playerToken || parsed.id;
        setPlayerUrl(`${window.location.origin}/play.html#${pToken}`);
        setHostUrl(`${window.location.origin}/host/#inv:${parsed.id}`);
      }

      setView('panel');
      await refreshResults(parsed);
    },
    [refreshResults],
  );

  useEffect(() => {
    const initial = parseRouteHash(window.location.hash);
    if (initial.mode !== 'none') {
      openTarget(initial);
    }
    const onHash = () => {
      openTarget(parseRouteHash(window.location.hash));
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [openTarget]);

  // Check a waiting report at most three times per visit and pause while hidden or offline.
  useEffect(() => {
    if (view !== 'panel' || !record || record.status !== 'waiting') return;
    const delays = [15_000, 30_000, 60_000];
    let step = 0;
    let timerId = null;
    let checking = false;
    const controller = new AbortController();
    const canCheck = () => !controller.signal.aborted && document.visibilityState === 'visible' && navigator.onLine !== false;

    const scheduleNext = (delay = delays[step]) => {
      if (!canCheck() || checking || timerId !== null || step >= delays.length) return;
      timerId = setTimeout(async () => {
        timerId = null;
        if (!canCheck()) return;
        step += 1;
        checking = true;
        try {
          await refreshResults(undefined, { silent: true, signal: controller.signal });
        } finally {
          checking = false;
          scheduleNext();
        }
      }, delay);
    };

    const onAvailabilityChange = () => {
      if (canCheck()) {
        scheduleNext(0);
      } else if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
    };

    scheduleNext();
    document.addEventListener('visibilitychange', onAvailabilityChange);
    window.addEventListener('online', onAvailabilityChange);
    window.addEventListener('offline', onAvailabilityChange);
    return () => {
      controller.abort();
      if (timerId !== null) clearTimeout(timerId);
      document.removeEventListener('visibilitychange', onAvailabilityChange);
      window.removeEventListener('online', onAvailabilityChange);
      window.removeEventListener('offline', onAvailabilityChange);
    };
  }, [view, activeTarget.id, record?.status, refreshResults]);

  // Throttled focus refresh ONLY when viewing My links (never on Discover!)
  useEffect(() => {
    if (view !== 'studio' || tab !== 'links') return;
    if (!user && legacyOnlyLinks.length === 0) return;
    refreshMyLinksStatuses({ force: true, isSignedIn: Boolean(user) });

    const onFocus = () => {
      if (document.visibilityState === 'visible') {
        refreshMyLinksStatuses({ force: false, isSignedIn: Boolean(user) });
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [view, tab, user, legacyOnlyLinks.length, refreshMyLinksStatuses]);

  const openLoginModal = (reason = '', postAction = null) => {
    postLoginActionRef.current = postAction;
    setLoginReason(reason);
    setLoginModalOpen(true);
  };

  const openPolicy = (policyId = 'privacy') => {
    setLoginModalOpen(false);
    setAccountModalOpen(false);
    setCreateModalOpen(false);
    setActivePolicy(policyId);
    setTab('policies');
    setView('studio');
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCreateModal = () => {
    createIdemRef.current = generateIdempotencyKey();
    setCreateError('');
    setCreateEntryStep('intro');
    setCreateModalOpen(true);
  };

  const signInToStartQuiz = () => {
    setCreateModalOpen(false);
    openLoginModal('Sign in to save your challenger score and create a quiz link.', 'start-challenge');
  };

  const handleAuthenticated = async (authData) => {
    setUser(authData.user || null);
    setCsrfToken(authData.csrfToken || '');
    setActiveLinkCount(authData.activeLinkCount ?? 0);
    setMaxActiveLinks(authData.maxActiveLinks ?? MAX_ACTIVE_LINKS);
    setLoginModalOpen(false);
    setAccountBanner('');

    const nextAction = postLoginActionRef.current;
    postLoginActionRef.current = null;

    await refreshMyLinksStatuses({ force: true, isSignedIn: true });

    if (nextAction === 'create' || nextAction === 'start-challenge') {
      createIdemRef.current = generateIdempotencyKey();
      setCreateError('');
      setCreateEntryStep(nextAction === 'start-challenge' ? 'quiz' : 'intro');
      setCreateModalOpen(true);
    } else if (nextAction === 'links') {
      goStudio('links');
    } else if (nextAction === 'report' && activeTargetRef.current?.mode === 'session') {
      await refreshResults(activeTargetRef.current);
    }
  };

  const handleLogout = async ({ allDevices = false } = {}) => {
    setBusy(true);
    try {
      await postResults({ action: 'auth_logout', allDevices }, { csrfToken });
    } catch {
      // Clear local auth state even if network fails
    } finally {
      setUser(null);
      setCsrfToken('');
      setAccountLinks([]);
      setActiveLinkCount(0);
      setAccountModalOpen(false);
      setAccountBanner(
        allDevices
          ? 'Signed out from all devices. Sign in again anytime to access your links.'
          : 'Signed out cleanly.',
      );
      if (view === 'panel' && activeTarget.mode === 'session') {
        goStudio('discover');
      }
      setBusy(false);
    }
  };

  const handleChangePassword = async (currentPassword, newPassword) => {
    setBusy(true);
    try {
      const res = await postResults(
        { action: 'auth_change_password', currentPassword, newPassword },
        { csrfToken },
      );
      if (res?.csrfToken) setCsrfToken(res.csrfToken);
      return { ok: true };
    } catch (err) {
      return { ok: false, message: err?.message || 'Could not update password right now.' };
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async (confirmEmail, password) => {
    setBusy(true);
    try {
      await postResults({ action: 'auth_delete_account', confirmEmail, password }, { csrfToken });
      setUser(null);
      setCsrfToken('');
      setAccountLinks([]);
      setActiveLinkCount(0);
      setAccountModalOpen(false);
      setAccountBanner('Your account and all associated links were permanently deleted.');
      goStudio('discover');
      return { ok: true };
    } catch (err) {
      return { ok: false, message: err?.message || 'Could not delete account right now.' };
    } finally {
      setBusy(false);
    }
  };

  const handleSaveChallengerScore = async (answers, displayName = '') => {
    if (!user || !Array.isArray(answers) || answers.length === 0) return null;
    try {
      const res = await postResults(
        {
          action: 'save_challenger_score',
          quizId: primaryQuiz.id,
          quizVersion: primaryQuiz.version,
          answers,
          displayName,
        },
        { csrfToken },
      );
      if (res?.challengerProfile) {
        setUser((prev) => (prev ? { ...prev, challengerProfile: res.challengerProfile } : prev));
        return res.challengerProfile;
      }
    } catch {
      // Allow create call to resend challengerAnswers as fallback
    }
    return null;
  };

  const handleCreate = async ({
    recipientName = '',
    occasion = '',
    budgetMaxInr = null,
    challengerName = '',
    challengerAnswers = null,
  } = {}) => {
    if (busy) return;
    if (!user) {
      setCreateModalOpen(false);
      openLoginModal('Sign in with your email to create a quiz link.', 'create');
      return;
    }
    setBusy(true);
    setError(null);
    setCreateError('');
    try {
      const idem = createIdemRef.current || generateIdempotencyKey();
      const created = await postResults(
        {
          action: 'create',
          quizId: primaryQuiz.id,
          quizVersion: primaryQuiz.version,
          idempotencyKey: idem,
          challengerName,
          ...(Array.isArray(challengerAnswers) ? { challengerAnswers } : {}),
          hostMeta: {
            recipientName,
            occasion,
            budgetMaxInr,
          },
        },
        { csrfToken },
      );

      if (created.csrfToken) setCsrfToken(created.csrfToken);
      if (created.challengerPreview) {
        setUser((prev) => (prev ? { ...prev, challengerProfile: created.challengerPreview } : prev));
      }
      if (typeof created.activeLinkCount === 'number') setActiveLinkCount(created.activeLinkCount);
      if (typeof created.maxActiveLinks === 'number') setMaxActiveLinks(created.maxActiveLinks);

      const syncedEntry = mapServerItemToLink({
        invitationId: created.invitationId,
        playerToken: created.playerToken,
        quizId: created.quizId,
        quizVersion: created.quizVersion,
        status: 'waiting',
        hasAnswers: false,
        createdAt: created.createdAt,
        expiresAt: created.expiresAt,
        hostMeta: created.hostMeta || { recipientName, occasion, budgetMaxInr },
      });
      setAccountLinks((prev) => [syncedEntry, ...prev.filter((e) => e.invitationId !== syncedEntry.invitationId)]);
      setCreateModalOpen(false);
      createIdemRef.current = '';

      const nextHash = `#inv:${created.invitationId}`;
      if (window.location.pathname.startsWith('/host')) {
        window.history.replaceState(null, '', `/host/${nextHash}`);
        await openTarget({ mode: 'session', id: created.invitationId });
      } else {
        window.location.assign(`/host/${nextHash}`);
      }
    } catch (err) {
      if (err.status === 401) {
        setUser(null);
        setCreateModalOpen(false);
        openLoginModal('Your session expired. Sign in with your email to create a link.', 'create');
        return;
      }
      if (err.status === 403 && err.code === 'link_limit_reached') {
        if (typeof err.body?.activeLinkCount === 'number') {
          setActiveLinkCount(err.body.activeLinkCount);
        }
      }
      const msg =
        err.status === 429
          ? 'Too many links created recently. Please wait a minute and try again.'
          : err.message || 'Could not create link right now. Please try again.';
      setCreateError(msg);
      setError({ message: msg, retryable: true });
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (targetOverride = null, { createReplacement = false } = {}) => {
    const target = targetOverride || activeTarget;
    if (!target || target.mode === 'none' || busy) return;
    if (
      !window.confirm(
        createReplacement
          ? 'Revoke the old link so nobody else can submit on it, and create a fresh link?'
          : 'Revoke this link? Anyone who opens it will see that the challenge is unavailable, and your active link slot will be freed.',
      )
    ) {
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const payload =
        target.mode === 'legacy'
          ? { action: 'revoke', key: target.id }
          : { action: 'revoke', invitationId: target.id };
      const res = await postResults(payload, { csrfToken });

      if (typeof res?.activeLinkCount === 'number') {
        setActiveLinkCount(res.activeLinkCount);
      }

      if (target.mode === 'legacy') {
        setSavedLinks(updateHostLinkMetadata(target.id, { revoked: true }));
      } else {
        setAccountLinks((prev) =>
          prev.map((e) => (e.invitationId === target.id ? { ...e, status: 'revoked', revoked: true } : e)),
        );
      }
      setLinkStatuses((prev) => ({
        ...prev,
        [target.id]: { status: 'revoked', hasAnswers: false, verdict: null },
      }));

      if (createReplacement) {
        const prevEntry =
          accountLinks.find((e) => e.invitationId === target.id) || getSavedHostLinkById(target.id);
        setBusy(false);
        createIdemRef.current = generateIdempotencyKey();
        await handleCreate({
          recipientName: prevEntry?.recipientName || '',
          occasion: prevEntry?.occasion || '',
          budgetMaxInr: prevEntry?.budgetMaxInr ?? null,
        });
        return;
      }

      if (view === 'panel' && activeTarget.id === target.id) {
        await refreshResults(target);
      }
    } catch (err) {
      setError({ message: err.message || 'Could not revoke right now.', retryable: true });
    } finally {
      setBusy(false);
    }
  };

  const handleForgetOnDevice = (idOrSecret) => {
    if (!window.confirm('Remove this link from My links on this device? (The server report stays intact until it expires or is deleted.)')) {
      return;
    }
    setSavedLinks(removeSavedHostLink(idOrSecret));
    if (view === 'panel' && activeTarget.id === idOrSecret) {
      goStudio('links');
    }
  };

  const handleDeleteEverywhere = async (targetOverride = null) => {
    const target = targetOverride && targetOverride.id ? targetOverride : activeTarget;
    if (busy || !target || target.mode === 'none') return;
    if (
      !window.confirm(
        'Permanently delete this report and any shared answers everywhere? This also frees up an active link slot and cannot be undone.',
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const payload =
        target.mode === 'legacy'
          ? { action: 'delete', key: target.id }
          : { action: 'delete', invitationId: target.id };
      const res = await postResults(payload, { csrfToken });
      if (typeof res?.activeLinkCount === 'number') {
        setActiveLinkCount(res.activeLinkCount);
      }
      setSavedLinks(removeSavedHostLink(target.id));
      setAccountLinks((prev) => prev.filter((e) => e.invitationId !== target.id));
      if (view === 'panel' && activeTarget.id === target.id) {
        setRecord(null);
        setView('deleted');
        setError(null);
        window.history.replaceState(null, '', '/host/');
      }
    } catch (err) {
      if (err.status === 404) {
        setSavedLinks(removeSavedHostLink(target.id));
        setAccountLinks((prev) => prev.filter((e) => e.invitationId !== target.id));
        if (view === 'panel' && activeTarget.id === target.id) {
          setRecord(null);
          setView('deleted');
          setError(null);
          window.history.replaceState(null, '', '/host/');
        }
      } else {
        setError({
          message: err.message || 'Could not delete right now. Try again.',
          retryable: true,
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const sharePrompt = record?.challengerPreview
    ? `I got ${record.challengerPreview.verdict} (${record.challengerPreview.cashFormatted} left) on Broke Club 😂 Think you can beat me?`
    : primaryQuiz.sharePrompt || '$10M and zero supervision. How long do you last?';

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Broke Club · QuizPop',
          text: sharePrompt,
          url: playerUrl,
        });
        setShareFeedback('Shared!');
        setTimeout(() => setShareFeedback(''), 2500);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const inviteText = `${sharePrompt}\n${playerUrl}`;
    const { copied } = await copyTextWithFallback(inviteText);
    if (copied) {
      setShareFeedback('Invite copied!');
      setTimeout(() => setShareFeedback(''), 2500);
    } else {
      setPlayerFallback(inviteText);
    }
  };

  const copyPlayer = async () => {
    const res = await copyTextWithFallback(playerUrl);
    if (res.copied) {
      setCopiedPlayer(true);
      setPlayerFallback('');
      setTimeout(() => setCopiedPlayer(false), 2600);
    } else {
      setPlayerFallback(playerUrl);
    }
  };

  const copyHost = async () => {
    const res = await copyTextWithFallback(hostUrl);
    if (res.copied) {
      setCopiedHost(true);
      setHostFallback('');
      setTimeout(() => setCopiedHost(false), 2600);
    } else {
      setHostFallback(hostUrl);
    }
  };

  const goStudio = (nextTab = 'discover') => {
    setTab(nextTab);
    setView('studio');
    setError(null);
    if (window.location.hash) {
      window.history.pushState(null, '', window.location.pathname || '/');
    }
  };

  const startEditingRecipient = (entry) => {
    const id = entry.invitationId || entry.hostSecret;
    setEditingId(id);
    setEditNameDraft(entry.recipientName || '');
    setEditOccasionDraft(entry.occasion || '');
  };

  const syncHostMetaToServer = async (id, patch) => {
    if (!user || !id) return;
    try {
      const res = await postResults(
        { action: 'update_meta', invitationId: id, hostMeta: patch },
        { csrfToken },
      );
      if (res?.hostMeta) {
        setAccountLinks((prev) =>
          prev.map((e) =>
            e.invitationId === id
              ? {
                  ...e,
                  recipientName: res.hostMeta.recipientName || '',
                  occasion: res.hostMeta.occasion || '',
                  budgetMaxInr: res.hostMeta.budgetMaxInr ?? null,
                  chosenGiftId: res.hostMeta.chosenGiftId || null,
                  excludedGiftIds: res.hostMeta.excludedGiftIds || [],
                  shortlistIds: res.hostMeta.shortlistIds ?? null,
                  excludedReasons: res.hostMeta.replacementReasons || {},
                  label: res.hostMeta.recipientName || e.label,
                }
              : e,
          ),
        );
        if (activeTargetRef.current?.id === id) {
          setRecord((prev) => (prev ? { ...prev, hostMeta: res.hostMeta } : prev));
        }
      }
    } catch {
      // Keep optimistic UI state on transient offline write
    }
  };

  const saveEditingRecipient = (id) => {
    const isAccountLink = accountLinks.some((e) => e.invitationId === id) || activeTarget.mode === 'session';
    if (isAccountLink && user) {
      const patch = {
        recipientName: editNameDraft.trim(),
        occasion: editOccasionDraft.trim(),
      };
      setAccountLinks((prev) =>
        prev.map((e) =>
          e.invitationId === id
            ? { ...e, ...patch, label: patch.recipientName || e.label }
            : e,
        ),
      );
      if (activeTarget.id === id) {
        setRecord((prev) => (prev ? { ...prev, hostMeta: { ...(prev.hostMeta || {}), ...patch } } : prev));
      }
      syncHostMetaToServer(id, patch);
      setEditingId('');
      return;
    }

    const exists = getSavedHostLinkById(id);
    const updated = exists
      ? updateHostLinkRecipient(id, {
          recipientName: editNameDraft,
          occasion: editOccasionDraft,
        })
      : saveHostLinkEntry({
          invitationId: activeTarget.mode === 'session' ? id : '',
          hostSecret: activeTarget.mode === 'legacy' ? id : '',
          playerToken: playerUrl.includes('#') ? playerUrl.split('#')[1] : '',
          recipientName: editNameDraft,
          occasion: editOccasionDraft,
        });
    setSavedLinks(updated);
    setEditingId('');
  };

  const copySavedPlayerLink = async (entry) => {
    const keyId = entry.invitationId || entry.hostSecret;
    const token =
      entry.playerToken ||
      (entry.hostSecret ? await derivePlayerToken(entry.hostSecret) : entry.invitationId);
    const url = `${window.location.origin}/play.html#${token}`;
    const res = await copyTextWithFallback(url);
    if (res.copied) {
      setCopiedLinkId(keyId);
      setTimeout(() => setCopiedLinkId(''), 2200);
    }
  };

  const readyInsightNotifications = visibleLinks
    .filter((entry) => {
      const keyId = entry.invitationId || entry.hostSecret;
      return (linkStatuses[keyId]?.hasAnswers || entry.hasAnswers) && !dismissedNotifs.includes(keyId);
    })
    .map((entry) => {
      const keyId = entry.invitationId || entry.hostSecret;
      return {
        ...entry,
        hostSecret: keyId,
        ...linkStatuses[keyId],
      };
    });

  const handleDismissNotif = (keyId) => {
    setDismissedNotifs(dismissInsightNotification(keyId));
  };

  const handleDismissAllNotifs = () => {
    let updated = dismissedNotifs;
    for (const item of readyInsightNotifications) {
      updated = dismissInsightNotification(item.hostSecret);
    }
    setDismissedNotifs(updated);
  };

  const activeAccountEntry = activeTarget.id
    ? accountLinks.find((e) => e.invitationId === activeTarget.id) || null
    : null;
  const activeLegacyEntry = activeTarget.id ? getSavedHostLinkById(activeTarget.id) : null;
  const activeSavedEntry =
    activeTarget.mode === 'session'
      ? {
          ...(activeLegacyEntry || {}),
          ...(activeAccountEntry || {}),
          ...(record?.hostMeta
            ? {
                recipientName: record.hostMeta.recipientName ?? activeAccountEntry?.recipientName ?? '',
                occasion: record.hostMeta.occasion ?? activeAccountEntry?.occasion ?? '',
                budgetMaxInr: record.hostMeta.budgetMaxInr ?? activeAccountEntry?.budgetMaxInr ?? null,
                chosenGiftId: record.hostMeta.chosenGiftId ?? activeAccountEntry?.chosenGiftId ?? null,
                excludedGiftIds: record.hostMeta.excludedGiftIds ?? activeAccountEntry?.excludedGiftIds ?? [],
                shortlistIds: record.hostMeta.shortlistIds ?? null,
                excludedReasons: record.hostMeta.replacementReasons ?? activeAccountEntry?.excludedReasons ?? {},
              }
            : {}),
        }
      : activeLegacyEntry;

  const updateActiveReportPrefs = (patch) => {
    if (!activeTarget.id) return;
    if (activeTarget.mode === 'session' && user) {
      const serverPatch = {
        ...(patch.budgetMaxInr !== undefined ? { budgetMaxInr: patch.budgetMaxInr } : {}),
        ...(patch.chosenGiftId !== undefined ? { chosenGiftId: patch.chosenGiftId } : {}),
        ...(patch.excludedGiftIds !== undefined ? { excludedGiftIds: patch.excludedGiftIds } : {}),
        ...(patch.shortlistIds !== undefined ? { shortlistIds: patch.shortlistIds } : {}),
        ...(patch.excludedReasons !== undefined ? { replacementReasons: patch.excludedReasons } : {}),
      };
      setRecord((prev) =>
        prev
          ? {
              ...prev,
              hostMeta: {
                ...(prev.hostMeta || {}),
                ...serverPatch,
              },
            }
          : prev,
      );
      setAccountLinks((prev) =>
        prev.map((e) =>
          e.invitationId === activeTarget.id
            ? {
                ...e,
                ...patch,
              }
            : e,
        ),
      );
      syncHostMetaToServer(activeTarget.id, serverPatch);
      return;
    }

    const exists = getSavedHostLinkById(activeTarget.id);
    if (!exists) {
      saveHostLinkEntry({
        invitationId: activeTarget.mode === 'session' ? activeTarget.id : '',
        hostSecret: activeTarget.mode === 'legacy' ? activeTarget.id : '',
        playerToken: playerUrl.includes('#') ? playerUrl.split('#')[1] : '',
        expiresAt: record?.expiresAt || null,
      });
    }
    setSavedLinks(updateHostLinkMetadata(activeTarget.id, patch));
  };

  const renderReportBody = () => {
    if (loadingReport && !record) {
      return (
        <div className="hb-card">
          <span className="hb-eyebrow">OPENING REPORT…</span>
          <p style={{ margin: 0, color: 'var(--hb-muted)' }}>Checking status…</p>
        </div>
      );
    }

    if (error && !record) {
      return (
        <div className={`hb-card ${error.authRequired ? 'amber' : 'danger'}`}>
          <span className="hb-eyebrow">
            <AlertTriangle size={13} /> {error.authRequired ? 'SIGN IN REQUIRED' : 'NETWORK OR SERVER ERROR'}
          </span>
          <p style={{ margin: '4px 0 14px' }}>{error.message}</p>
          {error.authRequired ? (
            <button
              type="button"
              className="hb-btn-primary"
              onClick={() => openLoginModal('Sign in with your email to unlock this private gift report.', 'report')}
            >
              <LogIn size={15} /> Sign in with email
            </button>
          ) : (
            <button type="button" className="hb-btn-secondary" onClick={() => refreshResults()}>
              <RefreshCw size={15} /> Retry refresh
            </button>
          )}
        </div>
      );
    }

    if (!record) return null;

    if (record.status === 'revoked') {
      return (
        <div className="hb-card amber">
          <span className="hb-eyebrow">STATUS · REVOKED</span>
          <h2 style={{ fontFamily: "'Playfair Display', serif", margin: '4px 0 8px' }}>
            This link has been revoked
          </h2>
          <p style={{ margin: '0 0 14px', color: 'var(--hb-muted)', fontSize: 14 }}>
            Nobody can open or submit on the old link anymore. Create a fresh link whenever you’re ready.
          </p>
          <button type="button" className="hb-btn-primary" onClick={openCreateModal}>
            <Gift size={15} /> Create a fresh link
          </button>
        </div>
      );
    }

    if (record.status === 'withdrawn') {
      return (
        <div className="hb-card">
          <span className="hb-eyebrow">STATUS · WITHDRAWN</span>
          <h2 style={{ fontFamily: "'Playfair Display', serif", margin: '4px 0 8px' }}>
            Shared choices were withdrawn
          </h2>
          <p style={{ margin: 0, color: 'var(--hb-muted)', fontSize: 14 }}>
            The recipient withdrew their shared answers, so all answers and derived gift ideas were removed.
          </p>
        </div>
      );
    }

    if (record.status === 'expired') {
      return (
        <div className="hb-card amber">
          <span className="hb-eyebrow">STATUS · EXPIRED</span>
          <h2 style={{ fontFamily: "'Playfair Display', serif", margin: '4px 0 8px' }}>
            This 30-day invitation has expired
          </h2>
          <p style={{ margin: '0 0 14px', color: 'var(--hb-muted)', fontSize: 14 }}>
            Links expire automatically 30 days after creation. Create a fresh link to send a new quiz.
          </p>
          <button type="button" className="hb-btn-primary" onClick={openCreateModal}>
            Find a gift
          </button>
        </div>
      );
    }

    if (!record.answers) {
      return (
        <>
          {error && (
            <div className="hb-card danger">
              <strong>Refresh failed:</strong> {error.message}{' '}
              <button type="button" className="hb-btn-secondary" style={{ marginLeft: 8, padding: '5px 10px' }} onClick={() => refreshResults()}>
                Retry
              </button>
            </div>
          )}
          <VerdictOnlyIdeas
            key={activeTarget.id}
            quizId={record.quizId}
            quizVersion={record.quizVersion}
            budgetMaxInr={activeSavedEntry?.budgetMaxInr ?? null}
          />
        </>
      );
    }

    const outcome = record.outcome;
    if (!outcome) {
      return (
        <div className="hb-card amber">
          <span className="hb-eyebrow">LEGACY RECORD</span>
          <p style={{ margin: 0 }}>
            Decoded legacy record ({record.answers.length} choices), but it did not match a complete run: {record.legacyWarning || 'incomplete data'}.
          </p>
        </div>
      );
    }

    const isV2 = outcome.quizVersion === 2;
    const fmtStepCash = isV2 ? formatMoneyV2 : formatMoneyV1;
    const budgetMaxInr = activeSavedEntry?.budgetMaxInr ?? null;
    const excludedIds = activeSavedEntry?.excludedGiftIds || [];
    const chosenGiftId = activeSavedEntry?.chosenGiftId || null;
    const analysis = analyzeSubmission(outcome);

    return (
      <ShortlistReport
        key={activeTarget.id}
        outcome={outcome}
        analysis={analysis}
        budgetMaxInr={budgetMaxInr}
        chosenGiftId={chosenGiftId}
        excludedIds={excludedIds}
        shortlistIds={activeSavedEntry?.shortlistIds}
        fmtStepCash={fmtStepCash}
        onChangeBudget={(nextBudget) => updateActiveReportPrefs({ budgetMaxInr: nextBudget, shortlistIds: null })}
        onPickGift={(gift) =>
          updateActiveReportPrefs({ chosenGiftId: gift.id, chosenGiftTitle: gift.title })
        }
        onClearPick={() => updateActiveReportPrefs({ chosenGiftId: null, chosenGiftTitle: null })}
        onReplaceGift={(rejectedId, reasonId, shortlistIds) => {
          const nextExcluded = Array.from(new Set([...excludedIds, rejectedId]));
          const nextReasons = {
            ...(activeSavedEntry?.excludedReasons || {}),
            [rejectedId]: reasonId,
          };
          updateActiveReportPrefs({
            excludedGiftIds: nextExcluded,
            excludedReasons: nextReasons,
            shortlistIds,
          });
        }}
        onUndoExclusions={() =>
          updateActiveReportPrefs({ excludedGiftIds: [], excludedReasons: {}, shortlistIds: null })
        }
      />
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="hb-shell">
        <ScrollBackdrop />
        <div className="hb-grain" aria-hidden="true" />
        <div className="hb-content">
          <header className="hb-nav">
            <HintboxdLogo onClick={() => goStudio('discover')} />

            <nav className="hb-nav-tabs" aria-label="Main navigation">
              {[
                { id: 'discover', label: 'Home' },
                { id: 'how', label: 'How it works' },
                { id: 'library', label: 'Library' },
                { id: 'links', label: 'My links', count: user ? activeLinkCount : visibleLinks.length },
              ].map((item) => {
                const isActive = view === 'studio' && tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`hb-nav-tab ${isActive ? 'active' : ''}`}
                    onClick={() => goStudio(item.id)}
                  >
                    {item.label}
                    {item.count > 0 && <span className="hb-nav-count">{item.count}</span>}
                    {isActive && (
                      <motion.span
                        layoutId="host-nav-underline"
                        className="hb-nav-underline"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="hb-nav-right">
              <span className="hb-beta-badge">Beta version</span>
              {user ? (
                <button
                  type="button"
                  className="hb-account-pill"
                  onClick={() => setAccountModalOpen(true)}
                  title={`Signed in as ${user.email}`}
                >
                  <ShieldCheck size={13} />
                  <span className="hb-account-pill-email">{user.email}</span>
                  <span className="hb-account-pill-quota">
                    {activeLinkCount}/{maxActiveLinks}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  className="hb-btn-ghost hb-nav-signin"
                  disabled={!authChecked}
                  onClick={() => openLoginModal('Sign in with your email to create and sync your quiz links across devices.', 'links')}
                >
                  <LogIn size={14} /> Sign in
                </button>
              )}
            </div>
          </header>

          {accountBanner && (
            <div className="hb-status-banner" role="status">
              <span>{accountBanner}</span>
              <button
                type="button"
                className="hb-icon-close"
                aria-label="Dismiss notice"
                onClick={() => setAccountBanner('')}
              >
                ×
              </button>
            </div>
          )}

          <AnimatePresence mode="wait">
            {view === 'studio' && tab === 'discover' && (
              <motion.main
                key="host-discover"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.28 }}
              >
                {readyInsightNotifications.length > 0 && (
                  <div className="hb-insights-toast-wrap">
                    <InsightsNotification
                      items={readyInsightNotifications}
                      onOpenDossier={(keyId) => {
                        handleDismissNotif(keyId);
                        const entry = getSavedHostLinkById(keyId);
                        const hash = entry?.hostSecret ? `#${entry.hostSecret}` : `#inv:${keyId}`;
                        window.location.href = `/host/${hash}`;
                      }}
                      onDismiss={handleDismissNotif}
                      onDismissAll={handleDismissAllNotifs}
                    />
                  </div>
                )}

                <GiftHero
                  busy={busy}
                  onCreateNow={openCreateModal}
                  onOpenTutorial={() => {
                    goStudio('how');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onScrollDecks={() =>
                    document
                      .getElementById('pick-challenge')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                />

                {/* 3D Animated Disguise Carousel (Available + Coming Soon Quizzes) */}
                <section id="pick-challenge" className="hb-hero">
                  <span className="hb-eyebrow">
                    <Sparkles size={13} /> STEP 1 · CHOOSE A QUIZ DISGUISE
                  </span>
                  <motion.h2
                    className="hb-title"
                    style={{ marginTop: 6 }}
                    initial={{ opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                  >
                    Pick a disguise to send
                  </motion.h2>
                  <p className="hb-section-sub" style={{ marginBottom: 22 }}>
                    Each quiz feels like a fun challenge to them — while quietly revealing gift clues for you.
                  </p>

                  <PosterCarousel3D
                    items={CHALLENGES}
                    activeIndex={activeIndex}
                    onChange={setActiveIndex}
                  />

                  <div className="hb-meta-block">
                    <AnimatePresence mode="wait">
                      {(() => {
                        const active = CHALLENGES[activeIndex] || primaryQuiz;
                        return (
                          <motion.div
                            key={active.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{ duration: 0.24 }}
                          >
                            <p className="hb-tagline">{active.tagline}</p>
                            <p className="hb-submeta">{active.disguise}</p>

                            {active.uncovers && (
                              <div className="hb-uncover-row">
                                <span className="hb-uncover-label">UNCOVERS:</span>
                                {active.uncovers.slice(0, 6).map((tag) => (
                                  <span key={tag} className="hb-pill free">
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="hb-cta-row">
                              {active.playable ? (
                                <motion.button
                                  type="button"
                                  className="hb-btn-primary"
                                  disabled={busy}
                                  whileHover={{ scale: 1.03, y: -2 }}
                                  whileTap={{ scale: 0.96 }}
                                  onClick={openCreateModal}
                                >
                                  <Gift size={16} /> {busy ? 'Creating…' : 'Find a gift'}
                                </motion.button>
                              ) : (
                                <button
                                  type="button"
                                  className="hb-btn-secondary"
                                  disabled
                                >
                                  Coming soon
                                </button>
                              )}
                              <motion.button
                                type="button"
                                className="hb-btn-secondary"
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.97 }}
                                onClick={() => setPreview({ challenge: active })}
                              >
                                <Play size={14} /> Preview disguise
                              </motion.button>
                            </div>
                          </motion.div>
                        );
                      })()}
                    </AnimatePresence>
                  </div>
                </section>

                <ClueArcShowcase onTryCreate={openCreateModal} />
              </motion.main>
            )}

            {view === 'studio' && tab === 'how' && (
              <HowItWorksTutorial
                busy={busy}
                onCreateNow={openCreateModal}
                onOpenDecks={() => {
                  goStudio('library');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {view === 'studio' && tab === 'library' && (
              <motion.main
                key="host-library"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.28 }}
              >
                <div style={{ textAlign: 'center', padding: '18px 16px 0' }}>
                  <span className="hb-eyebrow">
                    <Gift size={13} /> GIFT DISCOVERY DISGUISES
                  </span>
                  <h1 className="hb-title" style={{ marginTop: 6 }}>
                    Disguise library
                  </h1>
                  <p className="hb-section-sub">
                    Every quiz looks like a standalone viral game to your recipient and maps back to honest gift clues for you.
                  </p>
                </div>

                <div className="hb-library-grid">
                  {CHALLENGES.map((item, idx) => (
                    <motion.article
                      key={item.id}
                      className="hb-lib-card"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      whileHover={{ y: -5 }}
                    >
                      <ResponsiveImage
                        src={item.poster}
                        entry={POSTER_MANIFEST[item.poster]}
                        alt={item.title}
                        sizes="(max-width: 640px) 84vw, 240px"
                        loading="lazy"
                      />
                      <div className="hb-lib-body">
                        <span className="hb-eyebrow">{item.badge}</span>
                        <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: 22 }}>
                          {item.title}
                        </h3>
                        <p style={{ margin: 0, fontSize: 13, color: 'var(--hb-muted)', flex: 1 }}>
                          {item.disguise}
                        </p>
                        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                          {item.playable ? (
                            <button
                              type="button"
                              className="hb-btn-primary hb-lib-create"
                              style={{ flex: 1, padding: '9px 12px', fontSize: 13 }}
                              disabled={busy}
                              onClick={openCreateModal}
                            >
                              Find a gift
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="hb-btn-secondary"
                              style={{ flex: 1, padding: '9px 12px', fontSize: 13 }}
                              disabled
                            >
                              Soon
                            </button>
                          )}
                          <button
                            type="button"
                            className="hb-btn-secondary hb-lib-preview"
                            style={{ padding: '9px 12px', fontSize: 13 }}
                            onClick={() => setPreview({ challenge: item, startPlaying: item.playable })}
                            aria-label={`View ${item.title} preview`}
                            aria-haspopup="dialog"
                          >
                            View preview
                          </button>
                        </div>
                      </div>
                    </motion.article>
                  ))}
                </div>
              </motion.main>
            )}

            {view === 'studio' && tab === 'policies' && (
              <PoliciesView
                activePolicy={activePolicy}
                onSelectPolicy={setActivePolicy}
                onBack={() => goStudio('discover')}
              />
            )}

            {view === 'studio' && tab === 'links' && (
              <motion.main
                key="host-links"
                className="hb-panel-wrap"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 14, flexWrap: 'wrap', marginBottom: 14 }}>
                  <div>
                    <span className="hb-eyebrow">
                      {user
                        ? `SYNCED ACROSS DEVICES · ${activeLinkCount}/${maxActiveLinks} ACTIVE LINKS`
                        : 'SIGN IN TO SYNC ACROSS DEVICES'}
                    </span>
                    <h1 className="hb-title" style={{ textAlign: 'left', margin: '4px 0 0' }}>
                      My links
                    </h1>
                  </div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    {user && (
                      <button
                        type="button"
                        className="hb-btn-secondary"
                        disabled={checkingAllLinks}
                        onClick={() => refreshMyLinksStatuses({ force: true, isSignedIn: true })}
                      >
                        <RefreshCw size={14} /> {checkingAllLinks ? 'Refreshing…' : 'Refresh'}
                      </button>
                    )}
                    <motion.button
                      type="button"
                      className="hb-btn-primary"
                      style={{ padding: '10px 18px', fontSize: 14 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={openCreateModal}
                    >
                      <Gift size={15} /> {user && activeLinkCount >= maxActiveLinks ? `Limit reached (${activeLinkCount}/${maxActiveLinks})` : 'Find another gift'}
                    </motion.button>
                  </div>
                </div>
                <p style={{ color: 'var(--hb-muted)', marginBottom: 20, fontSize: 14 }}>
                  {user
                    ? `Signed in as ${user.email}. Your links, nicknames, budgets, and gift picks sync across any device. Max ${maxActiveLinks} active links at a time — revoking or deleting frees a slot.`
                    : `Sign in with your email to create up to ${maxActiveLinks} active quiz links and open your gift reports from any phone or computer.`}
                </p>

                {!user && (
                  <div className="hb-card amber" style={{ marginBottom: 18 }}>
                    <span className="hb-eyebrow">
                      <ShieldCheck size={12} /> CROSS-DEVICE EMAIL ACCOUNT
                    </span>
                    <h2 style={{ fontFamily: "'Playfair Display', serif", margin: '4px 0 8px', fontSize: 22 }}>
                      Sign in with email to view &amp; manage your links
                    </h2>
                    <p style={{ margin: '0 0 14px', color: 'var(--hb-muted)', fontSize: 14 }}>
                      Sign in with your email and password to sync up to 3 active links across all your devices. Your recipients never sign in on QuizPop!.
                    </p>
                    <button
                      type="button"
                      className="hb-btn-primary"
                      onClick={() => openLoginModal('Sign in with your email to access your synced links across devices.', 'links')}
                    >
                      <LogIn size={15} /> Sign in with email
                    </button>
                  </div>
                )}

                {visibleLinks.length === 0 ? (
                  user ? (
                    <div className="hb-card">
                      <p style={{ margin: '0 0 14px', color: 'var(--hb-muted)' }}>
                        No quiz links created on your account yet ({activeLinkCount}/{maxActiveLinks} active).
                      </p>
                      <button type="button" className="hb-btn-primary" onClick={openCreateModal}>
                        Find a gift →
                      </button>
                    </div>
                  ) : null
                ) : (
                  visibleLinks.map((entry) => {
                    const keyId = entry.invitationId || entry.hostSecret;
                    const live = linkStatuses[keyId];
                    const isEditing = editingId === keyId;
                    const displayName = entry.recipientName || entry.label || 'Unnamed recipient';

                    const effectiveStatus = entry.revoked
                      ? 'revoked'
                      : live?.status || entry.status || 'waiting';

                    const badgeText =
                      effectiveStatus === 'submitted'
                        ? 'Ready'
                        : effectiveStatus === 'revoked'
                          ? 'Revoked'
                          : effectiveStatus === 'withdrawn'
                            ? 'Withdrawn'
                            : effectiveStatus === 'expired'
                              ? 'Expired'
                              : effectiveStatus === 'deleted'
                                ? 'Deleted'
                                : 'Waiting';
                    const badgeTone =
                      effectiveStatus === 'submitted'
                        ? 'free'
                        : effectiveStatus === 'revoked' || effectiveStatus === 'expired'
                          ? 'caution'
                          : '';

                    const targetObj = entry.hostSecret
                      ? { mode: 'legacy', id: entry.hostSecret }
                      : { mode: 'session', id: entry.invitationId };
                    const openHref = entry.hostSecret
                      ? `/host/#${entry.hostSecret}`
                      : `/host/#inv:${entry.invitationId}`;

                    return (
                      <motion.div
                        key={keyId}
                        className={`hb-card ${effectiveStatus === 'submitted' ? 'amber' : ''}`}
                        whileHover={isEditing ? undefined : { y: -2 }}
                      >
                        {isEditing ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              saveEditingRecipient(keyId);
                            }}
                          >
                            <div className="hb-eyebrow">EDIT LOCAL NICKNAME</div>
                            <div className="hb-grid-2" style={{ gap: 10 }}>
                              <input
                                type="text"
                                className="hb-input hb-input-sans"
                                placeholder="Nickname (e.g. Maya, Alex)"
                                maxLength={60}
                                autoFocus
                                value={editNameDraft}
                                onChange={(e) => setEditNameDraft(e.target.value)}
                              />
                              <input
                                type="text"
                                className="hb-input hb-input-sans"
                                placeholder="Occasion note (optional)"
                                maxLength={60}
                                value={editOccasionDraft}
                                onChange={(e) => setEditOccasionDraft(e.target.value)}
                              />
                            </div>
                            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                              <button type="submit" className="hb-btn-primary" style={{ padding: '8px 16px', fontSize: 13 }}>
                                <Check size={14} /> Save
                              </button>
                              <button
                                type="button"
                                className="hb-btn-secondary"
                                style={{ padding: '8px 14px', fontSize: 13 }}
                                onClick={() => setEditingId('')}
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                            <div style={{ minWidth: 0, flex: '1 1 260px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                                <span className="hb-link-recipient">
                                  <User size={15} /> {displayName}
                                </span>
                                <span className={`hb-pill ${badgeTone}`}>{badgeText}</span>
                                {entry.chosenGiftTitle && (
                                  <span className="hb-pill free">Picked: {entry.chosenGiftTitle}</span>
                                )}
                                {entry.occasion && <span className="hb-pill">{entry.occasion}</span>}
                              </div>
                              <div style={{ fontSize: 12, color: 'var(--hb-muted)', fontFamily: "'JetBrains Mono', monospace", display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <Clock size={12} />
                                <span>Broke Club</span>
                                <span>· {formatExpiryShort(live?.expiresAt || entry.expiresAt)}</span>
                                {entry.budgetMaxInr && (
                                  <span>· Cap ₹{entry.budgetMaxInr.toLocaleString('en-IN')}</span>
                                )}
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="hb-btn-secondary"
                                style={{ padding: '8px 12px', fontSize: 13 }}
                                onClick={() => startEditingRecipient(entry)}
                              >
                                <Pencil size={13} /> Rename
                              </button>
                              {effectiveStatus === 'waiting' && (
                                <>
                                  <button
                                    type="button"
                                    className="hb-btn-secondary"
                                    style={{ padding: '8px 12px', fontSize: 13 }}
                                    onClick={() => copySavedPlayerLink(entry)}
                                  >
                                    {copiedLinkId === keyId ? <Check size={13} /> : <Copy size={13} />}
                                    {copiedLinkId === keyId ? 'Copied' : 'Copy link'}
                                  </button>
                                  <button
                                    type="button"
                                    className="hb-btn-secondary"
                                    style={{ padding: '8px 12px', fontSize: 13 }}
                                    onClick={() => handleRevoke(targetObj, { createReplacement: false })}
                                  >
                                    <XCircle size={13} /> Revoke
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                className="hb-btn-secondary"
                                style={{ padding: '8px 10px', fontSize: 13 }}
                                title="Delete link everywhere"
                                aria-label="Delete link everywhere"
                                onClick={() => handleDeleteEverywhere(targetObj)}
                              >
                                <Trash2 size={13} />
                              </button>
                              <button
                                type="button"
                                className="hb-btn-primary"
                                style={{ padding: '9px 18px', fontSize: 14 }}
                                onClick={() => {
                                  window.location.href = openHref;
                                }}
                              >
                                {effectiveStatus === 'submitted' ? 'Open shortlist →' : 'Open report →'}
                              </button>
                            </div>
                          </div>
                        )}
                      </motion.div>
                    );
                  })
                )}
              </motion.main>
            )}

            {view === 'invalid' && (
              <motion.main
                key="host-invalid"
                className="hb-panel-wrap"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className="hb-card danger">
                  <span className="hb-eyebrow">
                    <ShieldAlert size={13} /> INVALID REPORT LINK
                  </span>
                  <h2 style={{ fontFamily: "'Playfair Display', serif", margin: '4px 0 8px' }}>
                    This report URL looks incomplete
                  </h2>
                  <p style={{ color: 'var(--hb-muted)', marginBottom: 18 }}>
                    Check your saved bookmark or create a fresh gift link.
                  </p>
                  <button type="button" className="hb-btn-primary" onClick={openCreateModal}>
                    Find a gift →
                  </button>
                </div>
              </motion.main>
            )}

            {view === 'deleted' && (
              <motion.main
                key="host-deleted"
                className="hb-panel-wrap"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className={`hb-card ${error ? 'amber' : ''}`}>
                  <span className="hb-eyebrow">{error ? 'UNAVAILABLE' : 'DELETED'}</span>
                  <h2 style={{ fontFamily: "'Playfair Display', serif", margin: '4px 0 8px' }}>
                    {error ? 'Report unavailable' : 'Report deleted everywhere'}
                  </h2>
                  <p style={{ color: 'var(--hb-muted)', marginBottom: 18 }}>
                    {error
                      ? error.message
                      : 'The invitation and any shared answers were permanently removed from the server and this device.'}
                  </p>
                  <button type="button" className="hb-btn-primary" onClick={openCreateModal}>
                    Find another gift →
                  </button>
                </div>
              </motion.main>
            )}

            {view === 'panel' && (
              <motion.main
                key="host-panel"
                className="hb-panel-wrap"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
                  <button type="button" className="hb-btn-secondary" onClick={() => goStudio('links')}>
                    <ArrowLeft size={15} /> Back to My links
                  </button>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {lastChecked && (
                      <span style={{ fontSize: 12, color: 'var(--hb-muted)', fontFamily: "'JetBrains Mono', monospace" }}>
                        Checked {formatTime(lastChecked)}
                      </span>
                    )}
                    <motion.button
                      type="button"
                      className="hb-btn-primary"
                      style={{ padding: '10px 18px', fontSize: 14 }}
                      disabled={loadingReport}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => refreshResults()}
                    >
                      <RefreshCw size={15} />
                      {loadingReport ? 'Checking…' : 'Refresh'}
                    </motion.button>
                  </div>
                </div>

                {/* Recipient Name Header Banner */}
                <div className="hb-card hb-recipient-banner">
                  {editingId === activeTarget.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        saveEditingRecipient(activeTarget.id);
                      }}
                      style={{ width: '100%' }}
                    >
                      <div className="hb-eyebrow">EDIT LOCAL NICKNAME</div>
                      <div className="hb-grid-2" style={{ gap: 10 }}>
                        <input
                          type="text"
                          className="hb-input hb-input-sans"
                          placeholder="Nickname (e.g. Maya, Alex)"
                          maxLength={60}
                          autoFocus
                          value={editNameDraft}
                          onChange={(e) => setEditNameDraft(e.target.value)}
                        />
                        <input
                          type="text"
                          className="hb-input hb-input-sans"
                          placeholder="Occasion note (optional)"
                          maxLength={60}
                          value={editOccasionDraft}
                          onChange={(e) => setEditOccasionDraft(e.target.value)}
                        />
                      </div>
                      <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                        <button type="submit" className="hb-btn-primary" style={{ padding: '8px 16px', fontSize: 13 }}>
                          <Check size={14} /> Save
                        </button>
                        <button
                          type="button"
                          className="hb-btn-secondary"
                          style={{ padding: '8px 14px', fontSize: 13 }}
                          onClick={() => setEditingId('')}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div>
                        <span className="hb-eyebrow" style={{ marginBottom: 4 }}>
                          <User size={12} /> GIFT REPORT FOR
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                          <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(22px, 3.2vw, 30px)', margin: 0 }}>
                            {activeSavedEntry?.recipientName || activeSavedEntry?.label || 'Unnamed recipient'}
                          </h1>
                          {activeSavedEntry?.occasion && (
                            <span className="hb-pill">{activeSavedEntry.occasion}</span>
                          )}
                          {record?.expiresAt && (
                            <span className="hb-pill">{formatExpiryShort(record.expiresAt)}</span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="hb-btn-secondary"
                        style={{ padding: '8px 14px', fontSize: 13 }}
                        onClick={() =>
                          startEditingRecipient(
                            activeSavedEntry || {
                              invitationId: activeTarget.mode === 'session' ? activeTarget.id : '',
                              hostSecret: activeTarget.mode === 'legacy' ? activeTarget.id : '',
                              recipientName: '',
                              occasion: '',
                            },
                          )
                        }
                      >
                        <Pencil size={13} /> {activeSavedEntry?.recipientName ? 'Edit name' : 'Add nickname'}
                      </button>
                    </>
                  )}
                </div>

                {(record?.status === 'waiting' || (record?.status === 'submitted' && record.outcome)) && (
                  <ReportProgress hasSharedChoices={record.status === 'submitted'} />
                )}
                {renderReportBody()}

                {/* Share & Guest Access Controls */}
                <div className="hb-grid-2">
                  <div className="hb-card">
                    <span className="hb-eyebrow">1 · SEND ONLY THIS QUIZ LINK</span>
                    <input
                      id="player-link"
                      className="hb-input"
                      type="text"
                      readOnly
                      value={playerUrl}
                      aria-label="Player quiz link"
                      onFocus={(e) => e.target.select()}
                    />
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <motion.button
                        type="button"
                        className="hb-btn-primary"
                        style={{ flex: 1, padding: '11px 14px', fontSize: 14 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={handleNativeShare}
                      >
                        <Share2 size={15} /> {shareFeedback || 'Share quiz'}
                      </motion.button>
                      <button
                        type="button"
                        className="hb-btn-secondary"
                        style={{ padding: '11px 14px', fontSize: 14 }}
                        onClick={copyPlayer}
                      >
                        {copiedPlayer ? <Check size={15} /> : <Copy size={15} />}
                        {copiedPlayer ? 'Copied' : 'Copy link'}
                      </button>
                      <a
                        href={playerUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="hb-btn-secondary"
                        style={{ padding: '11px 12px' }}
                        title="Open QuizPop link in new tab"
                      >
                        <ExternalLink size={15} />
                      </a>
                    </div>
                    <CopyFallbackBox text={playerFallback} />
                    <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--hb-muted)' }}>
                      Suggested text <em>“{sharePrompt}”</em>
                    </p>
                  </div>

                  <div className="hb-card amber">
                    <span className="hb-eyebrow">
                      <KeyRound size={12} /> 2 · SYNCED ACROSS YOUR DEVICES
                    </span>
                    <p style={{ margin: '8px 0 10px', fontSize: 13, color: 'var(--hb-muted)', lineHeight: 1.5 }}>
                      {user ? (
                        <>
                          <strong>Synced to {user.email}:</strong> Sign in on any phone or computer to open this report, check shared choices, or update your shortlist ({activeLinkCount}/{maxActiveLinks} active links).
                        </>
                      ) : (
                        <>
                          <strong>Saved report link:</strong> Keep this private bookmark safe or sign in with your email to manage links across devices.
                        </>
                      )}
                    </p>
                    <button
                      type="button"
                      className="hb-btn-secondary"
                      style={{ width: '100%' }}
                      onClick={copyHost}
                    >
                      {copiedHost ? <Check size={15} /> : <Copy size={15} />}
                      {copiedHost ? 'Report link copied' : 'Copy private report link'}
                    </button>
                    <CopyFallbackBox text={hostFallback} />
                  </div>
                </div>

                {/* Revoke / Forget on Device / Delete Everywhere Controls */}
                <div className="hb-card">
                  <div className="hb-eyebrow">MANAGE LINK & PRIVACY</div>
                  <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--hb-muted)' }}>
                    <strong>Forget on this device</strong> removes the bookmark from My links here only.{' '}
                    <strong>Delete report everywhere</strong> permanently erases the invitation and shared answers from the server.
                  </p>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    {record?.status === 'waiting' && (
                      <button
                        type="button"
                        className="hb-btn-secondary"
                        disabled={busy}
                        onClick={() => handleRevoke(activeTarget, { createReplacement: true })}
                      >
                        <XCircle size={15} /> Revoke & replace link
                      </button>
                    )}
                    <button
                      type="button"
                      className="hb-btn-secondary"
                      disabled={busy}
                      onClick={() => handleForgetOnDevice(activeTarget.id)}
                    >
                      Forget on this device
                    </button>
                    <button
                      type="button"
                      className="hb-btn-danger"
                      disabled={busy}
                      onClick={handleDeleteEverywhere}
                    >
                      <Trash2 size={15} /> {busy ? 'Deleting…' : 'Delete report everywhere'}
                    </button>
                  </div>
                </div>
              </motion.main>
            )}
          </AnimatePresence>

          <HintboxdFooter
            onNavigateTab={(nextTab) => goStudio(nextTab)}
            onPreviewChallenge={(challenge) => setPreview({ challenge })}
            onOpenPolicy={openPolicy}
          />

          <PreviewModal
            challenge={preview?.challenge}
            startPlaying={preview?.startPlaying}
            onClose={() => setPreview(null)}
            actionLabel={busy ? 'Creating…' : 'Find a gift →'}
            onAction={() => {
              setPreview(null);
              openCreateModal();
            }}
          />

          <CreateLinkModal
            open={createModalOpen}
            initialStep={createEntryStep}
            busy={busy}
            error={createError}
            activeLinkCount={activeLinkCount}
            maxActiveLinks={maxActiveLinks}
            challengerProfile={user?.challengerProfile || null}
            onSignInToStart={user ? undefined : signInToStartQuiz}
            onSaveChallengerScore={handleSaveChallengerScore}
            onOpenMyLinks={() => goStudio('links')}
            onClose={() => setCreateModalOpen(false)}
            onConfirm={handleCreate}
          />

          <LoginModal
            open={loginModalOpen}
            reasonMessage={loginReason}
            onClose={() => setLoginModalOpen(false)}
            onAuthenticated={handleAuthenticated}
            onOpenPolicy={openPolicy}
          />

          <AccountModal
            open={accountModalOpen}
            user={user}
            activeLinkCount={activeLinkCount}
            maxActiveLinks={maxActiveLinks}
            busy={busy}
            onClose={() => setAccountModalOpen(false)}
            onLogout={() => handleLogout({ allDevices: false })}
            onLogoutAllDevices={() => handleLogout({ allDevices: true })}
            onChangePassword={handleChangePassword}
            onDeleteAccount={handleDeleteAccount}
            onOpenPolicy={openPolicy}
          />
        </div>
      </div>
    </MotionConfig>
  );
}
