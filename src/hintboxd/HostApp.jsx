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
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import {
  STARTING_CASH as V1_STARTING_CASH,
  TOTAL_QUESTIONS as V1_TOTAL_QUESTIONS,
  formatMoney as formatMoneyV1,
} from '../lib/broke-club-v1.js';
import {
  STARTING_CASH as V2_STARTING_CASH,
  TOTAL_QUESTIONS as V2_TOTAL_QUESTIONS,
  formatMoney as formatMoneyV2,
} from '../lib/broke-club-v2.js';
import { CHALLENGES, DEFAULT_CHALLENGE_INDEX } from '../lib/challenges-catalog.js';
import { analyzeSubmission } from '../lib/host-analysis.js';
import { decodeStoredRecord } from '../lib/record-codec.js';
import {
  copyTextWithFallback,
  derivePlayerToken,
  generateHostSecret,
  isValidToken,
  postResults,
} from '../lib/client-utils.js';
import {
  dismissInsightNotification,
  getDismissedInsightSecrets,
  getSavedHostLinkBySecret,
  getSavedHostLinks,
  removeSavedHostLink,
  saveHostLinkEntry,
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

function formatTime(date) {
  if (!date) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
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

function ClueCard({ clue, isIsolated = false, index = 0 }) {
  const strengthPct = Math.min(100, Math.round((clue.score / 9) * 100));
  return (
    <motion.div
      className="hb-clue-card"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.06 }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div>
          <span className={`hb-pill ${isIsolated ? 'caution' : 'free'}`}>
            {clue.confidenceLabel || (isIsolated ? 'EMERGING HINT' : 'STRONG MATCH')}
          </span>
          <span className="hb-pill">
            {clue.evidenceCount} CLUE{clue.evidenceCount === 1 ? '' : 'S'} · {clue.distinctContexts} CONTEXT{clue.distinctContexts === 1 ? '' : 'S'}
          </span>
        </div>
        <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: 'var(--hb-gold)' }}>
          SIGNAL {clue.score}
        </span>
      </div>

      <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 23, margin: '10px 0 6px' }}>
        {clue.name}
      </h3>
      <p style={{ margin: '0 0 10px', color: 'var(--hb-cream)', fontSize: 14 }}>{clue.whyItFits}</p>

      {!isIsolated && (
        <div className="hb-meter-track" aria-hidden="true" style={{ marginBottom: 14 }}>
          <motion.div
            className="hb-meter-fill teal"
            initial={{ width: 0 }}
            animate={{ width: `${strengthPct}%` }}
            transition={{ duration: 0.7, ease: 'easeOut', delay: 0.1 + index * 0.06 }}
          />
        </div>
      )}

      {/* Tiered Beginner Gift Blueprints */}
      {clue.tiers && (
        <div className="hb-tier-grid">
          <div className="hb-tier-box">
            <span className="hb-tier-label">Small & easy win</span>
            <p>{clue.tiers.small}</p>
          </div>
          <div className="hb-tier-box">
            <span className="hb-tier-label">Everyday upgrade</span>
            <p>{clue.tiers.medium}</p>
          </div>
          <div className="hb-tier-box">
            <span className="hb-tier-label">Statement / big gift</span>
            <p>{clue.tiers.statement}</p>
          </div>
          <div className="hb-tier-box">
            <span className="hb-tier-label">Zero-clutter experience</span>
            <p>{clue.tiers.experience}</p>
          </div>
        </div>
      )}

      {clue.tiers && (
        <div className="hb-tier-notes">
          <p>
            <strong style={{ color: '#82edd4' }}>Safe bonus add-on: </strong>
            {clue.tiers.safeAddOn}
          </p>
          <p>
            <strong style={{ color: '#ff9ba6' }}>What to avoid: </strong>
            {clue.tiers.avoid}
          </p>
        </div>
      )}

      <details style={{ marginTop: 12 }}>
        <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 700, color: 'var(--hb-gold)' }}>
          See exact quiz evidence ({clue.evidence.length}) & checks before buying
        </summary>
        <div style={{ marginTop: 10 }}>
          {clue.evidence.map((ev) => (
            <div key={`${ev.round}-${ev.label}`} className="hb-evidence-row">
              <div>
                <strong>{ev.label}</strong>{' '}
                <span className={`hb-pill ${ev.isFreeRound ? 'free' : ''}`}>
                  {ev.isFreeRound ? 'FREE ROUND' : ev.costFormatted}
                </span>
                {ev.isCheapestInRound && <span className="hb-pill caution">CHEAPEST PICK</span>}
              </div>
              <div style={{ fontSize: 12, color: 'var(--hb-muted)', marginTop: 3 }}>
                Round {ev.round} (Day {ev.day}): {ev.prompt}
              </div>
            </div>
          ))}
          <p style={{ margin: '10px 0 6px', fontSize: 13, color: 'var(--hb-muted)' }}>
            <strong style={{ color: 'var(--hb-cream)' }}>Competing explanation: </strong>
            {clue.competingExplanation}
          </p>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--hb-muted)' }}>
            <strong style={{ color: 'var(--hb-cream)' }}>Before buying: </strong>
            {clue.whatToCheck}
          </p>
        </div>
      </details>
    </motion.div>
  );
}

