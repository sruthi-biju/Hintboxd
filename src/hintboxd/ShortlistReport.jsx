import React, { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronDown, RotateCcw } from 'lucide-react';
import { BUDGET_OPTIONS, REPLACEMENT_REASONS, recommendGifts, replaceGiftSlot } from '../lib/gift-engine.js';
import { rupeesToPaise } from '../lib/gift-catalogue.js';
import { getReportVerdicts, getVerdictIdeas } from '../lib/verdict-ideas.js';
import { QUIZ_ART_MANIFEST } from '../lib/quiz-art-manifest.js';
import { ResponsiveImage } from '../components/ResponsiveImage.jsx';
import './report.css';

const CATEGORY_ART = {
  photography: 'scrapbook-memories',
  music: 'music-headphones',
  creative: 'journal-pens',
  cosy: 'cosy-bedroom',
  gaming: 'gaming-neon',
  style: 'jewellery-style',
  food: 'snack-coffee',
  experiences: 'pottery-workshop',
  tech: 'desk-setup',
};

const ITEM_ART = {
  'photo-film-and-strap': 'instant-camera',
  'music-playlist-print-diy': 'vinyl-lounge',
  'creative-pottery-workshop': 'pottery-workshop',
  'cosy-bookmark-cocoa-diy': 'stationery-books',
  'cosy-book-plus-voucher': 'indie-bookshop',
  'gaming-arcade-controller': 'tokyo-arcades',
  'style-hair-lip-kit': 'hair-care',
  'style-crossbody-bag': 'designer-bag',
  'style-fragrance-discovery': 'skincare-beauty',
  'food-iced-coffee-baking': 'baking-lab',
  'food-dessert-trail': 'seoul-market',
  'exp-surprise-day-diy': 'picnic-photos',
  'exp-travel-organiser': 'beach-villa',
  'exp-activity-tickets': 'gokart-race',
  'tech-powerbank-pouch': 'smartwatch-tech',
};

const CLUE_STRENGTH = ['No clear clue', 'Light hint', 'Preference clue', 'Direct choice'];
const CLUE_EXPLANATION = [
  'This choice gives little evidence about what they would enjoy receiving.',
  'A fictional splurge or playful choice can suggest curiosity. Look for another answer that points the same way.',
  'A choice about their routine, style, or ideal setting gives you something concrete to explore.',
  'This answer directly points to an activity, item, or style they chose in the game.',
];

function GiftImage({ pick, featured = false }) {
  const src = `/quiz-art/${ITEM_ART[pick.id] || CATEGORY_ART[pick.category]}.jpg`;
  return (
    <div className="hb-report-gift-image">
      <ResponsiveImage
        src={src}
        entry={QUIZ_ART_MANIFEST[src]}
        sizes={featured ? '(max-width: 740px) 92vw, 530px' : '(max-width: 480px) 46vw, 300px'}
        loading={featured ? 'eager' : 'lazy'}
      />
    </div>
  );
}

const TRACKER_STEPS = ['Link created', 'Choices shared', 'Insights ready'];

