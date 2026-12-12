import { defaults, type Content } from '../lib/content';
import { deadlineBandText, isDeadlinePassed } from '../lib/deadline';

// Homepage section links. Each carries an aria-hidden bold copy that globals.css shows on hover or keyboard
// focus, so the visible label turns bold without changing the link's width or moving its neighbours.
const sectionLinks = [
  ['#eligibility', 'Eligibility'],
  ['#prepare', 'How to apply'],
  ['#questions', 'Questions'],
] as const;

export default function Scholarship({
  data: d,
  preview = false,
}: {
  data: Content;
  preview?: boolean;
}) {
  const annual = (text: string) => text.replaceAll('{year}', d.year);
  const deadlinePassed = isDeadlinePassed(d.deadlineIso, d.autoCloseAtDeadline);
  const closed = !d.submissionOpen || deadlinePassed;
  const topBanner = closed ? d.closedNotice || d.notice : d.notice;

  // Format Mom's editable mailing address cleanly for the footer so editing Contact & Delivery stays in sync.
  const addressLines = d.address
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const footerAddress =
    addressLines.length > 1
      ? addressLines.slice(1).join(' · ')
      : addressLines[0] || '426 Fox Chapel Road · Pittsburgh, PA 15238';

  const savedMs = d.updatedAt ? Date.parse(d.updatedAt) : NaN;
  const siteMs = defaults.updatedAt ? Date.parse(defaults.updatedAt) : NaN;
  const latestUpdatedMs = Math.max(Number.isFinite(savedMs) ? savedMs : 0, Number.isFinite(siteMs) ? siteMs : 0);
  const effectiveUpdatedAt = latestUpdatedMs > 0 ? new Date(latestUpdatedMs) : null;

  return (
    <div className="site-shell">
      <div className={closed ? 'review-strip review-strip-closed' : 'review-strip'}>{topBanner}</div>
      <header className="site-header">
        <a className="wordmark" href="/">
          <img src="/fcgc-crest.gif" alt="Fox Chapel Golf Club crest" />
          <span className="wordmark-name">
            <span>Fox Chapel Golf Club</span> <span>Scholarship Foundation, Inc.</span>
          </span>
        </a>
        <nav aria-label="Main navigation">
          {sectionLinks.map(([href, label]) => (
            <a key={href} href={href}>
              <span className="nav-text">{label}</span>
              <span className="nav-bold" aria-hidden="true">
                {label}
              </span>
            </a>
          ))}
          <a className="nav-apply" href="#begin">
            Application guide ↗
          </a>
        </nav>
      </header>
      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">THE {d.year} SCHOLARSHIP PROGRAM</p>
            <h1>
              <span>A strong foundation.</span>
              <span>A brighter next chapter.</span>
            </h1>
            <p className="hero-intro">{d.intro}</p>
            <p className="hero-note">A community invested in your future.</p>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="crest-panel">
              <img src="/fcgc-crest.gif" alt="" />
              {/* One name in one typeface, with no rule between its halves, so the Foundation reads as its own
                  organization. globals.css shows it in capitals and keeps each half on one line. */}
              <p className="crest-name">
                <span>Fox Chapel Golf Club</span> <span>Scholarship Foundation</span>
              </p>
            </div>
            <span className="art-caption">ROOTED IN COMMUNITY. LOOKING AHEAD.</span>
          </div>
        </section>
        <section className="deadline-bar" aria-label="Application deadline">
          <div>
            <span className="eyebrow">
              {/* The dot stays with the first half, so a label that wraps never starts its second line with the dot. */}
              {closed ? 'SUBMISSION STATUS · CLOSED' : 'MARK YOUR CALENDAR · SUBMISSION DEADLINE'}
            </span>
            <h2>{deadlineBandText(d.deadline)}</h2>
          </div>
          <p>
            {closed
              ? d.closedNotice || 'Online applications are currently closed.'
              : 'Complete application and required materials must arrive by the deadline.'}
          </p>
        </section>
        <section id="eligibility" className="section eligibility">
          <div>
            <p className="eyebrow">AN OPPORTUNITY TO GROW</p>
            <h2>
              For the people who
              <br />
              make our Club community.
            </h2>
            <p className="foundation-mission">{d.headline.replace(/\s*\n\s*/g, ' ')}</p>
            <p>{d.welcome}</p>
            <p className="fine">
              This is a scholarship, not an employee bonus. Applying does not guarantee an interview or an award.
            </p>
          </div>
          <div className="eligibility-list">
            <h3 className="eligibility-label">Eligibility requirements</h3>
            <ol>
              {d.eligibility.map((item, i) => (
                <li key={i}>
                  <span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                  <p>{annual(item)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
        <section id="begin" className="application-band">
          <div>
            <p className="eyebrow">ONE CLEAR PLACE TO BEGIN</p>
            <h2>
              Your application,
              <br />
              at your own pace.
            </h2>
            <p>
              Read the cover letter and eligibility requirements, gather your materials, and complete the current application. Keep a copy for your records.
            </p>
          </div>
          <div className="application-options">
            <a className="button light application-primary" href="/apply/">
              <span>
                {closed ? `View the ${d.year} application (closed)` : `Complete the ${d.year} application`}
              </span>
              <span aria-hidden="true">↗</span>
            </a>
            <p className="application-support">
              Starts with the cover letter and acknowledgments. Save progress, calculate totals, upload your photo and documents, sign, and download your PDF.
            </p>
            <p className="privacy-note">
              Save progress on your own device. Submit sends the completed PDF and selected documents to the recipients
              shown on the form; downloading alone does not submit it.
            </p>
          </div>
        </section>
        <section id="prepare" className="section prepare">
          <div className="section-heading">
            <div>
              <p className="eyebrow">A LITTLE PREPARATION GOES A LONG WAY</p>
              <h2>
                From first step
                <br />
                to finished packet.
              </h2>
            </div>
            <p>
              Give yourself time to gather documents and request a recommendation. Use this checklist before you submit.
            </p>
          </div>
          <div className="process-grid">
            <article className="process-intro">
              <span className="step-label">01 / GATHER</span>
              <h3>Bring the pieces together.</h3>
              <p>
                Complete the six sections and include the required documents. Explain pending aid or missing documents
                in the application.
              </p>
              <p>
                Upload a digital photo of the applicant directly inside the online application so everything is delivered
                together in one organized submission.
              </p>
            </article>
            <ul className="requirements">
              {d.requirements.map((item, i) => (
                <li key={i}>
                  <span aria-hidden="true">✓</span>
                  {annual(item)}
                </li>
              ))}
            </ul>
          </div>
          <div className="finish-grid">
            <article>
              <span className="step-label">02 / REVIEW</span>
              <h3>Check the details.</h3>
              <p>
                Use one full academic year and the same school for all costs and aid. Review the totals, signatures, and
                attachments. Keep original digitally signed documents separate.
              </p>
            </article>
            <article>
              <span className="step-label">03 / DELIVER</span>
              <h3>Make it official.</h3>
              <p>
                Complete and sign the application on this website, review your packet and choose Submit. Keep a PDF copy
                for your records.
              </p>
              <a href={'mailto:' + d.submissionRecipients[0]}>{d.submissionRecipients[0]}</a>
            </article>
          </div>
        </section>
        <section id="questions" className="questions">
          <div>
            <p className="eyebrow">WE’RE HERE TO HELP</p>
            <h2>
              A question before
              <br />
              your next step?
            </h2>
          </div>
          <div className="contact-channels">
            <div className="contact-item">
              <span className="contact-label">Scholarship Foundation (Email)</span>
              <a href={'mailto:' + d.email}>{d.email}</a>
            </div>
            <div className="contact-item">
              <span className="contact-label">Club Front Office (Phone)</span>
              <a href={'tel:' + d.phone.replace(/[^+\d]/g, '')}>{d.phone}</a>
            </div>
            <p className="fine">
              Applications are completed and submitted on this website. Email the Scholarship Foundation or call the Club Front Office if you need help using the form.
            </p>
          </div>
        </section>
      </main>
      <footer className="footer">
        <div>
          <strong>Scholarship Foundation</strong>
          <p>{footerAddress}</p>
        </div>
        <div>
          <small>
            {preview
              ? 'Unsaved preview'
              : effectiveUpdatedAt
                ? 'Page updated ' + effectiveUpdatedAt.toLocaleDateString('en-US', { timeZone: 'America/New_York' })
                : d.year + ' scholarship application'}
          </small>
        </div>
        <p className="registration">
          Official registration and financial information may be obtained from the Pennsylvania Department of State at
          1-800-732-0999 (within PA). Registration does not imply endorsement.
        </p>
      </footer>
    </div>
  );
}