export function HostApp() {
  const [tab, setTab] = useState('discover');
  const [activeIndex, setActiveIndex] = useState(DEFAULT_CHALLENGE_INDEX);
  const [previewChallenge, setPreviewChallenge] = useState(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createError, setCreateError] = useState('');
  const [savedLinks, setSavedLinks] = useState(() => getSavedHostLinks());
  const [dismissedNotifs, setDismissedNotifs] = useState(() => getDismissedInsightSecrets());
  const [checkingAllLinks, setCheckingAllLinks] = useState(false);
  const [editingSecret, setEditingSecret] = useState('');
  const [editNameDraft, setEditNameDraft] = useState('');
  const [editOccasionDraft, setEditOccasionDraft] = useState('');
  const [copiedLinkSecret, setCopiedLinkSecret] = useState('');

  const [hostSecret, setHostSecret] = useState(() =>
    typeof window !== 'undefined' && window.location.hash
      ? window.location.hash.slice(1).trim().toLowerCase()
      : '',
  );
  const hostSecretRef = useRef(hostSecret);
  hostSecretRef.current = hostSecret;
  const latestReqIdRef = useRef(0);
  const silentBusyRef = useRef(false);

  const [playerUrl, setPlayerUrl] = useState('');
  const [hostUrl, setHostUrl] = useState('');
  const [view, setView] = useState('studio'); // 'studio' | 'invalid' | 'panel' | 'deleted'
  const [busy, setBusy] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);
  const [error, setError] = useState(null);
  const [record, setRecord] = useState(null);
  const [lastChecked, setLastChecked] = useState(null);
  const [linkStatuses, setLinkStatuses] = useState({}); // hostSecret -> { status, hasAnswers, verdict }

  const [copiedPlayer, setCopiedPlayer] = useState(false);
  const [hasSharedLink, setHasSharedLink] = useState(false);
  const [copiedHost, setCopiedHost] = useState(false);
  const [playerFallback, setPlayerFallback] = useState('');
  const [hostFallback, setHostFallback] = useState('');
  const [showReceipt, setShowReceipt] = useState(true);

  const active = CHALLENGES[activeIndex];

  const refreshResults = useCallback(async (secretToRead, { silent = false } = {}) => {
    const key = (secretToRead || hostSecretRef.current || '').trim().toLowerCase();
    if (!key) return;
    if (silent && silentBusyRef.current) return;

    const reqId = ++latestReqIdRef.current;
    if (silent) {
      silentBusyRef.current = true;
    } else {
      setLoadingReport(true);
      setError(null);
    }

    try {
      const data = await postResults({ action: 'read', key });
      if (reqId !== latestReqIdRef.current) return;
      const decoded = data.outcome ? data : decodeStoredRecord(data);
      setRecord(decoded);
      setError(null);
      setLastChecked(new Date());
      setLinkStatuses((prev) => ({
        ...prev,
        [key]: {
          status: decoded.answers ? 'submitted' : decoded.status || 'pending',
          hasAnswers: Boolean(decoded.answers),
          verdict: decoded.outcome?.verdict || null,
        },
      }));
      if (decoded.answers) {
        setDismissedNotifs(dismissInsightNotification(key));
      }
    } catch (err) {
      if (reqId !== latestReqIdRef.current) return;
      if (err.status === 404) {
        setView('deleted');
        setRecord(null);
        setError({
          message: 'This secret gift link was deleted or does not exist.',
          retryable: false,
        });
      } else if (!silent) {
        setError({
          message:
            err.message ||
            'Could not reach the server. Your gift dossier may still exist — tap Retry refresh.',
          retryable: true,
        });
      }
    } finally {
      if (silent) {
        silentBusyRef.current = false;
      } else if (reqId === latestReqIdRef.current) {
        setLoadingReport(false);
      }
    }
  }, []);

  const refreshSavedLinkStatuses = useCallback(async (linksList) => {
    if (!linksList || linksList.length === 0) return;
    setCheckingAllLinks(true);
    try {
      const recent = linksList.slice(0, 15);
      const results = await Promise.all(
        recent.map(async (entry) => {
          try {
            const data = await postResults({ action: 'read', key: entry.hostSecret });
            const decoded = data.outcome ? data : decodeStoredRecord(data);
            return [
              entry.hostSecret,
              {
                status: decoded.answers ? 'submitted' : decoded.status || 'pending',
                hasAnswers: Boolean(decoded.answers),
                verdict: decoded.outcome?.verdict || null,
              },
            ];
          } catch (err) {
            if (err.status === 404) {
              return [entry.hostSecret, { status: 'deleted', hasAnswers: false, verdict: null }];
            }
            return null;
          }
        }),
      );
      const nextMap = {};
      for (const pair of results) {
        if (pair) nextMap[pair[0]] = pair[1];
      }
      if (Object.keys(nextMap).length > 0) {
        setLinkStatuses((prev) => ({ ...prev, ...nextMap }));
      }
    } finally {
      setCheckingAllLinks(false);
    }
  }, []);

  const openChallenge = useCallback(
    async (rawSecret) => {
      const secret = (rawSecret || '').trim().toLowerCase();
      if (!secret) {
        hostSecretRef.current = '';
        setHostSecret('');
        setRecord(null);
        setError(null);
        setView('studio');
        return;
      }
      if (!isValidToken(secret)) {
        hostSecretRef.current = secret;
        setHostSecret(secret);
        setRecord(null);
        setView('invalid');
        return;
      }
      const pToken = await derivePlayerToken(secret);
      hostSecretRef.current = secret;
      setHostSecret(secret);
      setPlayerUrl(`${window.location.origin}/play.html#${pToken}`);
      setHostUrl(`${window.location.origin}/host/#${secret}`);
      setCopiedPlayer(false);
      setHasSharedLink(false);
      setCopiedHost(false);
      setPlayerFallback('');
      setHostFallback('');
      setView('panel');
      await refreshResults(secret);
    },
    [refreshResults],
  );

  useEffect(() => {
    const initial = window.location.hash ? window.location.hash.slice(1).trim().toLowerCase() : '';
    if (initial) {
      openChallenge(initial);
    }
    const onHash = () => {
      const next = window.location.hash ? window.location.hash.slice(1).trim().toLowerCase() : '';
      openChallenge(next);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [openChallenge]);

  // Live auto-refresh every 3s while visible + instant refresh on tab focus, visibility return, or cross-tab sync ping
  useEffect(() => {
    if (view !== 'panel' || !hostSecret || record?.answers) return;

    const tick = () => {
      if (document.visibilityState === 'visible') {
        refreshResults(hostSecret, { silent: true });
      }
    };
    const onFocus = () => refreshResults(hostSecret, { silent: true });
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshResults(hostSecret, { silent: true });
      }
    };
    const onStorage = (e) => {
      if (e.key === 'qp_sync_event') {
        refreshResults(hostSecret, { silent: true });
      }
    };

    const timer = setInterval(tick, 3000);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('storage', onStorage);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('storage', onStorage);
    };
  }, [view, hostSecret, record?.answers, refreshResults]);

  // Also keep saved links synced on the main Hintboxd page (Discover & My links)
  useEffect(() => {
    if (view !== 'studio' || savedLinks.length === 0) return;
    refreshSavedLinkStatuses(savedLinks);

    const onFocus = () => refreshSavedLinkStatuses(savedLinks);
    const onStorage = (e) => {
      if (e.key === 'qp_sync_event') {
        refreshSavedLinkStatuses(savedLinks);
      }
    };
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshSavedLinkStatuses(savedLinks);
      }
    }, 8000);

    window.addEventListener('focus', onFocus);
    window.addEventListener('storage', onStorage);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('storage', onStorage);
    };
  }, [view, tab, savedLinks, refreshSavedLinkStatuses]);

  const openCreateModal = () => {
    setCreateError('');
    setCreateModalOpen(true);
  };

  const handleCreate = async ({ recipientName = '', occasion = '' } = {}) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setCreateError('');
    try {
      const secret = generateHostSecret();
      await postResults({ action: 'create', key: secret });
      const pToken = await derivePlayerToken(secret);
      const updatedLinks = saveHostLinkEntry({
        hostSecret: secret,
        playerToken: pToken,
        quizId: 'broke-club',
        recipientName,
        occasion,
        label: recipientName || `Broke Club Gift Hunt · ${new Date().toLocaleDateString()}`,
      });
      setSavedLinks(updatedLinks);
      setCreateModalOpen(false);
      if (window.location.pathname.startsWith('/host')) {
        window.history.replaceState(null, '', `/host/#${secret}`);
        await openChallenge(secret);
      } else {
        window.location.assign(`/host/#${secret}`);
      }
    } catch (err) {
      const msg =
        err.status === 409
          ? 'Link collision — tap Create again.'
          : err.message || 'Could not create secret quiz link. Please try again.';
      setCreateError(msg);
      setError({ message: msg, retryable: true });
    } finally {
      setBusy(false);
    }
  };

  const startEditingRecipient = (entry) => {
    setEditingSecret(entry.hostSecret);
    setEditNameDraft(entry.recipientName || '');
    setEditOccasionDraft(entry.occasion || '');
  };

  const saveEditingRecipient = (secret, playerToken = '') => {
    const exists = getSavedHostLinkBySecret(secret);
    const updated = exists
      ? updateHostLinkRecipient(secret, {
          recipientName: editNameDraft,
          occasion: editOccasionDraft,
        })
      : saveHostLinkEntry({
          hostSecret: secret,
          playerToken,
          recipientName: editNameDraft,
          occasion: editOccasionDraft,
        });
    setSavedLinks(updated);
    setEditingSecret('');
  };

  const copySavedPlayerLink = async (entry) => {
    const token = entry.playerToken || (await derivePlayerToken(entry.hostSecret));
    const url = `${window.location.origin}/play.html#${token}`;
    const res = await copyTextWithFallback(url);
    if (res.copied) {
      setCopiedLinkSecret(entry.hostSecret);
      setTimeout(() => setCopiedLinkSecret(''), 2200);
    }
  };

  const readyInsightNotifications = savedLinks
    .filter(
      (entry) =>
        linkStatuses[entry.hostSecret]?.hasAnswers &&
        !dismissedNotifs.includes(entry.hostSecret),
    )
    .map((entry) => ({
      ...entry,
      ...linkStatuses[entry.hostSecret],
    }));

  const handleDismissNotif = (secret) => {
    setDismissedNotifs(dismissInsightNotification(secret));
  };

  const handleDismissAllNotifs = () => {
    let updated = dismissedNotifs;
    for (const item of readyInsightNotifications) {
      updated = dismissInsightNotification(item.hostSecret);
    }
    setDismissedNotifs(updated);
  };

  const activeSavedEntry = hostSecret ? getSavedHostLinkBySecret(hostSecret) : null;

  const handleDelete = async () => {
    if (busy) return;
    if (!window.confirm('Permanently delete this gift dossier and any shared answers? This cannot be undone.')) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await postResults({ action: 'delete', key: hostSecret });
      setSavedLinks(removeSavedHostLink(hostSecret));
      setRecord(null);
      setView('deleted');
      setError(null);
      window.history.replaceState(null, '', '/host/');
    } catch (err) {
      if (err.status === 404) {
        setSavedLinks(removeSavedHostLink(hostSecret));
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

  const copyPlayer = async () => {
    setHasSharedLink(true);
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
    if ((nextTab === 'links' || nextTab === 'discover') && savedLinks.length > 0) {
      refreshSavedLinkStatuses(savedLinks);
    }
  };

  const renderStatusTracker = () => {
    const isSubmitted = Boolean(record?.answers);
    const isInProgress = !isSubmitted && record?.status === 'in_progress';
    const currentStage = isSubmitted ? 3 : isInProgress ? 1 : 0; // 0..3
    const progressPct = isSubmitted ? 100 : isInProgress ? 38 : hasSharedLink ? 14 : 6;

    const stages = [
      {
        id: 'shared',
        label: 'Link shared',
        state: isInProgress || isSubmitted || hasSharedLink ? 'done' : 'active',
      },
      {
        id: 'quizzing',
        label: 'Quizzing in process',
        state: isSubmitted ? 'done' : isInProgress ? 'active' : 'upcoming',
      },
      {
        id: 'results',
        label: 'Results given',
        state: isSubmitted ? 'done' : 'upcoming',
      },
      {
        id: 'recommendations',
        label: 'Get your gift recommendations',
        state: isSubmitted ? 'ready' : 'upcoming',
      },
    ];

    const headline = isSubmitted
      ? 'Results received — your gift guide is ready!'
      : isInProgress
        ? 'They are taking the quiz right now…'
        : 'Link ready — share it to start tracking';

    const subtext = isSubmitted
      ? 'They tapped “Get my result” on QuizPop! Scroll down to unwrap your tailored gift recommendations.'
      : isInProgress
        ? 'They opened your decoy link and started answering. This tracker refreshes automatically as soon as they tap “Get my result”.'
        : 'Copy the player link above and send it over. Once they start the quiz, this tracker will advance automatically.';

    return (
      <motion.section
        className="hb-card hb-tracker-card"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        aria-label="Gift challenge progress"
      >
        <div className="hb-tracker-top">
          <div>
            <span className="hb-eyebrow">
              STATUS · {isSubmitted ? 'UNWRAPPED' : isInProgress ? 'LIVE IN PROGRESS' : 'WAITING FOR PLAYER'}
            </span>
            <h2 style={{ fontFamily: "'Playfair Display', serif", margin: '4px 0 6px', fontSize: 'clamp(22px, 3vw, 28px)' }}>
              {headline}
            </h2>
            <p style={{ margin: 0, color: 'var(--hb-muted)', fontSize: 13.5 }}>{subtext}</p>
          </div>

          {isSubmitted && (
            <motion.button
              type="button"
              className="hb-btn-primary"
              style={{ padding: '10px 18px', fontSize: 13.5, flexShrink: 0 }}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              onClick={() =>
                document
                  .getElementById('gift-recommendations')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
            >
              <Gift size={15} /> Jump to gift guide
            </motion.button>
          )}
        </div>

        <div className="hb-tracker-bar-wrap">
          <div className="hb-tracker-line" aria-hidden="true">
            <motion.div
              className="hb-tracker-line-fill"
              initial={{ width: 0 }}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.65, ease: 'easeOut' }}
            />
          </div>

          <ol className="hb-tracker-steps">
            {stages.map((st, idx) => (
              <li
                key={st.id}
                className={`hb-tracker-step is-${st.state}`}
                aria-current={idx === currentStage ? 'step' : undefined}
              >
                <div className="hb-tracker-dot">
                  {st.state === 'done' || st.state === 'ready' ? (
                    <Check size={14} />
                  ) : (
                    <span>{idx + 1}</span>
                  )}
                </div>
                <span className="hb-tracker-label">{st.label}</span>
              </li>
            ))}
          </ol>
        </div>
      </motion.section>
    );
  };

  const renderReport = () => {
    if (loadingReport && !record) {
      return (
        <div className="hb-card">
          <span className="hb-eyebrow">OPENING SECRET DOSSIER…</span>
          <p style={{ margin: 0, color: 'var(--hb-muted)' }}>Checking current progress…</p>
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

    if (!record.answers) {
      return (
        <>
          {error && (
            <div className="hb-card danger" style={{ marginBottom: 14 }}>
              <strong>Refresh failed:</strong> {error.message}{' '}
              <button type="button" className="hb-btn-secondary" style={{ marginLeft: 8, padding: '5px 10px' }} onClick={() => refreshResults()}>
                Retry refresh
              </button>
            </div>
          )}
          {renderStatusTracker()}
        </>
      );
    }

    const outcome = record.outcome;
    if (!outcome) {
      return (
        <>
          {renderStatusTracker()}
          <div className="hb-card amber">
            <span className="hb-eyebrow">LEGACY RECORD</span>
            <p style={{ margin: 0 }}>
              Decoded legacy record ({record.answers.length} choices), but it did not match a complete run: {record.legacyWarning || 'incomplete data'}.
            </p>
          </div>
        </>
      );
    }

    const isV2 = outcome.quizVersion === 2;
    const startCash = isV2 ? V2_STARTING_CASH : V1_STARTING_CASH;
    const totalQ = isV2 ? V2_TOTAL_QUESTIONS : V1_TOTAL_QUESTIONS;
    const fmtStepCash = isV2 ? formatMoneyV2 : formatMoneyV1;
    const analysis = analyzeSubmission(outcome);
    const cashPct = Math.max(0, Math.min(100, Math.round((outcome.cash / startCash) * 100)));
    const auraPct = Math.max(8, Math.min(100, Math.round(((outcome.aura + 200) / 600) * 100)));
    const progressPct = Math.round((outcome.answeredCount / totalQ) * 100);

    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }}>
        {error && (
          <div className="hb-card danger">
            <strong>Refresh failed:</strong> {error.message}{' '}
            <button type="button" className="hb-btn-secondary" style={{ marginLeft: 8, padding: '5px 10px' }} onClick={() => refreshResults()}>
              Retry refresh
            </button>
          </div>
        )}

        {renderStatusTracker()}

        {/* 1. Beginner Gift-Picking Guide Header & Personality Archetype */}
        {analysis.profile && (
          <section id="gift-recommendations" className="hb-card amber">
            <span className="hb-eyebrow">
              <Gift size={13} /> YOUR BEGINNER GIFT-PICKING GUIDE
            </span>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(26px, 4vw, 38px)', margin: '6px 0 8px' }}>
              {analysis.profile.archetype}
            </h2>
            <p style={{ margin: '0 0 14px', color: 'var(--hb-cream)', fontSize: 15, lineHeight: 1.6 }}>
              {analysis.profile.summary}
            </p>

            <div className="hb-profile-grid">
              <div className="hb-profile-box">
                <span className="hb-tier-label">How to wrap & present it</span>
                <p>{analysis.profile.wrappingTip}</p>
              </div>
              <div className="hb-profile-box">
                <span className="hb-tier-label">How to read their quiz choices</span>
                <p>{analysis.profile.strategyRead}</p>
              </div>
            </div>

            {analysis.profile.colourCue && (
              <div className="hb-colour-bar">
                <span
                  className="hb-colour-swatch"
                  style={{ background: analysis.profile.colourCue.swatch }}
                  aria-hidden="true"
                />
                <div>
                  <strong>Colour cue: {analysis.profile.colourCue.name}</strong>
                  <div style={{ fontSize: 13, color: 'var(--hb-muted)' }}>
                    {analysis.profile.colourCue.tip}
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* 2. Ready-Made Beginner Gift Bundle Recipes */}
        {analysis.bundles && analysis.bundles.length > 0 && (
          <section className="hb-card">
            <span className="hb-eyebrow">
              <Sparkles size={13} /> READY-MADE GIFT BUNDLE RECIPES
            </span>
            <h2 style={{ fontFamily: "'Playfair Display', serif", margin: '4px 0 8px' }}>
              Easy combos you can put together today
            </h2>
            <p style={{ margin: '0 0 16px', color: 'var(--hb-muted)', fontSize: 14 }}>
              Not sure where to start? Combine a main piece, a colour/practical add-on, and a personal touch using these tailored recipes.
            </p>

            <div className="hb-bundle-grid">
              {analysis.bundles.map((bundle) => (
                <div key={bundle.id} className="hb-bundle-card">
                  <span className="hb-pill free">{bundle.badge}</span>
                  <h3>{bundle.title}</h3>
                  <ul>
                    {bundle.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <p className="hb-bundle-why">{bundle.whyItWorks}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3. All Ranked Gift Predictions & Budget Tiers */}
        <section className="hb-card">
          <span className="hb-eyebrow">
            <Gift size={13} /> ALL GIFT PREDICTIONS & BUDGET TIERS
          </span>
          <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(24px, 3.8vw, 34px)', margin: '4px 0 8px' }}>
            Every interest clue their quiz uncovered
          </h2>
          <p style={{ margin: '0 0 18px', color: 'var(--hb-muted)', fontSize: 14 }}>
            {analysis.evidenceNote}
          </p>

          {analysis.strongClues.length > 0 ? (
            analysis.strongClues.map((clue, i) => (
              <ClueCard key={clue.id} clue={clue} index={i} />
            ))
          ) : (
            <div className="hb-card amber" style={{ marginBottom: 14 }}>
              <strong>No repeated multi-round clues yet.</strong>
              <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--hb-muted)' }}>
                This run did not repeat a single hobby category across multiple rounds. Explore the emerging hints, ready-made backup combo, and full itemised receipt below.
              </p>
            </div>
          )}

          {analysis.isolatedHints.length > 0 && (
            <div style={{ marginTop: 18 }}>
              <span className="hb-eyebrow" style={{ marginBottom: 10 }}>
                BONUS & EMERGING HINTS ({analysis.isolatedHints.length})
              </span>
              {analysis.isolatedHints.map((hint, i) => (
                <ClueCard key={hint.id} clue={hint} isIsolated index={i} />
              ))}
            </div>
          )}

          {(analysis.vibeNotes.length > 0 || analysis.practicalNotes.length > 0) && (
            <div className="hb-clue-card" style={{ marginTop: 16 }}>
              <div className="hb-eyebrow">STYLE, COLOUR & EVERYDAY PROBLEM-SOLVER NOTES</div>
              {analysis.vibeNotes.map((n) => (
                <p key={`${n.round}-${n.topic}`} style={{ margin: '8px 0', fontSize: 14 }}>
                  <strong style={{ color: 'var(--hb-gold)' }}>{n.topic}:</strong> {n.label} —{' '}
                  <span style={{ color: 'var(--hb-muted)' }}>{n.detail}</span>
                </p>
              ))}
              {analysis.practicalNotes.map((p) => (
                <p key={`practical-${p.round}`} style={{ margin: '8px 0', fontSize: 14 }}>
                  <strong style={{ color: '#82edd4' }}>Everyday annoyance (Round {p.round}):</strong>{' '}
                  {p.label} — <span style={{ color: 'var(--hb-muted)' }}>{p.suggestion}</span>
                </p>
              ))}
            </div>
          )}

          {analysis.beginnerChecklist && analysis.beginnerChecklist.length > 0 && (
            <div className="hb-clue-card" style={{ marginTop: 14 }}>
              <div className="hb-eyebrow">BEGINNER PRE-BUY CHECKLIST</div>
              <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 14, lineHeight: 1.6, color: 'var(--hb-cream)' }}>
                {analysis.beginnerChecklist.map((item) => (
                  <li key={item} style={{ marginBottom: 5 }}>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Disguise Game Scorecard */}
        <section className="hb-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <span className="hb-eyebrow">
              <Sparkles size={13} /> THEIR QUIZ SCORE · {record.quizId} v{record.quizVersion}
            </span>
            {record.isLegacy && <span className="hb-pill caution">LEGACY RECORD</span>}
          </div>

          <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(22px, 3.5vw, 30px)', margin: '6px 0 6px' }}>
            {outcome.verdict}
          </h2>
          <p style={{ margin: '0 0 16px', color: 'var(--hb-muted)', fontSize: 14 }}>{outcome.roast}</p>

          <div className="hb-hud-grid">
            <div className="hb-hud-tile">
              <div className="hb-hud-label">Remaining balance</div>
              <div className="hb-hud-val">{outcome.cashFormatted}</div>
              <div className="hb-meter-track">
                <motion.div
                  className={`hb-meter-fill ${outcome.bankrupt ? 'crimson' : 'teal'}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${outcome.bankrupt ? 100 : cashPct}%` }}
                  transition={{ duration: 0.75, ease: 'easeOut' }}
                />
              </div>
            </div>

            <div className="hb-hud-tile">
              <div className="hb-hud-label">Final aura</div>
              <div className="hb-hud-val">{outcome.aura} aura</div>
              <div className="hb-meter-track">
                <motion.div
                  className="hb-meter-fill"
                  initial={{ width: 0 }}
                  animate={{ width: `${auraPct}%` }}
                  transition={{ duration: 0.75, ease: 'easeOut', delay: 0.1 }}
                />
              </div>
            </div>

            <div className="hb-hud-tile">
              <div className="hb-hud-label">Ending day</div>
              <div className="hb-hud-val">Day {outcome.endDay} / 100</div>
              <div className="hb-meter-track">
                <motion.div
                  className="hb-meter-fill"
                  initial={{ width: 0 }}
                  animate={{ width: `${outcome.endDay}%` }}
                  transition={{ duration: 0.7, delay: 0.15 }}
                />
              </div>
            </div>

            <div className="hb-hud-tile">
              <div className="hb-hud-label">Decisions made</div>
              <div className="hb-hud-val">
                {outcome.answeredCount} / {totalQ}
              </div>
              <div className="hb-meter-track">
                <motion.div
                  className="hb-meter-fill teal"
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPct}%` }}
                  transition={{ duration: 0.7, delay: 0.2 }}
                />
              </div>
            </div>

            <div className="hb-hud-tile full">
              <div className="hb-hud-label">Biggest bill</div>
              <div className="hb-hud-val" style={{ fontSize: 19 }}>
                {outcome.topBill.label} ({outcome.topBill.costFormatted})
              </div>
            </div>
          </div>
        </section>

        {/* Itemised Decision Receipt */}
        <section className="hb-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div>
              <span className="hb-eyebrow">EVERY CHOICE THEY TAPPED</span>
              <h2 style={{ fontFamily: "'Playfair Display', serif", margin: '4px 0 0' }}>
                Itemised decision receipt ({outcome.steps.length})
              </h2>
            </div>
            <button
              type="button"
              className="hb-btn-secondary"
              onClick={() => setShowReceipt((v) => !v)}
            >
              {showReceipt ? 'Hide receipt' : 'Show receipt'}
            </button>
          </div>

          <AnimatePresence initial={false}>
            {showReceipt && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                style={{ overflow: 'hidden', marginTop: 14 }}
              >
                {outcome.steps.map((step) => (
                  <div key={step.round} className="hb-receipt-row">
                    <span className="hb-pill">
                      R{step.round} · D{step.day}
                    </span>
                    <div>
                      <div style={{ fontSize: 13, color: 'var(--hb-muted)' }}>{step.prompt}</div>
                      <div style={{ fontWeight: 700, marginTop: 2 }}>{step.label}</div>
                    </div>
                    <div style={{ textAlign: 'right', fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}>
                      <div style={{ color: step.cost === 0 ? '#82edd4' : 'var(--hb-gold)', fontWeight: 700 }}>
                        {step.costFormatted}
                      </div>
                      <div style={{ color: 'var(--hb-muted)' }}>
                        {step.auraDelta > 0 ? '+' : ''}
                        {step.auraDelta} aura · {fmtStepCash(step.cashAfter)}
                      </div>
                    </div>
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </motion.div>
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
                { id: 'how', label: 'How it works' },
                { id: 'library', label: 'Disguise library' },
                { id: 'links', label: 'My links', count: savedLinks.length },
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
                <Gift size={14} /> {busy ? 'Creating…' : 'New secret link'}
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
                      onOpenDossier={(secret) => {
                        handleDismissNotif(secret);
                        window.location.href = `/host/#${secret}`;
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

                <section id="pick-challenge" className="hb-hero">
                  <motion.span
                    className="hb-eyebrow"
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                  >
                    <Sparkles size={13} /> CHOOSE YOUR DECOY QUIZ
                  </motion.span>
                  <motion.h2
                    className="hb-title"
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
                              whileHover={{ scale: 1.04, y: -2 }}
                              whileTap={{ scale: 0.96 }}
                              onClick={openCreateModal}
                            >
                              <Gift size={16} />
                              {busy ? 'Creating secret link…' : 'Create secret quiz link'}
                            </motion.button>
                          ) : (
                            <button type="button" className="hb-btn-primary" disabled>
                              Coming soon
                            </button>
                          )}
                          <motion.button
                            type="button"
                            className="hb-link-preview"
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={() => setPreviewChallenge(active)}
                          >
                            Preview disguise
                          </motion.button>
                        </div>
                        {error && (
                          <p style={{ color: '#ff9ba6', marginTop: 14, fontSize: 14 }}>{error.message}</p>
                        )}
                      </motion.div>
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
                      transition={{ delay: idx * 0.06 }}
                      whileHover={{ y: -6 }}
                    >
                      <img src={item.poster} alt={item.title} />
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
                              className="hb-btn-primary"
                              style={{ flex: 1, padding: '9px 12px', fontSize: 13 }}
                              disabled={busy}
                              onClick={openCreateModal}
                            >
                              {busy ? 'Creating…' : 'Create link'}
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
                    <span className="hb-eyebrow">LOCAL BROWSER BOOKMARKS</span>
                    <h1 className="hb-title" style={{ textAlign: 'left', margin: '4px 0 0' }}>
                      My secret gift links
                    </h1>
                  </div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    {savedLinks.length > 0 && (
                      <button
                        type="button"
                        className="hb-btn-secondary"
                        disabled={checkingAllLinks}
                        onClick={() => refreshSavedLinkStatuses(savedLinks)}
                      >
                        <RefreshCw size={14} /> {checkingAllLinks ? 'Checking…' : 'Refresh statuses'}
                      </button>
                    )}
                    <motion.button
                      type="button"
                      className="hb-btn-primary"
                      style={{ padding: '10px 18px', fontSize: 14 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={openCreateModal}
                    >
                      <Gift size={15} /> New secret link
                    </motion.button>
                  </div>
                </div>
                <p style={{ color: 'var(--hb-muted)', marginBottom: 20, fontSize: 14 }}>
                  Track who you sent each quiz to, check their live progress, and open their unwrapped gift clues. Names are stored only in this browser.
                </p>

                {savedLinks.length === 0 ? (
                  <div className="hb-card">
                    <p style={{ margin: '0 0 14px', color: 'var(--hb-muted)' }}>
                      No secret gift links saved in this browser yet.
                    </p>
                    <button type="button" className="hb-btn-primary" onClick={openCreateModal}>
                      Create your first secret link →
                    </button>
                  </div>
                ) : (
                  savedLinks.map((entry) => {
                    const live = linkStatuses[entry.hostSecret];
                    const isEditing = editingSecret === entry.hostSecret;
                    const displayName = entry.recipientName || entry.label || 'Unnamed recipient';
                    const badgeText =
                      live?.status === 'submitted'
                        ? 'Results ready — open gift guide'
                        : live?.status === 'in_progress'
                          ? 'Quizzing in process'
                          : live?.status === 'deleted'
                            ? 'Deleted'
                            : 'Link shared · Waiting';
                    const badgeTone =
                      live?.status === 'submitted'
                        ? 'free'
                        : live?.status === 'in_progress'
                          ? 'caution'
                          : '';
                    return (
                      <motion.div
                        key={entry.hostSecret}
                        className={`hb-card ${live?.status === 'submitted' ? 'amber' : ''}`}
                        whileHover={isEditing ? undefined : { y: -2 }}
                      >
                        {isEditing ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              saveEditingRecipient(entry.hostSecret, entry.playerToken);
                            }}
                          >
                            <div className="hb-eyebrow">EDIT RECIPIENT DETAILS</div>
                            <div className="hb-grid-2" style={{ gap: 10 }}>
                              <input
                                type="text"
                                className="hb-input hb-input-sans"
                                placeholder="Recipient's name (e.g. Maya, Alex)"
                                maxLength={60}
                                autoFocus
                                value={editNameDraft}
                                onChange={(e) => setEditNameDraft(e.target.value)}
                              />
                              <input
                                type="text"
                                className="hb-input hb-input-sans"
                                placeholder="Occasion or note (optional)"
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
                                onClick={() => setEditingSecret('')}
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
                                {entry.occasion && <span className="hb-pill">{entry.occasion}</span>}
                                <span className={`hb-pill ${badgeTone}`}>{badgeText}</span>
                              </div>
                              <div style={{ fontSize: 12, color: 'var(--hb-muted)', fontFamily: "'JetBrains Mono', monospace", display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <Clock size={12} />
                                <span>Created {new Date(entry.createdAt).toLocaleString()}</span>
                                {live?.verdict && <span>· {live.verdict}</span>}
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="hb-btn-secondary"
                                style={{ padding: '8px 12px', fontSize: 13 }}
                                onClick={() => startEditingRecipient(entry)}
                                title="Edit recipient name"
                              >
                                <Pencil size={13} /> Rename
                              </button>
                              {live?.status !== 'deleted' && (
                                <button
                                  type="button"
                                  className="hb-btn-secondary"
                                  style={{ padding: '8px 12px', fontSize: 13 }}
                                  onClick={() => copySavedPlayerLink(entry)}
                                >
                                  {copiedLinkSecret === entry.hostSecret ? <Check size={13} /> : <Copy size={13} />}
                                  {copiedLinkSecret === entry.hostSecret ? 'Copied' : 'Copy quiz link'}
                                </button>
                              )}
                              <button
                                type="button"
                                className="hb-btn-primary"
                                style={{ padding: '9px 18px', fontSize: 14 }}
                                onClick={() => {
                                  window.location.href = `/host/#${entry.hostSecret}`;
                                }}
                              >
                                {live?.status === 'submitted' ? 'View gift guide →' : 'Open progress →'}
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
                    <ShieldAlert size={13} /> INVALID HOST LINK
                  </span>
                  <h2 style={{ fontFamily: "'Playfair Display', serif", margin: '4px 0 8px' }}>
                    This gift dossier URL looks incomplete
                  </h2>
                  <p style={{ color: 'var(--hb-muted)', marginBottom: 18 }}>
                    Check your bookmark or create a fresh secret quiz link from Hintboxd.
                  </p>
                  <button type="button" className="hb-btn-primary" onClick={() => goStudio('discover')}>
                    Create a new secret link →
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
                  <span className="hb-eyebrow">{error ? 'NOT FOUND' : 'DELETED'}</span>
                  <h2 style={{ fontFamily: "'Playfair Display', serif", margin: '4px 0 8px' }}>
                    {error ? 'Gift dossier not found' : 'Gift dossier permanently deleted'}
                  </h2>
                  <p style={{ color: 'var(--hb-muted)', marginBottom: 18 }}>
                    {error
                      ? error.message
                      : 'The invitation and any shared answers were permanently removed from storage. (Receipts already copied locally by the player are unaffected.)'}
                  </p>
                  <button type="button" className="hb-btn-primary" onClick={() => goStudio('discover')}>
                    Create a new secret link →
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
                      {loadingReport ? 'Checking…' : 'Refresh results'}
                    </motion.button>
                  </div>
                </div>

                {/* Recipient Name Header Banner inside Dossier */}
                <div className="hb-card hb-recipient-banner">
                  {editingSecret === hostSecret ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        saveEditingRecipient(
                          hostSecret,
                          playerUrl.includes('#') ? playerUrl.split('#')[1] : '',
                        );
                      }}
                      style={{ width: '100%' }}
                    >
                      <div className="hb-eyebrow">NAME THIS RECIPIENT (SAVED LOCALLY)</div>
                      <div className="hb-grid-2" style={{ gap: 10 }}>
                        <input
                          type="text"
                          className="hb-input hb-input-sans"
                          placeholder="Recipient's name (e.g. Maya, Alex)"
                          maxLength={60}
                          autoFocus
                          value={editNameDraft}
                          onChange={(e) => setEditNameDraft(e.target.value)}
                        />
                        <input
                          type="text"
                          className="hb-input hb-input-sans"
                          placeholder="Occasion or note (optional)"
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
                          onClick={() => setEditingSecret('')}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div>
                        <span className="hb-eyebrow" style={{ marginBottom: 4 }}>
                          <User size={12} /> GIFT DOSSIER FOR
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                          <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(22px, 3.2vw, 30px)', margin: 0 }}>
                            {activeSavedEntry?.recipientName || activeSavedEntry?.label || 'Unnamed recipient'}
                          </h1>
                          {activeSavedEntry?.occasion && (
                            <span className="hb-pill">{activeSavedEntry.occasion}</span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="hb-btn-secondary"
                        style={{ padding: '8px 14px', fontSize: 13 }}
                        onClick={() =>
                          startEditingRecipient(
                            activeSavedEntry || { hostSecret, recipientName: '', occasion: '' },
                          )
                        }
                      >
                        <Pencil size={13} /> {activeSavedEntry?.recipientName ? 'Edit name' : 'Add recipient name'}
                      </button>
                    </>
                  )}
                </div>

                {/* Two Distinct Link Cards */}
                <div className="hb-grid-2">
                  <div className="hb-card">
                    <span className="hb-eyebrow">1 · SEND THIS DECOY QUIZ LINK</span>
                    <input
                      id="player-link"
                      className="hb-input"
                      type="text"
                      readOnly
                      value={playerUrl}
                      aria-label="Player challenge link"
                      onFocus={(e) => e.target.select()}
                    />
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <motion.button
                        type="button"
                        className="hb-btn-primary"
                        style={{ flex: 1, padding: '11px 16px', fontSize: 14 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={copyPlayer}
                      >
                        {copiedPlayer ? <Check size={16} /> : <Copy size={16} />}
                        {copiedPlayer ? 'Player link copied' : 'Copy player link'}
                      </motion.button>
                      <a
                        href={playerUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="hb-btn-secondary"
                        style={{ padding: '11px 12px' }}
                        title="Preview decoy quiz in new tab"
                      >
                        <ExternalLink size={15} />
                      </a>
                    </div>
                    <CopyFallbackBox text={playerFallback} />
                    <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--hb-muted)' }}>
                      Opens on <strong>QuizPop!</strong> (a bright BuzzFeed-style quiz with zero mention of Hintboxd or gifts). Suggested message: “yo, lemme know what you get in this 😂”
                    </p>
                  </div>

                  <div className="hb-card amber">
                    <span className="hb-eyebrow">
                      <KeyRound size={12} /> 2 · KEEP THIS PRIVATE GIFT DOSSIER LINK
                    </span>
                    <p style={{ margin: '8px 0 12px', fontSize: 13, color: 'var(--hb-muted)' }}>
                      Bookmark this private URL. Anyone with this link can view or delete the unwrapped gift clues — losing it means losing access.
                    </p>
                    <motion.button
                      type="button"
                      className="hb-btn-secondary"
                      style={{ width: '100%' }}
                      whileTap={{ scale: 0.97 }}
                      onClick={copyHost}
                    >
                      {copiedHost ? <Check size={16} /> : <Copy size={16} />}
                      {copiedHost ? 'Private host link copied' : 'Copy private host link (keep secret)'}
                    </motion.button>
                    <CopyFallbackBox text={hostFallback} />
                  </div>
                </div>

                {renderReport()}

                <div className="hb-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>Picked the gift?</div>
                    <div style={{ fontSize: 12, color: 'var(--hb-muted)' }}>
                      Permanently erases this invitation and any submitted answers from storage.
                    </div>
                  </div>
                  <motion.button
                    type="button"
                    className="hb-btn-danger"
                    disabled={busy}
                    whileTap={{ scale: 0.96 }}
                    onClick={handleDelete}
                  >
                    <Trash2 size={15} /> {busy ? 'Deleting…' : 'Delete challenge & answers'}
                  </motion.button>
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
            actionLabel={busy ? 'Creating…' : 'Create secret Broke Club link →'}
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
