import React, { useEffect, useMemo, useState } from 'react'
import { read, write, clearQuizData } from './storage.js'
import { loadQuestionSet } from './questionLoader.js'
import { filterQuestions, isCorrect, scorePercent, shuffle } from './quizLogic.js'

const SETS = Array.from({ length: 100 }, (_, i) => i + 1)

function Icon({ name, size = 22 }) {
  const paths = {
    home: <><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10M9 20v-6h6v6"/></>,
    library: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/></>,
    bookmark: <path d="M6 3h12v18l-6-4-6 4z"/>,
    chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></>,
    user: <><circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 15-5 16 0"/></>,
    back: <><path d="M19 12H5M12 19l-7-7 7-7"/></>,
    search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></>,
    users: <><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2"/><path d="M3 21c.5-5 10.5-5 12 0M15 15c4-1 7 1 7 5"/></>,
    check: <path d="M20 6L9 17l-5-5"/>,
  }
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function Header({ title, onBack, action }) {
  return <header className="page-header">
    {onBack ? <button className="icon-btn" onClick={onBack} aria-label="Go back"><Icon name="back" /></button> : <div className="header-mark">BQ</div>}
    <h1>{title}</h1>
    {action || <div style={{ width: 40 }} />}
  </header>
}

function ProgressRing({ value }) {
  return <div className="ring" style={{ '--value': `${value * 3.6}deg` }}><div><strong>{value}</strong><span>%</span></div></div>
}

export default function App() {
  const [view, setView] = useState('home')
  const [theme, setTheme] = useState(() => read('theme', 'light'))
  const [bookmarks, setBookmarks] = useState(() => read('bookmarks', []))
  const [mistakes, setMistakes] = useState(() => read('mistakes', []))
  const [progress, setProgress] = useState(() => read('progress', { sessions: 0, correct: 0, total: 0, streak: 0, setScores: {} }))
  const [dailyGoal, setDailyGoal] = useState(() => read('dailyGoal', 10))
  const [today, setToday] = useState(() => read('today', { date: '', answered: 0 }))
  const [resetOpen, setResetOpen] = useState(false)
  const [setup, setSetup] = useState(null)
  const [quiz, setQuiz] = useState(() => read('activeQuiz', null))
  const [query, setQuery] = useState('')

  useEffect(() => { write('theme', theme); document.documentElement.dataset.theme = theme }, [theme])
  useEffect(() => { write('bookmarks', bookmarks) }, [bookmarks])
  useEffect(() => { write('mistakes', mistakes) }, [mistakes])
  useEffect(() => { write('progress', progress) }, [progress])
  useEffect(() => { write('dailyGoal', dailyGoal) }, [dailyGoal])
  useEffect(() => { write('today', today) }, [today])
  useEffect(() => {
    if (quiz && !quiz.finished && !quiz.unavailable) write('activeQuiz', quiz)
    else write('activeQuiz', null)
  }, [quiz])

  const dateKey = new Date().toISOString().slice(0, 10)
  const todayCount = today.date === dateKey ? today.answered : 0

  function openSetup(setNumber = 1) {
    setSetup({ setNumber, difficulty: 'All', testament: 'All', count: 10, mode: 'Solo', teamA: 'Team 1', teamB: 'Team 2' })
  }

  async function randomBibleQuiz() {
    const randomSet = Math.floor(Math.random() * 100) + 1
    const questions = await loadQuestionSet(randomSet)
    if (!questions.length) return
    setSetup({ setNumber: randomSet, count: 10, difficulty: 'All', testament: 'All', mode: 'Solo', teamA: 'Team 1', teamB: 'Team 2' })
    setQuiz({ questions: shuffle(questions).slice(0, 10), index: 0, selected: null, correct: 0, teamCorrect: [0, 0], finished: false, mode: 'Solo' })
  }

  async function beginQuiz(sourceQuestions = null) {
    if (!setup) return
    let questions = sourceQuestions
    if (!questions) questions = await loadQuestionSet(setup.setNumber)
    questions = filterQuestions(questions, setup)
    if (!questions.length) {
      setQuiz({ unavailable: true, setNumber: setup.setNumber })
      return
    }
    const limit = setup.count === 'All' ? questions.length : Math.min(setup.count, questions.length)
    setQuiz({ questions: questions.slice(0, limit), index: 0, selected: null, correct: 0, teamCorrect: [0, 0], finished: false, mode: setup.mode, teamA: setup.teamA, teamB: setup.teamB })
  }

  function answerQuestion(option) {
    if (!quiz || quiz.selected !== null) return
    const question = quiz.questions[quiz.index]
    const correct = isCorrect(question, option)
    const teamIndex = quiz.mode === 'Family / Team' ? quiz.index % 2 : null
    setQuiz({ ...quiz, selected: option, correct: quiz.correct + (correct ? 1 : 0), teamCorrect: teamIndex === null ? quiz.teamCorrect : quiz.teamCorrect.map((n, i) => i === teamIndex && correct ? n + 1 : n) })

    if (!correct) {
      setMistakes((old) => old.some((q) => q.id === question.id) ? old : [...old, question])
    }
  }

  function nextQuestion() {
    const question = quiz.questions[quiz.index]
    if (quiz.selected !== null) {
      const correct = isCorrect(question, quiz.selected)
      const newToday = today.date === dateKey ? today.answered + 1 : 1
      setToday({ date: dateKey, answered: newToday })
      setProgress((old) => ({
        ...old,
        correct: old.correct + (correct ? 1 : 0),
        total: old.total + 1,
        streak: correct ? old.streak + 1 : 0
      }))
    }
    if (quiz.index + 1 >= quiz.questions.length) {
      const finalCorrect = quiz.correct
      setProgress((old) => ({
        ...old,
        sessions: old.sessions + 1,
        setScores: { ...old.setScores, [setup?.setNumber || 'review']: finalCorrect }
      }))
      setQuiz({ ...quiz, finished: true })
    } else {
      setQuiz({ ...quiz, index: quiz.index + 1, selected: null })
    }
  }

  function toggleBookmark(question) {
    setBookmarks((old) => old.some((q) => q.id === question.id) ? old.filter((q) => q.id !== question.id) : [...old, question])
  }

  function resetData() {
    clearQuizData()
    setBookmarks([]); setMistakes([]); setProgress({ sessions: 0, correct: 0, total: 0, streak: 0, setScores: {} }); setToday({ date: '', answered: 0 }); setTheme('light'); setResetOpen(false)
  }

  async function reviewMistakes() {
    if (!mistakes.length) return
    setSetup({ setNumber: 'Review', count: 'All', difficulty: 'All', testament: 'All', mode: 'Solo', teamA: 'Team 1', teamB: 'Team 2' })
    setQuiz({ questions: shuffle(mistakes).slice(0, 10), index: 0, selected: null, correct: 0, teamCorrect: [0, 0], finished: false, mode: 'Solo' })
  }

  const nav = [
    ['home', 'home', 'Home'], ['browse', 'library', 'Sets'], ['review', 'bookmark', 'Review'], ['progress', 'chart', 'Progress'], ['settings', 'user', 'Settings']
  ]

  function SetCard({ number, compact = false }) {
    const score = progress.setScores?.[number]
    const status = score !== undefined ? 'Completed' : 'Pending'
    return <button className={`set-card ${compact ? 'compact' : ''}`} onClick={() => openSetup(number)}>
      <div className="set-art"><span>{String(number).padStart(2, '0')}</span></div>
      <div className="set-copy"><strong>Set {String(number).padStart(3, '0')}</strong><small>{score !== undefined ? `Completed · ${score}/10 correct` : status}</small></div>
      <span className="set-arrow">›</span>
    </button>
  }

  if (quiz) {
    if (quiz.unavailable) return <main className="app-shell"><Header title="Quiz" onBack={() => { setQuiz(null); setView('browse') }} /><section className="empty-state"><div className="empty-icon">!</div><h2>Set unavailable</h2><p>This question set is not available on the device yet.</p><button className="primary" onClick={() => { setQuiz(null); openSetup(quiz.setNumber) }}>Try another setup</button></section></main>
    if (quiz.finished) {
      const percent = scorePercent(quiz.correct, quiz.questions.length)
      return <main className="app-shell"><Header title="Results" onBack={() => { setQuiz(null); setView('home') }} /><section className="results"><ProgressRing value={percent} /><h2>{percent >= 80 ? 'Excellent!' : percent >= 50 ? 'Good work!' : 'Keep learning!'}</h2><p>You answered {quiz.correct} of {quiz.questions.length} correctly</p>{quiz.mode === 'Family / Team' && <div className="team-results"><span>{quiz.teamA}: {quiz.teamCorrect[0]}</span><span>{quiz.teamB}: {quiz.teamCorrect[1]}</span></div>}<button className="primary" onClick={() => { setQuiz(null); setView('browse') }}>Choose another set</button><button className="secondary" onClick={() => { setQuiz(null); setView('review') }}>Review missed questions</button></section></main>
    }

    const question = quiz.questions[quiz.index]
    const bookmarked = bookmarks.some((q) => q.id === question.id)
    const teamIndex = quiz.mode === 'Family / Team' ? quiz.index % 2 : null
    return <main className="app-shell quiz-shell">
      <Header title={`Question ${quiz.index + 1} of ${quiz.questions.length}`} onBack={() => setQuiz(null)} action={<button className={`bookmark-btn ${bookmarked ? 'active' : ''}`} onClick={() => toggleBookmark(question)} aria-label="Bookmark">♡</button>} />
      <div className="quiz-progress"><span style={{ width: `${((quiz.index + 1) / quiz.questions.length) * 100}%` }} /></div>
      {teamIndex !== null && <div className="turn-pill">{teamIndex === 0 ? quiz.teamA : quiz.teamB}'s turn</div>}
      <section className="question-card"><span className="question-reference">{question.reference || 'Bible Quiz'}</span><h2>{question.prompt}</h2></section>
      <div className="answers">{question.options.map((option, i) => {
        const selected = quiz.selected === option
        const correct = quiz.selected !== null && isCorrect(question, option)
        const wrong = selected && !correct
        return <button key={i} className={`answer ${correct ? 'correct' : ''} ${wrong ? 'wrong' : ''}`} onClick={() => answerQuestion(option)} disabled={quiz.selected !== null}><span>{String.fromCharCode(65 + i)}</span><strong>{option}</strong>{correct && <b><Icon name="check" size={18} /></b>}</button>
      })}</div>
      {quiz.selected !== null && <div className="answer-footer"><p><strong>{isCorrect(question, quiz.selected) ? 'Correct!' : 'Not quite'}</strong>{question.explanation ? ` ${question.explanation}` : ''}<br/><em>{question.reference}</em></p><button className="primary" onClick={nextQuestion}>{quiz.index + 1 === quiz.questions.length ? 'See results' : 'Next question'}</button></div>}
    </main>
  }

  if (setup) {
    return <main className="app-shell"><Header title="Quiz Setup" onBack={() => setSetup(null)} /><section className="setup"><div className="setup-summary"><span>Set</span><strong>{typeof setup.setNumber === 'number' ? String(setup.setNumber).padStart(3, '0') : setup.setNumber}</strong></div>
      <label>Mode<div className="segmented">{['Solo', 'Family / Team'].map((mode) => <button key={mode} className={setup.mode === mode ? 'active' : ''} onClick={() => setSetup({ ...setup, mode })}>{mode}</button>)}</div></label>
      {setup.mode === 'Family / Team' && <div className="team-names"><input value={setup.teamA} onChange={(e) => setSetup({ ...setup, teamA: e.target.value })} aria-label="First team name" /><span>vs</span><input value={setup.teamB} onChange={(e) => setSetup({ ...setup, teamB: e.target.value })} aria-label="Second team name" /></div>}
      <label>Difficulty<div className="choice-row">{['All', 'Easy', 'Medium', 'Hard'].map((value) => <button key={value} className={setup.difficulty === value ? 'active' : ''} onClick={() => setSetup({ ...setup, difficulty: value })}>{value}</button>)}</div></label>
      <label>Testament<div className="choice-row">{['All', 'Old', 'New'].map((value) => <button key={value} className={setup.testament === value ? 'active' : ''} onClick={() => setSetup({ ...setup, testament: value })}>{value}</button>)}</div></label>
      <label>Questions<div className="choice-row">{[10, 15, 'All'].map((value) => <button key={value} className={setup.count === value ? 'active' : ''} onClick={() => setSetup({ ...setup, count: value })}>{value}</button>)}</div></label>
      <button className="primary start" onClick={() => beginQuiz()}>Start quiz</button>
    </section></main>
  }

  return <main className="app-shell">
    {view === 'home' && <><Header title="Good morning" action={<button className="avatar" onClick={() => setView('settings')} aria-label="Settings">BQ</button>} /><section className="dashboard">
      <div className="hero-card"><div><span>Daily goal</span><strong>{todayCount} / {dailyGoal}</strong><div className="goal-bar"><i style={{ width: `${Math.min(100, todayCount / dailyGoal * 100)}%` }} /></div></div><div className="flame">{todayCount >= dailyGoal ? '✓' : '✦'}<small>{progress.streak} day streak</small></div></div>
      <div className="quick-actions"><button onClick={randomBibleQuiz}><b>▶</b><span>Random quiz</span></button><button onClick={() => setView('browse')}><b>▦</b><span>Browse sets</span></button><button onClick={reviewMistakes}><b>↺</b><span>Review</span></button></div>
      <div className="section-title"><h2>Study sets</h2><button onClick={() => setView('browse')}>View all</button></div>
      <div className="set-grid">{SETS.slice(0, 6).map((n) => <SetCard key={n} number={n} />)}</div>
    </section></>}

    {view === 'browse' && <><Header title="Question Sets" /><section className="browse"><div className="search"><Icon name="search" size={19}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search sets" /></div><div className="set-grid">{SETS.filter((n) => `set ${String(n).padStart(3, '0')}`.includes(query.toLowerCase())).map((n) => <SetCard key={n} number={n} compact />)}</div></section></>}

    {view === 'review' && <><Header title="Review" /><section className="list-page">{bookmarks.length === 0 && mistakes.length === 0 ? <div className="empty-state"><div className="empty-icon">♡</div><h2>Nothing to review</h2><p>Missed questions and bookmarks will appear here.</p></div> : <><button className="review-banner" onClick={reviewMistakes}><div><small>NEEDS PRACTICE</small><strong>{mistakes.length} missed questions</strong></div><span>›</span></button><div className="section-title"><h2>Bookmarked</h2></div>{bookmarks.map((q) => <button className="bookmark-row" key={q.id} onClick={() => { setSetup({ setNumber: 'Bookmark', count: 'All', difficulty: 'All', testament: 'All', mode: 'Solo', teamA: 'Team 1', teamB: 'Team 2' }); setQuiz({ questions: [q], index: 0, selected: null, correct: 0, teamCorrect: [0, 0], finished: false, mode: 'Solo' }) }}><span>{q.prompt}</span><b>›</b></button>)}</>}</section></>}

    {view === 'progress' && <><Header title="Your Progress" /><section className="progress-page"><div className="progress-hero"><ProgressRing value={progress.total ? scorePercent(progress.correct, progress.total) : 0} /><div><span>Overall accuracy</span><strong>{progress.correct} correct answers</strong></div></div><div className="stat-grid"><div><strong>{progress.sessions}</strong><span>Quizzes</span></div><div><strong>{progress.total}</strong><span>Answered</span></div><div><strong>{progress.streak}</strong><span>Best streak</span></div></div><div className="section-title"><h2>Set scores</h2></div>{Object.keys(progress.setScores).length ? Object.entries(progress.setScores).map(([id, score]) => <div className="score-row" key={id}><span>{id === 'review' ? 'Review' : `Set ${String(id).padStart(3, '0')}`}</span><strong>{score}</strong></div>) : <p className="muted">Complete a quiz to see set scores.</p>}</section></>}

    {view === 'settings' && <><Header title="Settings" /><section className="settings-page"><div className="setting-row"><div><strong>Dark theme</strong><span>Use a low-light appearance</span></div><button className={`toggle ${theme === 'dark' ? 'on' : ''}`} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle dark theme"><i /></button></div><div className="setting-row"><div><strong>Daily goal</strong><span>Questions per day</span></div><select value={dailyGoal} onChange={(e) => setDailyGoal(Number(e.target.value))}><option value="5">5</option><option value="10">10</option><option value="20">20</option><option value="30">30</option></select></div><div className="setting-row"><div><strong>Offline data</strong><span>Question sets cache automatically</span></div></div><button className="danger" onClick={() => setResetOpen(true)}>Reset all data</button></section></>}

    <nav className="bottom-nav">{nav.map(([id, icon, label]) => <button key={id} className={view === id ? 'active' : ''} onClick={() => setView(id)}><Icon name={icon} size={21}/><span>{label}</span></button>)}</nav>
    {resetOpen && <div className="modal-backdrop" role="presentation"><div className="modal" role="dialog" aria-modal="true" aria-labelledby="reset-title"><h2 id="reset-title">Reset all data?</h2><p>This will clear progress, bookmarks, missed questions, and settings.</p><button className="danger solid" onClick={resetData}>Reset data</button><button className="secondary" onClick={() => setResetOpen(false)}>Cancel</button></div></div>}
  </main>
}
