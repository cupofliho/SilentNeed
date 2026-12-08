type Props = {
  onJourney: () => void;
  onAction: () => void;
  issueCount: number;
};

export function HomeView({ onJourney, onAction, issueCount }: Props) {
  return (
    <div className="home">
      <section className="hero">
        <p className="kicker">Independent living &amp; accessibility action</p>
        <h1>Understand the journey. Fix the barriers.</h1>
        <p className="lede">
          SilentJourney assesses how everyday activities go for older adults and people with
          disabilities. SilentAction turns what it finds into prioritized action plans, guideline
          matches, and verified before-and-after improvements.
        </p>
        <div className="hero-actions">
          <button type="button" className="button" onClick={onJourney}>
            Start a journey assessment
          </button>
          <button type="button" className="button button-ghost" onClick={onAction}>
            Open the action desk
          </button>
        </div>
        <p className="privacy-note">
          Prototype: assessments are simulated locally. Action items are stored in this browser.
          Human verification is required before relying on any accessibility decision.
        </p>
      </section>

      <div className="home-grid">
        <article className="feature-card">
          <div className="feature-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="6" cy="19" r="2" />
              <circle cx="18" cy="5" r="2" />
              <path d="M8 19h6a4 4 0 0 0 0-8H10a4 4 0 0 1 0-8h6" />
            </svg>
          </div>
          <p className="eyebrow">SilentJourney</p>
          <h2>Independent Living Assessment</h2>
          <p>
            Assess physical, sensory, digital, and journey barriers across a person&apos;s daily
            activities, then get an independence score and practical next steps.
          </p>
          <p className="feature-meta">
            Profile · journey stages · barrier detail · recommendations
          </p>
          <button type="button" className="button" onClick={onJourney}>
            Start an assessment
          </button>
        </article>

        <article className="feature-card featured">
          <div className="feature-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M4 7h16M4 12h10M4 17h13" />
              <path d="m17 16 2 2 4-4" />
            </svg>
          </div>
          <p className="eyebrow">SilentAction</p>
          <h2>Accessibility Debt Management</h2>
          <p>
            Turn identified barriers into prioritized action plans, connect relevant guidelines and
            funding, and track verified before-and-after improvements.
          </p>
          <p className="feature-meta">
            {issueCount > 0
              ? `${issueCount} issue${issueCount === 1 ? "" : "s"} in this browser`
              : "Open issues · action plans · verification"}
          </p>
          <button type="button" className="button button-ghost" onClick={onAction}>
            Open the action desk
          </button>
        </article>
      </div>

      <section className="loop-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">The loop</p>
            <h2 className="section-title">Assess. Prioritize. Act. Verify.</h2>
          </div>
        </div>
        <div className="loop-grid">
          <article className="step-card">
            <span className="step-num">1</span>
            <h3>Assess</h3>
            <p>
              Use SilentJourney to map the person, the journey stages, and the barriers that could
              affect independence.
            </p>
          </article>
          <article className="step-card">
            <span className="step-num">2</span>
            <h3>Prioritize</h3>
            <p>
              Send barriers to SilentAction as issues, then order them by impact, feasibility, and
              the person&apos;s priorities.
            </p>
          </article>
          <article className="step-card">
            <span className="step-num">3</span>
            <h3>Act</h3>
            <p>
              Use the action plan to coordinate work, connect to guidelines and funding, and keep
              owners and locations visible.
            </p>
          </article>
          <article className="step-card">
            <span className="step-num">4</span>
            <h3>Verify</h3>
            <p>
              Record a before-and-after assessment with a named human reviewer so improvement is evidenced,
              not assumed.
            </p>
          </article>
        </div>
      </section>

      <section className="policy-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Policy alignment</p>
            <h2 className="section-title">Built around Singapore&apos;s accessibility agenda</h2>
          </div>
        </div>
        <div className="policy-grid">
          <div>
            <strong>Age Well SG</strong>
            <p>Independence, age-friendly living, and support for everyday activities.</p>
          </div>
          <div>
            <strong>LTA Friendly Streets</strong>
            <p>Streets, crossings, transport, and public space that are easier to use.</p>
          </div>
          <div>
            <strong>MSF Enabling Masterplan 2030</strong>
            <p>Inclusion, digital access, and support for persons with disabilities.</p>
          </div>
          <div>
            <strong>BCA Universal Design Guide</strong>
            <p>Built environment design, wayfinding, and universal access in practice.</p>
          </div>
        </div>
      </section>
    </div>
  );
}