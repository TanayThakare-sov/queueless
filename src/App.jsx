import { useState } from 'react'
import { api, useQueue } from './store.js'
import Charts from './Charts.jsx'
import { VisitSummary, History, ReportTools } from './Extras.jsx'
import Notifier from './Notifier.jsx'

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(sessionStorage.getItem('user') || 'null'))
  const login = u => { sessionStorage.setItem('user', JSON.stringify(u)); setUser(u) }
  const logout = () => { sessionStorage.removeItem('user'); setUser(null) }
  return user ? <Home user={user} logout={logout} /> : <Login onLogin={login} />
}

function Login({ onLogin }) {
  const [role, setRole] = useState('patient')
  const [isNew, setNew] = useState(false)
  const [error, setError] = useState('')
  const submit = async e => {
    e.preventDefault()
    const body = { ...Object.fromEntries(new FormData(e.target)), role }
    try { onLogin(await api(isNew ? 'register' : 'login', body)) } catch (err) { setError(err.message) }
  }
  const field = (label, name, type = 'text') => <label key={name}>{label}<input name={name} type={type} required /></label>
  return (
    <div className="auth panel">
      <h1>QueueLess</h1>
      <div className="row">{['patient', 'reception'].map(r =>
        <button key={r} aria-current={role === r ? 'page' : undefined} onClick={() => { setRole(r); setError('') }}>
          {r === 'patient' ? 'Patient' : 'Reception'} login</button>)}</div>
      <form className="stack" onSubmit={submit}>
        {isNew && field('Full name', 'name')}
        {field('Email', 'email', 'email')}
        {field('Password', 'password', 'password')}
        {isNew && role === 'reception' && field('Staff code', 'code', 'password')}
        <button className="primary">{isNew ? 'Create account' : 'Log in'}</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <button onClick={() => { setNew(!isNew); setError('') }}>{isNew ? 'I have an account' : 'New here? Register'}</button>
    </div>
  )
}

function Home({ user, logout }) {
  const { data, error, send } = useQueue(user, logout)
  return (
    <>
      <header><strong>QueueLess</strong><div className="row"><span>{user.name}</span><button onClick={logout}>Log out</button></div></header>
      <main>
        <section className="board" aria-live="polite">
          <p>Now seeing</p>
          <div className="big" key={data.serving}>{data.serving || '–'}</div>
          <p>{data.next.length ? `Next: ${data.next.join(', ')}` : 'No one is waiting'}</p>
        </section>
        <section className="panel">
          {error && <p role="alert">{error}</p>}
          <Notifier user={user} data={data} />
          {user.role === 'patient' ? <Patient data={data} send={send} user={user} /> : <Reception data={data} send={send} />}
        </section>
      </main>
    </>
  )
}

function Patient({ data, send, user }) {
  const t = data.mine
  return (
    <>
      <h1>Your token</h1>
      {!t?.active && <button className="primary" onClick={() => send('tokens', {})}>{t ? 'Book another visit' : 'Book token'}</button>}
      {t && <div className="ticket"><b>{t.no}</b><div>
        <h2>{t.name}</h2>
        <p>{t.status === 'waiting' ? `${data.ahead} waiting ahead of you`
          : t.status === 'serving' ? 'It’s your turn. Please go in.'
          : t.status === 'done' ? 'Visit complete' : 'You missed your turn'}</p>
      </div></div>}
      {t?.status === 'done' && <VisitSummary key={t._id} t={t} send={send} />}
      <History user={user} data={data} />
    </>
  )
}

function Reception({ data, send }) {
  const [busy, setBusy] = useState(false)
  const all = data.all || []
  const serving = all.find(t => t.status === 'serving')
  const waiting = all.filter(t => t.status === 'waiting')
  const count = s => all.filter(t => t.status === s).length
  const next = async result => { setBusy(true); await send('next', { id: serving?._id, result }); setBusy(false) }
  const walkIn = async e => {
    e.preventDefault()
    const form = e.target
    await send('tokens', { name: form.patient.value })
    form.reset()
  }
  return (
    <>
      <h1>Reception</h1>
      <dl>{[['Total', all.length], ['Waiting', waiting.length], ['Seen', count('done')], ['No-shows', count('missed')]]
        .map(([k, v]) => <div key={k}><dd>{v}</dd><dt>{k}</dt></div>)}</dl>
      <div className="row">
        <button className="primary" disabled={busy || (!serving && !waiting.length)} onClick={() => next('done')}>{serving ? 'Finish and call next' : 'Call next'}</button>
        <button disabled={busy || !serving} onClick={() => next('missed')}>Mark no-show</button>
      </div>
      {serving && <p>With doctor: {serving.no}, {serving.name}</p>}
      <form onSubmit={walkIn}><label>Walk-in name<input name="patient" required maxLength={40} /></label><button className="primary">Add walk-in</button></form>
      <ul>{waiting.map(t => <li key={t._id}><b>{t.no}</b>{t.name}</li>)}</ul>
      <Charts tokens={all} />
      <ReportTools tokens={all} />
    </>
  )
}
