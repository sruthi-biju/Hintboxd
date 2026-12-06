import React from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Cookie, FileText, Lock, ShieldCheck } from 'lucide-react';
import { POLICY_VERSION } from '../lib/record-codec.js';

const TABS = [
  { id: 'privacy', label: 'Privacy Policy', icon: ShieldCheck },
  { id: 'terms', label: 'Terms of Service', icon: FileText },
  { id: 'security', label: 'Security Practices', icon: Lock },
  { id: 'cookies', label: 'Cookie Notice', icon: Cookie },
];

export function PoliciesView({ activePolicy = 'privacy', onSelectPolicy, onBack }) {
  return (
    <motion.main
      key="host-policies"
      className="hb-policies-wrap"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.25 }}
    >
      <div className="hb-policies-top">
        <button type="button" className="hb-btn-ghost" onClick={onBack}>
          <ArrowLeft size={15} /> Back to Hintboxd
        </button>
        <span className="hb-eyebrow" style={{ marginBottom: 0 }}>
          TRUST & LEGAL CENTER · EFFECTIVE {POLICY_VERSION}
        </span>
      </div>

      <h1 className="hb-title" style={{ textAlign: 'left', margin: '10px 0 8px' }}>
        Privacy, Terms & Security
      </h1>
      <p style={{ color: 'var(--hb-muted)', margin: '0 0 20px', fontSize: 15, lineHeight: 1.6 }}>
        Plain-language policies explaining what Hintboxd collects when you sign in with email, how recipients stay in control on QuizPop!, and how you can delete your data at any time.
      </p>

      <div className="hb-policy-tabs" role="tablist" aria-label="Legal and security policies">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activePolicy === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`hb-policy-tab ${active ? 'active' : ''}`}
              onClick={() => onSelectPolicy(t.id)}
            >
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      <article className="hb-panel hb-policy-article">
        {activePolicy === 'privacy' && (
          <>
            <h2>Privacy Policy</h2>
            <p className="hb-policy-meta">Version {POLICY_VERSION} · Applies to Hintboxd &amp; QuizPop! quiz links</p>

            <h3>1. Who we are</h3>
            <p>
              Hintboxd is a personal gift-discovery platform operated by the Hintboxd team. For privacy questions, support, or data requests, contact{' '}
              <a href="mailto:sruthi.biju@gmail.com" className="hb-inline-policy-link">
                sruthi.biju@gmail.com
              </a>
              .
            </p>

            <h3>2. What personal data we collect</h3>
            <ul>
              <li>
                <strong>Givers (signed-in account holders):</strong> Your email address, a salted cryptographic hash of your password (never stored in plaintext), account creation and last-login timestamps, policy acceptance timestamp, and the link details you save (optional recipient nickname, occasion, INR budget preference, chosen gift, and replaced/excluded gift IDs). <strong>Do not enter your recipient’s email, phone number, address, or sensitive personal information</strong> into the nickname or occasion fields.
              </li>
              <li>
                <strong>Quiz players on QuizPop!:</strong> Players do not need an account or email address. Players who select <strong>I’m 18+ · Accept challenge &amp; play</strong> agree to share their quiz choices and calculated score automatically with their challenger when they finish. The challenger can compare scores and see recommendations based on the choices. Players under 18 or who prefer private play can select <strong>Play offline</strong> to keep their choices and score on their device. QuizPop! can still fetch the public challenge preview and quiz images. Players can select <strong>Remove my answers</strong> after finishing or after reloading the same tab.
              </li>
              <li>
                <strong>Technical &amp; abuse-prevention data:</strong> Short-lived hashed IP rate-limit counters and temporary failed-login lockout timestamps used solely to block automated spam and brute-force attacks. We do not log passwords, session tokens, quiz answers, or withdrawal secrets.
              </li>
            </ul>

            <h3>3. How we use your data (and what we never do)</h3>
            <p>
              We use your data exclusively to authenticate your account, enforce the 3-active-link limit, sync your links and gift shortlists across your devices, deliver shared quiz results to you, and protect the service from abuse.
            </p>
            <p>
              <strong>We never sell your data, run third-party advertising trackers, build cross-site behavioural profiles, or send marketing emails to recipients.</strong>
            </p>

            <h3>4. Data retention &amp; automatic expiry</h3>
            <ul>
              <li><strong>Quiz links &amp; shared answers:</strong> Expire automatically 30 days after creation. Revoked links and player-withdrawn answers are stripped of quiz choices immediately.</li>
              <li><strong>Optional quiz feedback:</strong> If you send a star rating or comment, we store it separately to improve QuizPop!. The feedback does not include your quiz choices, score, or invitation. Please leave out names and contact details.</li>
              <li><strong>Sign-in sessions:</strong> Valid for up to 30 days unless you sign out earlier or change your password.</li>
              <li><strong>Account records:</strong> Retained while your account is active and erased immediately when you use <strong>Delete my account &amp; all links</strong>.</li>
            </ul>

            <h3>5. Service providers (sub-processors)</h3>
            <ul>
              <li><strong>Netlify:</strong> Hosts our web application, serverless API functions, and encrypted-at-rest Blobs storage. No third-party email marketing or ad-tech sub-processors receive your data.</li>
              <li><strong>Cloudflare Web Analytics:</strong> Measures visits and page performance on the public homepage and standalone quiz. Private reports and quiz invitations are excluded.</li>
            </ul>

            <h3>6. Your rights (India DPDP Act 2023 &amp; GDPR-aligned)</h3>
            <ul>
              <li><strong>Access &amp; portability:</strong> Sign in on any device to view all of your active links, labels, and saved gift shortlists.</li>
              <li><strong>Correction:</strong> Edit recipient nicknames, occasions, and budgets directly in <strong>My links</strong>.</li>
              <li><strong>Player withdrawal:</strong> Recipients whose choices were shared in challenge mode can remove them immediately from QuizPop! using <strong>Remove my answers</strong>.</li>
              <li><strong>Erasure:</strong> Delete individual links in <strong>My links</strong>, or permanently erase your entire account and all links at once from <strong>Account → Delete my account &amp; all links</strong>.</li>
            </ul>

            <h3>7. Children’s privacy</h3>
            <p>
              Hintboxd accounts and shared quiz transfers are intended for users aged 18 and older. On QuizPop!, anyone under 18 (or anyone preferring private play) can choose <strong>Play offline</strong> before starting, which blocks any server transfer of answers.
            </p>
          </>
        )}

        {activePolicy === 'terms' && (
          <>
            <h2>Terms of Service</h2>
            <p className="hb-policy-meta">Version {POLICY_VERSION}</p>

            <h3>1. Eligibility &amp; account responsibility</h3>
            <p>
              You must be at least 18 years old to create a Hintboxd account and generate quiz links. You are responsible for keeping your password secure and for signing out on shared devices.
            </p>

            <h3>2. Active link limit (maximum 3 links)</h3>
            <p>
              Each email account may hold up to <strong>3 active quiz links</strong> at any given time (links that are waiting for a response or have received a submitted response and have not expired). Revoking or deleting an active link immediately frees up a slot to create a new link.
            </p>

            <h3>3. Acceptable use &amp; honest gifting</h3>
            <ul>
              <li>Use Hintboxd strictly for lawful, personal gift discovery with people you know.</li>
              <li>Do not harass recipients, spam links, bypass rate limits, scrape the service, or submit someone else’s contact details or sensitive personal data into link labels.</li>
              <li>Players aged 18 or older can accept a challenge up front and share their choices and score automatically on completion. Players can choose private play, and players under 18 must use that option. Players who shared can select <strong>Remove my answers</strong> in the same tab.</li>
            </ul>

            <h3>4. Gift recommendations disclaimer</h3>
            <p>
              Hintboxd generates indicative gift ideas and estimated INR price bands from quiz preferences. Hintboxd does not sell physical products, does not guarantee merchant pricing or stock availability, and is not responsible for purchases made on third-party stores.
            </p>

            <h3>5. Availability, changes &amp; termination</h3>
            <p>
              We may enforce rate limits, update quiz editions, or suspend accounts engaged in abuse or automated attacks. You may stop using Hintboxd and delete your account at any time. To the fullest extent permitted by law, the service is provided “as is” without warranties of uninterrupted availability.
            </p>
          </>
        )}

        {activePolicy === 'security' && (
          <>
            <h2>Security Practices</h2>
            <p className="hb-policy-meta">Version {POLICY_VERSION}</p>

            <h3>1. Password storage &amp; brute-force protection</h3>
            <p>
              Hintboxd never stores plaintext passwords. Every password is hashed server-side using memory-hard <code>scrypt</code> with a unique per-user cryptographic salt and verified using constant-time comparison to prevent timing leaks. Five consecutive failed login attempts trigger an automatic 15-minute lockout alongside per-IP and per-account rate limiting.
            </p>

            <h3>2. Session &amp; cross-device protection</h3>
            <ul>
              <li>Sessions are stored in <code>HttpOnly</code>, <code>Secure</code>, <code>SameSite=Lax</code> cookies that cannot be read by client-side JavaScript.</li>
              <li>All state-changing account requests require a matching anti-CSRF token (<code>X-CSRF-Token</code>) and an allowlisted same-origin header.</li>
              <li>Use <strong>Account → Sign out all devices</strong> to immediately invalidate every active session across all phones and browsers.</li>
            </ul>

            <h3>3. Tenant isolation &amp; API hardening</h3>
            <ul>
              <li>Every read, metadata update, revoke, and delete checks strict server-side ownership against your authenticated account ID; unauthorized requests receive a uniform 404.</li>
              <li>API payloads are capped at 16 KiB on the live byte stream, rate-limited per IP and per account/token, and written with optimistic concurrency checks (<code>onlyIfNew</code> / <code>onlyIfMatch</code>) to prevent race conditions and duplicate submissions.</li>
              <li>Strict browser headers are enforced: <code>Referrer-Policy: no-referrer</code>, <code>X-Frame-Options: DENY</code>, <code>X-Content-Type-Options: nosniff</code>, and <code>Cache-Control: private, no-store</code> on all API and host routes.</li>
            </ul>

            <h3>4. Reporting a security issue</h3>
            <p>
              If you believe you have discovered a vulnerability, please avoid testing against other users’ accounts or real invitation tokens and report the issue privately to{' '}
              <a href="mailto:sruthi.biju@gmail.com" className="hb-inline-policy-link">
                sruthi.biju@gmail.com
              </a>{' '}
              with steps to reproduce.
            </p>
          </>
        )}

        {activePolicy === 'cookies' && (
          <>
            <h2>Cookie &amp; Browser Storage Notice</h2>
            <p className="hb-policy-meta">Version {POLICY_VERSION}</p>

            <h3>1. Strictly necessary cookies</h3>
            <p>
              Hintboxd sets <strong>one strictly necessary cookie</strong> when you sign in:
            </p>
            <ul>
              <li>
                <code>hb_host_session</code> — <code>HttpOnly; Secure; SameSite=Lax</code>, expires after 30 days (or immediately on sign-out). Keeps your signed-in session authenticated so you can access your links and shortlists securely.
              </li>
            </ul>

            <h3>2. Local &amp; session browser storage</h3>
            <ul>
              <li><strong>Hintboxd (<code>localStorage</code>):</strong> Stores minor UI dismissal preferences (such as dismissed notification banners) and preserves legacy pre-login host bookmarks if present. Your account links and gift shortlist details are synced securely on our server so they work across devices.</li>
              <li><strong>QuizPop! (<code>sessionStorage</code>):</strong> Keeps the active invitation token out of the address bar and holds the withdrawal receipt so you can remove shared answers after reloading the same tab.</li>
            </ul>

            <h3>3. No advertising or tracking cookies</h3>
            <p>
              We do not set advertising, retargeting, social pixel, or cross-site analytics cookies on Hintboxd or QuizPop!.
            </p>
          </>
        )}
      </article>
    </motion.main>
  );
}
