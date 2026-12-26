function Pie({ title, items }) {
  const total = items.reduce((sum, i) => sum + i.value, 0)
  let start = 0
  const slices = items.map(i => {
    const end = start + (total ? (i.value / total) * 100 : 0)
    const slice = `${i.color} ${start}% ${end}%`
    start = end
    return slice
  })
  return (
    <figure>
      <h2>{title}</h2>
      <div className="pie" aria-hidden="true" style={{ background: `conic-gradient(${slices.join(',')})` }} />
      <ul>{items.map(i => <li key={i.label}><span className="dot" style={{ background: i.color }} />{i.label}: {i.value}</li>)}</ul>
    </figure>
  )
}

export default function Charts({ tokens }) {
  if (!tokens.length) return <p>Charts will appear after the first token today.</p>
  const count = test => tokens.filter(test).length
  const hourOf = t => new Date(t.createdAt).getHours()
  const hours = [...new Set(tokens.map(hourOf))].sort((a, b) => a - b)
  const max = Math.max(...hours.map(h => count(t => hourOf(t) === h)))
  return (
    <>
      <div className="pies">
        <Pie title="Patient status" items={[
          { label: 'Waiting', value: count(t => t.status === 'waiting'), color: '#f6b73c' },
          { label: 'With doctor', value: count(t => t.status === 'serving'), color: '#3b82c4' },
          { label: 'Seen', value: count(t => t.status === 'done'), color: '#0d5e50' },
          { label: 'No-show', value: count(t => t.status === 'missed'), color: '#c2483d' }
        ]} />
        <Pie title="Booking type" items={[
          { label: 'Online', value: count(t => t.user), color: '#0d5e50' },
          { label: 'Walk-in', value: count(t => !t.user), color: '#f6b73c' }
        ]} />
      </div>
      <h2>Bookings by hour</h2>
      <div className="chart">{hours.map(h => {
        const n = count(t => hourOf(t) === h)
        return <div key={h}><span>{n}</span><i style={{ height: `${(n / max) * 120}px` }} />{h}:00</div>
      })}</div>
    </>
  )
}