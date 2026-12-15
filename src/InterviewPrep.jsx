import { useEffect, useMemo, useRef, useState } from "react";
import prepData from "./data/interview-prep.json";
import { relativeDay, todayISO } from "./utils/dates";
import { activeInterviews, buildDeck, detectRoleType } from "./utils/prep";

// All prep content lives in src/data/interview-prep.json so answers can be
// edited without touching component code. `points` are the short version of
// each `answer`, one per `structure` step.
const { profile: PROFILE, keyNumbers: KEY_NUMBERS, coreTips: CORE_TIPS, stagePlaybook: STAGES, questions: QUESTIONS, projects: PROJECTS } = prepData;

const CATEGORIES = [...new Set(QUESTIONS.map((q) => q.category))];
const MODES = [
  { id: "practise", label: "Practise" },
  { id: "answers", label: `All ${QUESTIONS.length} answers` },
  { id: "sheet", label: "Cheat sheet" },
];
const RATINGS_KEY = "adil-job-tracker-prep-ratings";
const RATING_LABEL = { ready: "Ready", weak: "Needs work" };

function loadRatings() {
  try {
    const stored = JSON.parse(localStorage.getItem(RATINGS_KEY));
    return stored && typeof stored === "object" ? stored : {};
  } catch (_) {
    return {};
  }
}

function CopyButton({ text, label }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (_) {
      // Clipboard access can be blocked; the text is still on screen to select.
    }
  };
  return <button type="button" className="soft-button" onClick={copy}>{copied ? "Copied" : label}</button>;
}

/** Speaking points first; the full wording is there when it's needed. */
function Answer({ question }) {
  return (
    <div className="prep-answer">
      <ol className="prep-points">
        {question.structure.map((step, index) => (
          <li key={step}><strong>{step}</strong> {question.points[index]}</li>
        ))}
      </ol>
      <dl className="prep-notes">
        <div data-tone="evidence"><dt>Mention</dt><dd>{question.evidence}</dd></div>
        <div data-tone="watch"><dt>Watch out</dt><dd>{question.watchOut}</dd></div>
      </dl>
      <details className="prep-full">
        <summary>Full answer</summary>
        <p>{question.answer}</p>
        <CopyButton text={`${question.question}\n\n${question.answer}`} label="Copy answer" />
      </details>
    </div>
  );
}

