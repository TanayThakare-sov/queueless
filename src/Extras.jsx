import { useEffect, useState } from 'react'
import { api } from './store.js'

const time = d => d ? new Date(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-'
const labels = { waiting: 'Waiting', serving: 'With doctor', done: 'Completed', missed: 'Missed' }

function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function VisitSummary({ t, send }) {
  const [stars, setStars] = useState(0)
  const [comment, setComment] = useState('')
  const wait = t.calledAt ? `${Math.round((new Date(t.calledAt) - new Date(t.createdAt)) / 60000)} minutes` : '-'
  const slip = `QueueLess visit slip\n\nName: ${t.name}\nToken: ${t.no}\nDate: ${t.day}\nBooked: ${time(t.createdAt)}\nCalled: ${time(t.calledAt)}\n`
  return (
    <>
      <h2>Visit summary</h2>
      <p>Token {t.no} on {t.day}. You waited {wait}.</p>
      <button onClick={() => download(`visit-${t.day}-${t.no}.txt`, slip, 'text/plain')}>Download visit slip</button>
      {t.rating ? <p>Thank you. You rated this visit {t.rating} out of 5.</p> : <>
        <div className="row">{[1, 2, 3, 4, 5].map(n =>
          <button key={n} className="star" aria-label={`${n} stars`} aria-pressed={stars === n} onClick={() => setStars(n)}>
            {n <= stars ? '★' : '☆'}</button>)}</div>
        <label className="full">Comment (optional)<input value={comment} maxLength={200} onChange={e => setComment(e.target.value)} /></label>
        <button className="primary" disabled={!stars} onClick={() => send('rate', { id: t._id, rating: stars, comment })}>Submit rating</button>
      </>}
    </>
  )
}

export function History({ user, data }) {
  const [list, setList] = useState([])
  useEffect(() => { api('history', null, user.token).then(setList).catch(() => {}) }, [data, user.token])
  if (!list.length) return null
  return (
    <>
      <h2>Visit history</h2>
      <ul>{list.map(v => <li key={v._id}><b>{v.no}</b>{v.day}, {labels[v.status]}</li>)}</ul>
    </>
  )
}

export function ReportTools({ tokens }) {
  const rated = tokens.filter(t => t.rating)
  const average = rated.length ? (rated.reduce((s, t) => s + t.rating, 0) / rated.length).toFixed(1) : null
  const cell = v => {
    const s = String(v)
    return `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`
  }
  const report = () => {
    const rows = [['Token', 'Name', 'Booked at', 'Type', 'Status', 'Rating'],
      ...tokens.map(t => [t.no, t.name, time(t.createdAt), t.user ? 'Online' : 'Walk-in', labels[t.status], t.rating || ''])]
    download(`report-${tokens[0].day}.csv`, '\uFEFF' + rows.map(r => r.map(cell).join(',')).join('\r\n'), 'text/csv')
  }
  return (
    <>
      <h2>Today’s rating</h2>
      <p>{average ? `${average} out of 5, from ${rated.length} rating(s)` : 'No ratings yet'}</p>
      <button className="primary" disabled={!tokens.length} onClick={report}>Download today’s report</button>
    </>
  )
}