export function ReportProgress({ hasSharedChoices }) {
  return (
    <section className="hb-card hb-tracker-card" aria-label="Report progress">
      <div className="hb-tracker-top">
        <h2>Report progress</h2>
        <span className="hb-pill" role="status">
          {hasSharedChoices ? 'Insights ready' : 'Waiting for shared choices'}
        </span>
      </div>
      <div className="hb-tracker-bar-wrap">
        <div className="hb-tracker-line" aria-hidden="true">
          <div className="hb-tracker-line-fill" style={{ width: hasSharedChoices ? '100%' : '0%' }} />
        </div>
        <ol className="hb-tracker-steps">
          {TRACKER_STEPS.map((label, index) => {
            const complete = index === 0 || hasSharedChoices;
            const current = index === (hasSharedChoices ? 2 : 1);
            const state = current ? (complete ? 'is-ready' : 'is-active') : complete ? 'is-done' : '';
            return (
              <li key={label} className={`hb-tracker-step ${state}`} aria-current={current ? 'step' : undefined}>
                <span className="hb-tracker-dot" aria-hidden="true">{complete ? <Check size={16} /> : index + 1}</span>
                <span className="hb-tracker-label">{label}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

export function VerdictOnlyIdeas({ quizId, quizVersion, budgetMaxInr }) {
  const [selected, setSelected] = useState('');
  const verdicts = getReportVerdicts(quizId, quizVersion);
  if (verdicts.length === 0) return null;
  const ideas = getVerdictIdeas(selected, budgetMaxInr);

  return (
    <section className="hb-card hb-verdict-ideas" aria-labelledby="hb-verdict-ideas-title">
      <div className="hb-report-section-heading">
        <div>
          <h2 id="hb-verdict-ideas-title">Have their result title?</h2>
          <p>If they’re happy to tell you what result they got, select it for three broad gift ideas.</p>
        </div>
        <label className="hb-report-filter">
          <span>Result title they told you</span>
          <select value={selected} onChange={(event) => setSelected(event.target.value)}>
            <option value="">Choose a result</option>
            {verdicts.map((result) => <option key={result.id} value={result.id}>{result.verdict}</option>)}
          </select>
        </label>
      </div>
      {selected && (
        <div aria-live="polite">
          <p className="hb-verdict-note">These starting points use the result title alone. Your selection stays in this view.</p>
          {ideas.length > 0 ? (
            <div className="hb-verdict-grid">
              {ideas.map((idea) => (
                <article key={idea.id} className="hb-report-gift">
                  <GiftImage pick={idea} />
                  <div className="hb-report-gift-copy">
                    <div className="hb-report-gift-label">
                      <span>{idea.categoryName}</span>
                      <span>{idea.estimateDisplay}</span>
                    </div>
                    <h3>{idea.title}</h3>
                    <p>{idea.shortAction}</p>
                  </div>
                </article>
              ))}
            </div>
          ) : <p className="hb-report-empty">These ideas are above the link’s budget.</p>}
        </div>
      )}
    </section>
  );
}

function BudgetSelect({ label, value, onChange }) {
  return (
    <label className="hb-report-filter">
      <span>{label}</span>
      <select value={value ?? ''} onChange={(event) => onChange(Number(event.target.value) || null)}>
        {value !== null && !BUDGET_OPTIONS.some((option) => option.maxInr === value) && (
          <option value={value}>Up to ₹{value.toLocaleString('en-IN')}</option>
        )}
        {BUDGET_OPTIONS.map((option) => (
          <option key={option.id} value={option.maxInr ?? ''}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

function PersonalityPanel({ outcome, analysis }) {
  const { profile, strongClues, isolatedHints } = analysis;
  const tastes = [...strongClues, ...isolatedHints].slice(0, 3);
  return (
    <section className="hb-report-section" aria-labelledby="hb-personality-title">
      <h2 id="hb-personality-title">Personality &amp; taste</h2>
      <div className="hb-personality-grid">
        <div className="hb-personality-main">
          <span className="hb-report-verdict">{outcome.verdict}</span>
          <h3>{tastes.length > 0 ? profile.archetype : 'A playful run with few clear preferences'}</h3>
          {tastes.length > 0 && <p>{profile.summary}</p>}
          <p>{profile.strategyRead}</p>
          <div className="hb-personality-score">
            <span>{outcome.cashFormatted} left</span>
            <span>{outcome.aura} aura</span>
          </div>
        </div>
        <div className="hb-personality-details">
          <h3>What they might enjoy</h3>
          {tastes.length > 0 ? (
            <ul>
              {tastes.map((clue) => (
                <li key={clue.id}><strong>{clue.name}</strong><span>{clue.whyItFits}</span></li>
              ))}
            </ul>
          ) : <p>Use the exact choices below to see what caught their attention.</p>}
          {analysis.vibeNotes.map((note) => (
            <p key={note.topic}><strong>{note.topic}</strong> {note.detail}</p>
          ))}
        </div>
      </div>
    </section>
  );
}

function QuestionClues({ outcome, analysis, fmtStepCash }) {
  return (
    <section className="hb-report-section" aria-labelledby="hb-questions-title">
      <div className="hb-report-section-heading">
        <div>
          <h2 id="hb-questions-title">Interests by question</h2>
          <p>Expand a question to see their exact choice and what it suggests.</p>
        </div>
        <span className="hb-report-count">{outcome.steps.length} answered</span>
      </div>
      <div className="hb-question-clues">
        {outcome.steps.map((step) => {
          const signals = analysis.evidence.signals.filter((signal) => signal.round === step.round);
          const note = analysis.vibeNotes.find((entry) => entry.round === step.round);
          const practical = analysis.practicalNotes.find((entry) => entry.round === step.round);
          const strength = Math.max(0, ...signals.map((signal) => signal.weight), note || practical ? 2 : 0);
          const interests = [...new Set(signals.map((signal) => signal.tag.replaceAll('-', ' ')))];
          const headline = note?.topic || (practical && 'Everyday convenience') || interests.slice(0, 2).join(' · ') || 'Open to interpretation';
          const interpretation = note?.detail || practical?.suggestion || CLUE_EXPLANATION[strength];
          return (
            <details key={step.round} className="hb-question-clue">
              <summary>
                <span className="hb-question-number">Q{step.round}</span>
                <span className="hb-question-clue-text">
                  <strong>{headline}</strong>
                  <span>{step.prompt}</span>
                </span>
                <span className="hb-question-strength">
                  <span>{CLUE_STRENGTH[strength]}</span>
                  <meter min="0" max="3" value={strength} aria-label="Preference clue strength" />
                </span>
                <ChevronDown size={17} aria-hidden="true" />
              </summary>
              <div className="hb-question-details">
                <p><strong>They picked</strong> {step.label}</p>
                <p>{interpretation}</p>
                {interests.length > 0 && <p className="hb-question-tags">{interests.join(' · ')}</p>}
                <p className="hb-question-ledger">{step.costFormatted} in-game · {fmtStepCash(step.cashAfter)} left</p>
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}

function GiftCarousel({ picks }) {
  const track = useRef(null);
  const [index, setIndex] = useState(0);

  const updatePosition = () => {
    const rail = track.current;
    const center = rail.scrollLeft + rail.clientWidth / 2;
    const nearest = Array.from(rail.children).reduce((best, card, cardIndex) => {
      const distance = Math.abs(card.offsetLeft + card.offsetWidth / 2 - center);
      return distance < best.distance ? { index: cardIndex, distance } : best;
    }, { index: 0, distance: Infinity });
    setIndex(nearest.index);
  };

  const move = (next) => {
    const rail = track.current;
    const card = rail.children[next];
    if (card) rail.scrollLeft = card.offsetLeft + (card.offsetWidth - rail.clientWidth) / 2;
  };

  return (
    <div className="hb-report-carousel">
      <div className="hb-report-track" ref={track} onScroll={updatePosition} tabIndex={0} aria-label="More matching ideas">
        {picks.map((pick, cardIndex) => (
          <article key={pick.id} className={`hb-report-slide${index === cardIndex ? ' active' : ''}`}>
            <GiftImage pick={pick} />
            <div className="hb-report-slide-copy">
              <span>{pick.categoryName} · {pick.estimateDisplay}</span>
              <h3>{pick.title}</h3>
              <p>{pick.shortAction}</p>
            </div>
          </article>
        ))}
      </div>
      {picks.length > 1 && (
        <div className="hb-carousel-controls">
          <button type="button" className="hb-btn-secondary" aria-label="Previous gift" disabled={index === 0} onClick={() => move(index - 1)}>
            <ArrowLeft size={18} />
          </button>
          <span aria-live="polite">{index + 1} of {picks.length}</span>
          <button type="button" className="hb-btn-secondary" aria-label="Next gift" disabled={index === picks.length - 1} onClick={() => move(index + 1)}>
            <ArrowRight size={18} />
          </button>
        </div>
      )}
    </div>
  );
}

function MoreIdeas({ picks, reportBudget }) {
  const [budget, setBudget] = useState(null);
  const [category, setCategory] = useState('');
  const categories = [...new Map(picks.map((pick) => [pick.category, pick.categoryName]))];
  const selectedCategory = categories.some(([id]) => id === category) ? category : '';
  const filtered = picks.filter((pick) =>
    (!selectedCategory || pick.category === selectedCategory) &&
    (budget === null || pick.priceRangePaise[1] + pick.mandatoryExtrasPaise <= rupeesToPaise(budget)),
  );
  return (
    <section className="hb-report-section" aria-labelledby="hb-more-title">
      <div className="hb-report-section-heading">
        <div>
          <h2 id="hb-more-title">More ideas to explore</h2>
          <p>Other matches for their choices{reportBudget !== null ? `, within your ₹${reportBudget.toLocaleString('en-IN')} report budget` : ''}.</p>
        </div>
        <div className="hb-report-filters">
          <BudgetSelect label="Budget filter" value={budget} onChange={setBudget} />
          <label className="hb-report-filter">
            <span>Gift type</span>
            <select value={selectedCategory} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All gift types</option>
              {categories.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
        </div>
      </div>
      {filtered.length ? <GiftCarousel key={filtered.map((pick) => pick.id).join(',')} picks={filtered} /> : (
        <p className="hb-report-empty" role="status">{picks.length ? 'No additional ideas match these filters.' : 'All supported matches are already in the shortlist.'}</p>
      )}
    </section>
  );
}

export function ShortlistReport({
  outcome,
  analysis,
  budgetMaxInr,
  chosenGiftId,
  excludedIds,
  shortlistIds,
  onChangeBudget,
  onPickGift,
  onClearPick,
  onReplaceGift,
  onUndoExclusions,
  fmtStepCash,
}) {
  const [replacingId, setReplacingId] = useState(null);
  const constraints = { maxPaise: budgetMaxInr === null ? null : rupeesToPaise(budgetMaxInr), excludedIds };
  const shortlist = recommendGifts(analysis.evidence, { ...constraints, shortlistIds });

  const replace = (slotIndex, reasonId) => {
    const next = replaceGiftSlot(analysis.evidence, shortlist.picks, slotIndex, constraints);
    setReplacingId(null);
    onReplaceGift(next.replacedId, reasonId, next.picks.map((pick) => pick.id));
  };

  return (
    <div id="gift-recommendations" className="hb-report">
      <section className="hb-report-section" aria-labelledby="hb-gift-picks-title">
        <div className="hb-report-section-heading">
          <div>
            <h2 id="hb-gift-picks-title">Top gift picks</h2>
            <p>Ranked by their quiz choices and your budget.</p>
          </div>
          <BudgetSelect label="Report budget" value={budgetMaxInr} onChange={onChangeBudget} />
        </div>
        {shortlist.primary ? (
          <div className="hb-featured-gifts">
            {shortlist.picks.map((pick, index) => (
              <article key={pick.id} className={`hb-report-gift${index === 0 ? ' featured' : ''}`}>
                <GiftImage pick={pick} featured={index === 0} />
                <div className="hb-report-gift-copy">
                  <div className="hb-report-gift-label">
                    <span>{index === 0 ? 'Best match' : pick.categoryName}</span>
                    <span>{pick.estimateDisplay}</span>
                  </div>
                  <h3>{pick.title}</h3>
                  <p>{pick.shortAction}</p>
                  <details className="hb-report-gift-details" open={index === 0 ? true : undefined}>
                    <summary>Why it fits &amp; buying tips <ChevronDown size={15} aria-hidden="true" /></summary>
                    <p>{pick.reason}</p>
                    <p><strong>Before buying</strong> {pick.checkBeforeBuying}</p>
                    <p><strong>Personal touch</strong> {pick.personalTouch}</p>
                  </details>
                  <div className="hb-report-gift-actions">
                    {chosenGiftId === pick.id ? (
                      <button type="button" className="hb-btn-secondary" onClick={onClearPick}><Check size={14} /> Picked · Undo</button>
                    ) : (
                      <button type="button" className="hb-btn-primary" onClick={() => onPickGift(pick)}>I’ll pick this</button>
                    )}
                    <button type="button" className="hb-btn-secondary" aria-expanded={replacingId === pick.id} onClick={() => setReplacingId(replacingId === pick.id ? null : pick.id)}>
                      Replace
                    </button>
                  </div>
                  {replacingId === pick.id && (
                    <div className="hb-replace-menu" role="group" aria-label={`Replace ${pick.title}`}>
                      <span className="hb-replace-title">Why replace it?</span>
                      <div className="hb-replace-btns">
                        {REPLACEMENT_REASONS.map((reason) => (
                          <button key={reason.id} type="button" className="hb-btn-secondary" onClick={() => replace(index, reason.id)}>{reason.label}</button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="hb-report-empty" role="status">
            {shortlist.status === 'budget_filtered'
              ? 'No supported matches fit this budget.'
              : shortlist.status === 'all_excluded'
                ? 'All matching ideas have been replaced.'
                : 'This run offered too few clear clues for a confident match.'}
          </p>
        )}
        {excludedIds.length > 0 && (
          <button type="button" className="hb-btn-secondary hb-report-reset" onClick={onUndoExclusions}>
            <RotateCcw size={14} /> Undo replacements
          </button>
        )}
        {shortlist.conflicts.length > 0 && <p className="hb-report-note">{shortlist.conflicts.join(' ')}</p>}
      </section>
      <PersonalityPanel outcome={outcome} analysis={analysis} />
      <QuestionClues outcome={outcome} analysis={analysis} fmtStepCash={fmtStepCash} />
      <MoreIdeas picks={shortlist.morePicks} reportBudget={budgetMaxInr} />
    </div>
  );
}
