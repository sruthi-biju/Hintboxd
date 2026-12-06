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
  Pencil,
  Play,
  RefreshCw,
  Share2,
  ShieldAlert,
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
import { decodeStoredRecord, isValidInvitationId, isValidToken } from '../lib/record-codec.js';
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
import { ClueArcShowcase } from './ClueArcShowcase.jsx';
import { HintboxdFooter } from './HintboxdFooter.jsx';
import { PreviewModal } from './PreviewModal.jsx';
import { CreateLinkModal } from './CreateLinkModal.jsx';
import { InsightsNotification } from './InsightsNotification.jsx';
import { ShortlistReport } from './ShortlistReport.jsx';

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
  const [previewChallenge, setPreviewChallenge] = useState(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createError, setCreateError] = useState('');
  const createIdemRef = useRef('');

  const [csrfToken, setCsrfToken] = useState('');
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

  // Establish opaque HttpOnly guest host session once on mount
  const ensureSession = useCallback(async () => {
    if (csrfToken) return csrfToken;
    try {
      const res = await postResults({ action: 'session' });
      if (res && res.csrfToken) {
        setCsrfToken(res.csrfToken);
        return res.csrfToken;
      }
    } catch {
      // Allow read-only fallback when offline
    }
    return '';
  }, [csrfToken]);

  useEffect(() => {
    ensureSession();
  }, [ensureSession]);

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
        setRecord(decoded);
        setError(null);
        setLastChecked(new Date());

        const entryKey = target.id;
        setLinkStatuses((prev) => ({
          ...prev,
          [entryKey]: {
            status: decoded.status || (decoded.answers ? 'submitted' : 'waiting'),
            hasAnswers: Boolean(decoded.answers),
            verdict: decoded.outcome?.verdict || null,
            expiresAt: decoded.expiresAt || null,
          },
        }));
        if (decoded.answers) {
          setDismissedNotifs(dismissInsightNotification(entryKey));
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        if (reqId !== latestReqIdRef.current) return;
        if (err.status === 404) {
          setView('deleted');
          setRecord(null);
          setError({
            message: 'This invitation was deleted, expired, or belongs to a different browser session.',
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

  // Deduplicated single refresh for My links (NEVER runs on Discover!)
  const refreshMyLinksStatuses = useCallback(async (linksList, { force = false } = {}) => {
    const list = linksList || getSavedHostLinks();
    if (!list.length) return;
    const now = Date.now();
    if (!force && now - lastLinksRefreshRef.current < 15_000) return;
    lastLinksRefreshRef.current = now;
    setCheckingAllLinks(true);

    try {
      const nextMap = {};

      // 1. Batch-list session-owned invitations in ONE single request (capped at 20)
      const sessionIds = list
        .filter((e) => e.invitationId && !e.hostSecret)
        .map((e) => e.invitationId)
        .slice(0, 20);

      if (sessionIds.length > 0) {
        try {
          const listRes = await postResults({ action: 'list', invitationIds: sessionIds });
          for (const item of listRes.items || []) {
            nextMap[item.invitationId] = {
              status: item.status,
              hasAnswers: Boolean(item.hasAnswers),
              verdict: item.verdict || null,
              expiresAt: item.expiresAt || null,
            };
          }
        } catch {
          // Leave previous status intact on transient error
        }
      }

      // 2. Legacy #H links (capped at 5 to respect rate & read limits)
      const legacyEntries = list.filter((e) => e.hostSecret).slice(0, 5);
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
  }, []);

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

  // Bounded backoff refresh ONLY on a visible waiting report: 15s -> 30s -> 60s then STOP (04 item 1)
  useEffect(() => {
    if (view !== 'panel' || !record || record.status !== 'waiting') return;
    const delays = [15_000, 30_000, 60_000];
    let step = 0;
    let timerId = null;
    const controller = new AbortController();

    const scheduleNext = () => {
      if (step >= delays.length) return;
      const delay = delays[step];
      step += 1;
      timerId = setTimeout(async () => {
        if (document.visibilityState === 'visible' && navigator.onLine !== false) {
          await refreshResults(activeTargetRef.current, { silent: true, signal: controller.signal });
        }
        scheduleNext();
      }, delay);
    };

    scheduleNext();

    const onHide = () => {
      if (document.visibilityState !== 'visible' && timerId) {
        clearTimeout(timerId);
        timerId = null;
      }
    };
    const onOffline = () => {
      if (timerId) {
        clearTimeout(timerId);
        timerId = null;
      }
    };

    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('offline', onOffline);
    return () => {
      controller.abort();
      if (timerId) clearTimeout(timerId);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('offline', onOffline);
    };
  }, [view, record?.status, refreshResults]);

  // Throttled focus refresh ONLY when viewing My links (never on Discover!)
  useEffect(() => {
    if (view !== 'studio' || tab !== 'links' || savedLinks.length === 0) return;
    refreshMyLinksStatuses(savedLinks, { force: true });

    const onFocus = () => {
      if (document.visibilityState === 'visible') {
        refreshMyLinksStatuses(savedLinks, { force: false });
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [view, tab, savedLinks, refreshMyLinksStatuses]);

  const openCreateModal = () => {
    createIdemRef.current = generateIdempotencyKey();
    setCreateError('');
    setCreateModalOpen(true);
  };

  const handleCreate = async ({ recipientName = '', occasion = '', budgetMaxInr = null } = {}) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setCreateError('');
    try {
      const tokenCsrf = await ensureSession();
      const idem = createIdemRef.current || generateIdempotencyKey();
      const created = await postResults(
        {
          action: 'create',
          quizId: primaryQuiz.id,
          quizVersion: primaryQuiz.version,
          idempotencyKey: idem,
        },
        { csrfToken: tokenCsrf },
      );

      if (created.csrfToken) setCsrfToken(created.csrfToken);

      // Store ONLY non-secret invitationId + local alias/budget in localStorage (no host secret!)
      const updatedLinks = saveHostLinkEntry({
        invitationId: created.invitationId,
        playerToken: created.playerToken,
        quizId: created.quizId,
        quizVersion: created.quizVersion,
        recipientName,
        occasion,
        budgetMaxInr,
        expiresAt: created.expiresAt,
        label: recipientName || `Broke Club · ${new Date().toLocaleDateString()}`,
      });
      setSavedLinks(updatedLinks);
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
          : 'Revoke this link? Anyone who opens it will see that the challenge is unavailable.',
      )
    ) {
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const tokenCsrf = await ensureSession();
      const payload =
        target.mode === 'legacy'
          ? { action: 'revoke', key: target.id }
          : { action: 'revoke', invitationId: target.id };
      await postResults(payload, { csrfToken: tokenCsrf });

      const updated = updateHostLinkMetadata(target.id, { revoked: true });
      setSavedLinks(updated);
      setLinkStatuses((prev) => ({
        ...prev,
        [target.id]: { status: 'revoked', hasAnswers: false, verdict: null },
      }));

      if (createReplacement) {
        const prevEntry = getSavedHostLinkById(target.id);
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

  const handleDeleteEverywhere = async () => {
    if (busy || !activeTarget || activeTarget.mode === 'none') return;
    if (
      !window.confirm(
        'Permanently delete this report and any shared answers everywhere? This cannot be undone.',
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const tokenCsrf = await ensureSession();
      const payload =
        activeTarget.mode === 'legacy'
          ? { action: 'delete', key: activeTarget.id }
          : { action: 'delete', invitationId: activeTarget.id };
      await postResults(payload, { csrfToken: tokenCsrf });
      setSavedLinks(removeSavedHostLink(activeTarget.id));
      setRecord(null);
      setView('deleted');
      setError(null);
      window.history.replaceState(null, '', '/host/');
    } catch (err) {
      if (err.status === 404) {
        setSavedLinks(removeSavedHostLink(activeTarget.id));
        setRecord(null);
        setView('deleted');
        setError(null);
        window.history.replaceState(null, '', '/host/');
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

  const shareText = `${primaryQuiz.sharePrompt || '$10M and zero supervision. How long do you last?'}\n${playerUrl}`;

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Broke Club · QuizPop',
          text: primaryQuiz.sharePrompt || '$10M and zero supervision. How long do you last?',
          url: playerUrl,
        });
        setShareFeedback('Shared!');
        setTimeout(() => setShareFeedback(''), 2500);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    await copyPlayer();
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

  const saveEditingRecipient = (id) => {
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

  const readyInsightNotifications = savedLinks
    .filter((entry) => {
      const keyId = entry.invitationId || entry.hostSecret;
      return linkStatuses[keyId]?.hasAnswers && !dismissedNotifs.includes(keyId);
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

  const activeSavedEntry = activeTarget.id ? getSavedHostLinkById(activeTarget.id) : null;

  const updateActiveReportPrefs = (patch) => {
    if (!activeTarget.id) return;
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
        <div className="hb-card danger">
          <span className="hb-eyebrow">
            <AlertTriangle size={13} /> NETWORK OR SERVER ERROR
          </span>
          <p style={{ margin: '4px 0 14px' }}>{error.message}</p>
          <button type="button" className="hb-btn-secondary" onClick={() => refreshResults()}>
            <RefreshCw size={15} /> Retry refresh
          </button>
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
        <div className="hb-card">
          {error && (
            <div style={{ marginBottom: 14, padding: 12, borderRadius: 10, background: 'rgba(217,88,120,0.16)', border: '1px solid rgba(217,88,120,0.4)' }}>
              <strong>Refresh failed:</strong> {error.message}{' '}
              <button type="button" className="hb-btn-secondary" style={{ marginLeft: 8, padding: '5px 10px' }} onClick={() => refreshResults()}>
                Retry
              </button>
            </div>
          )}
          <span className="hb-eyebrow">STATUS · WAITING</span>
          <h2 style={{ fontFamily: "'Playfair Display', serif", margin: '4px 0 8px' }}>
            Waiting for shared choices
          </h2>
          <p style={{ margin: 0, color: 'var(--hb-muted)', fontSize: 14, lineHeight: 1.55 }}>
            No shared answers yet. We never send automated reminders or disclose whether someone declined. {formatExpiryShort(record.expiresAt)}.
          </p>
        </div>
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
        record={record}
        outcome={outcome}
        analysis={analysis}
        budgetMaxInr={budgetMaxInr}
        chosenGiftId={chosenGiftId}
        excludedIds={excludedIds}
        fmtStepCash={fmtStepCash}
        onChangeBudget={(nextBudget) => updateActiveReportPrefs({ budgetMaxInr: nextBudget })}
        onPickGift={(gift) =>
          updateActiveReportPrefs({ chosenGiftId: gift.id, chosenGiftTitle: gift.title })
        }
        onClearPick={() => updateActiveReportPrefs({ chosenGiftId: null, chosenGiftTitle: null })}
        onReplaceGift={(rejectedId, reasonId) => {
          const nextExcluded = Array.from(new Set([...excludedIds, rejectedId]));
          const nextReasons = {
            ...(activeSavedEntry?.excludedReasons || {}),
            [rejectedId]: reasonId,
          };
          updateActiveReportPrefs({
            excludedGiftIds: nextExcluded,
            excludedReasons: nextReasons,
          });
        }}
        onUndoExclusions={() =>
          updateActiveReportPrefs({ excludedGiftIds: [], excludedReasons: {} })
        }
        onFindAnother={openCreateModal}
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
                { id: 'discover', label: 'Discover' },
                { id: 'links', label: 'My links', count: savedLinks.length },
                { id: 'how', label: 'How it works' },
                { id: 'library', label: 'Library' },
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
              <motion.button
                type="button"
                className="hb-nav-cta"
                disabled={busy}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                onClick={openCreateModal}
              >
                <Gift size={14} /> {busy ? 'Creating…' : 'Find a gift'}
              </motion.button>
            </div>
          </header>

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

                {/* Single preselected active cover when 1 quiz is live (no swiping through locked decks!) */}
                <section id="pick-challenge" className="hb-hero">
                  <span className="hb-eyebrow">
                    <Sparkles size={13} /> READY TO SEND · {activeChallenges.length} ACTIVE QUIZ
                  </span>
                  <h2 className="hb-title" style={{ marginTop: 6 }}>
                    {primaryQuiz.title}
                  </h2>

                  <div className="hb-single-cover-card">
                    <div className="hb-single-cover-art">
                      <ResponsiveImage
                        src={primaryQuiz.poster}
                        entry={POSTER_MANIFEST[primaryQuiz.poster]}
                        alt={`${primaryQuiz.title} cover poster`}
                        sizes="(max-width: 640px) 78vw, 320px"
                        width="320"
                        height="480"
                        loading="eager"
                        fetchPriority="high"
                      />
                    </div>
                    <div className="hb-single-cover-body">
                      <span className="hb-pill free">{primaryQuiz.meta}</span>
                      <p className="hb-tagline" style={{ textAlign: 'left', marginTop: 10 }}>
                        {primaryQuiz.tagline}
                      </p>
                      <p style={{ margin: '0 0 14px', color: 'var(--hb-muted)', fontSize: 14.5, lineHeight: 1.6, textAlign: 'left' }}>
                        {primaryQuiz.clueLine}
                      </p>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 }}>
                        {primaryQuiz.uncovers.slice(0, 6).map((tag) => (
                          <span key={tag} className="hb-pill">
                            {tag}
                          </span>
                        ))}
                      </div>

                      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
                        <motion.button
                          type="button"
                          className="hb-btn-primary"
                          disabled={busy}
                          whileHover={{ scale: 1.03, y: -2 }}
                          whileTap={{ scale: 0.96 }}
                          onClick={openCreateModal}
                        >
                          <Gift size={16} /> Find a gift
                        </motion.button>
                        <button
                          type="button"
                          className="hb-btn-secondary"
                          onClick={() => setPreviewChallenge(primaryQuiz)}
                        >
                          <Play size={14} /> Preview quiz locally
                        </button>
                      </div>
                    </div>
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
                    <Gift size={13} /> QUIZ LIBRARY
                  </span>
                  <h1 className="hb-title" style={{ marginTop: 6 }}>
                    Available & upcoming quizzes
                  </h1>
                  <p className="hb-section-sub">
                    Broke Club is live today. Upcoming decks stay out of the main send path until their rounds and clue rules are verified.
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
                        sizes="(max-width: 640px) 84vw, 320px"
                        loading="lazy"
                        width="320"
                        height="480"
                      />
                      <div className="hb-lib-body">
                        <span className="hb-eyebrow">{item.badge}</span>
                        <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: 22 }}>
                          {item.title}
                        </h3>
                        <p style={{ margin: 0, fontSize: 13, color: 'var(--hb-muted)', flex: 1 }}>
                          {item.clueLine}
                        </p>
                        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                          {item.playable ? (
                            <button
                              type="button"
                              className="hb-btn-primary"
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
                            className="hb-btn-secondary"
                            style={{ padding: '9px 12px', fontSize: 13 }}
                            onClick={() => setPreviewChallenge(item)}
                          >
                            Preview
                          </button>
                        </div>
                      </div>
                    </motion.article>
                  ))}
                </div>
              </motion.main>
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
                    <span className="hb-eyebrow">SAVED ON THIS DEVICE</span>
                    <h1 className="hb-title" style={{ textAlign: 'left', margin: '4px 0 0' }}>
                      My links
                    </h1>
                  </div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    {savedLinks.length > 0 && (
                      <button
                        type="button"
                        className="hb-btn-secondary"
                        disabled={checkingAllLinks}
                        onClick={() => refreshMyLinksStatuses(savedLinks, { force: true })}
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
                      <Gift size={15} /> Find another gift
                    </motion.button>
                  </div>
                </div>
                <p style={{ color: 'var(--hb-muted)', marginBottom: 20, fontSize: 14 }}>
                  Nicknames, budgets, and picked gifts stay local on this browser. Clearing browser data loses guest access unless you keep your report link saved.
                </p>

                {savedLinks.length === 0 ? (
                  <div className="hb-card">
                    <p style={{ margin: '0 0 14px', color: 'var(--hb-muted)' }}>
                      No gift links created on this device yet.
                    </p>
                    <button type="button" className="hb-btn-primary" onClick={openCreateModal}>
                      Find a gift →
                    </button>
                  </div>
                ) : (
                  savedLinks.map((entry) => {
                    const keyId = entry.invitationId || entry.hostSecret;
                    const live = linkStatuses[keyId];
                    const isEditing = editingId === keyId;
                    const displayName = entry.recipientName || entry.label || 'Unnamed recipient';

                    const effectiveStatus = entry.revoked
                      ? 'revoked'
                      : live?.status || 'waiting';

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
                                    onClick={() => handleRevoke(targetObj, { createReplacement: true })}
                                  >
                                    <XCircle size={13} /> Replace link
                                  </button>
                                </>
                              )}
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

                {/* When Submitted, put the 1-Decision Shortlist RIGHT AT THE TOP (mobile first viewport!) */}
                {record?.answers ? renderReportBody() : null}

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
                      Suggested text: <em>“{primaryQuiz.sharePrompt}”</em> (includes only the QuizPop! link).
                    </p>
                  </div>

                  <div className="hb-card amber">
                    <span className="hb-eyebrow">
                      <KeyRound size={12} /> 2 · KEEP YOUR REPORT ACCESSIBLE
                    </span>
                    <p style={{ margin: '8px 0 10px', fontSize: 13, color: 'var(--hb-muted)', lineHeight: 1.5 }}>
                      <strong>Keep my report on this device:</strong> saved automatically in this browser’s guest session & My links. Clearing browser data loses guest access.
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
                    <p style={{ margin: '8px 0 0', fontSize: 11.5, color: 'var(--hb-muted)' }}>
                      Optional cross-device login sync is hidden until managed OIDC is enabled.
                    </p>
                  </div>
                </div>

                {/* If still Waiting / Revoked / Expired, render status below share controls */}
                {!record?.answers ? renderReportBody() : null}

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
            onPreviewChallenge={setPreviewChallenge}
          />

          <PreviewModal
            challenge={previewChallenge}
            onClose={() => setPreviewChallenge(null)}
            actionLabel={busy ? 'Creating…' : 'Find a gift →'}
            onAction={() => {
              setPreviewChallenge(null);
              openCreateModal();
            }}
          />

          <CreateLinkModal
            open={createModalOpen}
            busy={busy}
            error={createError}
            onClose={() => setCreateModalOpen(false)}
            onConfirm={handleCreate}
          />
        </div>
      </div>
    </MotionConfig>
  );
}