function Practise({ stage, roleType, ratings, onRate }) {
  // The order is fixed when a round starts, so rating a card doesn't reshuffle it.
  const [deck, setDeck] = useState(() => buildDeck(QUESTIONS, { stage, roleType, ratings }));
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const revealRef = useRef(null);
  const advanced = useRef(false);
  const question = deck[index];
  const weak = deck.filter((item) => ratings[item.id] === "weak");

  // Keep keyboard users on the card after the button they pressed goes away.
  useEffect(() => { if (advanced.current) revealRef.current?.focus(); }, [index, deck]);

  const restart = (next) => { advanced.current = true; setDeck(next); setIndex(0); setRevealed(false); };
  const rate = (rating) => {
    advanced.current = true;
    onRate(question.id, rating);
    setRevealed(false);
    setIndex((current) => current + 1);
  };

  if (!question) {
    return (
      <div className="prep-card prep-card--done">
        <h3 className="prep-card__question">{weak.length === 0 ? "You're ready on all of these" : `${deck.length - weak.length} ready, ${weak.length} to work on`}</h3>
        {weak.length > 0 && <ul className="prep-weak">{weak.map((item) => <li key={item.id}>{item.question}</li>)}</ul>}
        <div className="prep-card__actions">
          {weak.length > 0 && <button type="button" className="modal-button modal-button--primary" ref={revealRef} onClick={() => restart(weak)}>Practise those again</button>}
          <button type="button" className="modal-button modal-button--secondary" ref={weak.length === 0 ? revealRef : undefined} onClick={() => restart(buildDeck(QUESTIONS, { stage, roleType, ratings }))}>Go through all {stage ? "of this round" : QUESTIONS.length}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="prep-card">
      <div className="prep-card__meta">
        <span>Question {index + 1} of {deck.length}</span>
        {ratings[question.id] && <span className="prep-rating" data-rating={ratings[question.id]}>Last time: {RATING_LABEL[ratings[question.id]].toLowerCase()}</span>}
      </div>
      <div className="prep-progress" aria-hidden="true"><span style={{ width: `${(index / deck.length) * 100}%` }} /></div>
      <h3 className="prep-card__question">{question.question}</h3>
      {revealed ? (
        <>
          <Answer question={question} />
          <div className="prep-card__actions">
            <button type="button" className="modal-button modal-button--secondary" onClick={() => rate("weak")}>Needs work</button>
            <button type="button" className="modal-button modal-button--primary" onClick={() => rate("ready")}>I'm ready on this</button>
          </div>
        </>
      ) : (
        <>
          <p className="prep-card__prompt">Say your answer out loud, then check it. Aim to cover {question.structure.length} points in under two minutes.</p>
          <div className="prep-card__actions">
            <button type="button" className="modal-button modal-button--primary" ref={revealRef} onClick={() => setRevealed(true)}>Show the points</button>
            <button type="button" className="modal-button modal-button--neutral" onClick={() => { advanced.current = true; setIndex((current) => current + 1); }}>Skip</button>
          </div>
        </>
      )}
    </div>
  );
}

function Answers({ ratings, onRate }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [selectedId, setSelectedId] = useState(QUESTIONS[0].id);
  const answerRef = useRef(null);
  const term = search.trim().toLowerCase();
  const matches = QUESTIONS.filter((q) => (
    (category === "All" || q.category === category)
    && (!term || [q.question, q.answer, q.evidence, q.category].some((text) => text.toLowerCase().includes(term)))
  ));
  const selected = matches.find((q) => q.id === selectedId) || matches[0];

  return (
    <>
      <div className="search-toolbar">
        <input type="search" className="search-input" aria-label="Search questions and answers" placeholder="Search questions and answers" value={search} onChange={(event) => setSearch(event.target.value)} />
        <select className="search-select" aria-label="Filter by topic" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="All">Topic: All</option>
          {CATEGORIES.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
      </div>
      {!selected ? (
        <p className="muted-note">No answers match that. Try another word or topic.</p>
      ) : (
        <div className="prep-browse">
          <ul className="prep-index">
            {matches.map((q) => (
              <li key={q.id}>
                <button
                  type="button"
                  className="prep-index__item"
                  aria-current={q.id === selected.id || undefined}
                  onClick={() => { setSelectedId(q.id); answerRef.current?.scrollIntoView({ block: "nearest" }); }}
                >
                  <span>{q.question}</span>
                  {ratings[q.id] && <span className="prep-rating" data-rating={ratings[q.id]}>{RATING_LABEL[ratings[q.id]]}</span>}
                </button>
              </li>
            ))}
          </ul>
          <article className="prep-card prep-browse__answer" ref={answerRef}>
            <h3 className="prep-card__question">{selected.question}</h3>
            <Answer key={selected.id} question={selected} />
            <div className="prep-card__actions">
              {Object.entries(RATING_LABEL).map(([rating, label]) => (
                <button key={rating} type="button" className="chip-button" aria-pressed={ratings[selected.id] === rating} onClick={() => onRate(selected.id, ratings[selected.id] === rating ? null : rating)}>{label}</button>
              ))}
            </div>
          </article>
        </div>
      )}
    </>
  );
}

function CheatSheet() {
  const projects = [...PROJECTS].sort((a, b) => Number(b.tier === "headline") - Number(a.tier === "headline"));
  return (
    <div className="prep-sheet">
      <section className="section-card prep-sheet__wide">
        <div className="section-card__header">
          <h3 className="section-card__title">Your 30-second pitch</h3>
          <CopyButton text={PROFILE.elevatorPitch} label="Copy pitch" />
        </div>
        <p className="prep-pitch">{PROFILE.elevatorPitch}</p>
        <p className="muted-note">Swap the last line for something specific to the company.</p>
      </section>

      <section className="section-card">
        <h3 className="section-card__title">Numbers to know cold</h3>
        <dl className="prep-numbers">
          {KEY_NUMBERS.map((item) => (
            <div key={item.label}><dt>{item.value}</dt><dd><strong>{item.label}</strong> {item.detail}</dd></div>
          ))}
        </dl>
      </section>

      <section className="section-card">
        <h3 className="section-card__title">Rules for every round</h3>
        <dl className="prep-rules">
          {CORE_TIPS.map((tip) => <div key={tip.title}><dt>{tip.title}</dt><dd>{tip.body}</dd></div>)}
        </dl>
      </section>

      <section className="section-card prep-sheet__wide">
        <h3 className="section-card__title">Projects</h3>
        <p className="section-card__subtitle">Lead with the first four. Open one for talking points.</p>
        <div className="prep-projects">
          {projects.map((project) => (
            <details key={project.id} className="prep-project">
              <summary>
                <span className="prep-project__name">{project.name}</span>
                <span className="prep-project__category">{project.category}</span>
                {project.tier === "headline" && <span className="prep-project__lead">Lead with this</span>}
              </summary>
              <p>{project.summary}</p>
              <ul>{project.interviewUse.map((point) => <li key={point}>{point}</li>)}</ul>
              <p className="prep-project__stack">{project.stack.join(", ")}</p>
              <a className="kv-link" href={project.github} target="_blank" rel="noopener noreferrer">View on GitHub</a>
            </details>
          ))}
        </div>
      </section>

      {PROFILE.workExperience.map((job) => (
        <section className="section-card" key={job.company}>
          <h3 className="section-card__title">{job.role}</h3>
          <p className="section-card__subtitle">{job.company}, {job.location}. {job.period}</p>
          <ul className="prep-highlights">{job.highlights.map((item) => <li key={item}>{item}</li>)}</ul>
        </section>
      ))}

      <section className="section-card prep-sheet__wide">
        <h3 className="section-card__title">Stack and links</h3>
        <p className="prep-stack">{PROFILE.coreSkills.join(", ")}</p>
        <p className="muted-note">Asked what you work with? Python and SQL first, then dbt and Airflow, then databases, then streaming.</p>
        <div className="chip-row">
          {Object.entries({ GitHub: PROFILE.links.github, Portfolio: PROFILE.links.portfolio, LinkedIn: PROFILE.links.linkedin }).map(([name, href]) => (
            <a key={name} className="chip-button chip-button--accent" href={href} target="_blank" rel="noopener noreferrer">{name}</a>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function InterviewPrep({ apps = [] }) {
  const today = todayISO();
  const interviews = useMemo(() => activeInterviews(apps, today), [apps, today]);
  const [mode, setMode] = useState("practise");
  const [focusId, setFocusId] = useState(() => (interviews[0] ? `app:${interviews[0].id}` : `stage:${STAGES[0].stage}`));
  const [ratings, setRatings] = useState(loadRatings);

  const rate = (id, rating) => {
    const next = { ...ratings };
    if (rating) next[id] = rating;
    else delete next[id];
    setRatings(next);
    try { localStorage.setItem(RATINGS_KEY, JSON.stringify(next)); } catch (_) { /* Ratings still work until the page closes. */ }
  };

  const interview = interviews.find((app) => focusId === `app:${app.id}`) || null;
  const stageName = interview ? interview.interviewStage || STAGES[0].stage : focusId.replace("stage:", "");
  const stage = STAGES.find((item) => item.stage === stageName) || null;
  const roleType = interview ? detectRoleType(interview.role) : null;
  const round = buildDeck(QUESTIONS, { stage, roleType });
  const ready = round.filter((question) => ratings[question.id] === "ready").length;

  return (
    <>
      <div className="prep-bar">
        <div className="segmented segmented--wrap" role="group" aria-label="Interview prep view">
          {MODES.map((item) => (
            <button key={item.id} type="button" className="segmented__option" aria-pressed={mode === item.id} onClick={() => setMode(item.id)}>{item.label}</button>
          ))}
        </div>
        {mode === "practise" && (
          <label className="prep-bar__focus">
            Preparing for
            <select className="search-select" value={focusId} onChange={(event) => setFocusId(event.target.value)}>
              {interviews.length > 0 && (
                <optgroup label="Your interviews">
                  {interviews.map((app) => <option key={app.id} value={`app:${app.id}`}>{app.company}{app.interviewStage ? `, ${app.interviewStage}` : ""}</option>)}
                </optgroup>
              )}
              <optgroup label="Any round">
                {STAGES.map((item) => <option key={item.stage} value={`stage:${item.stage}`}>{item.stage}</option>)}
                <option value="everything">All {QUESTIONS.length} questions</option>
              </optgroup>
            </select>
          </label>
        )}
      </div>

      {mode === "practise" && (
        <div className="prep-practise">
          <Practise key={focusId} stage={stage} roleType={roleType} ratings={ratings} onRate={rate} />
          <aside className="section-card prep-brief">
            <h3 className="section-card__title">{interview ? interview.company : stage ? stage.stage : "Everything"}</h3>
            {interview && (
              <p className="section-card__subtitle">
                {interview.role}{interview.interviewDate && interview.interviewDate >= today ? `. Interview ${relativeDay(interview.interviewDate, today)}.` : "."}
                {!interview.interviewStage && " No stage recorded, so this is 1st Interview prep."}
              </p>
            )}
            <p className="prep-brief__ready"><strong>{ready} of {round.length}</strong> answers ready</p>
            {stage && (
              <>
                <h4 className="field-group__label">This round tests: {stage.focus}</h4>
                <ul className="prep-highlights">{stage.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>
              </>
            )}
          </aside>
        </div>
      )}
      {mode === "answers" && <Answers ratings={ratings} onRate={rate} />}
      {mode === "sheet" && <CheatSheet />}
    </>
  );
}
