import { useEffect, useRef, useState } from 'react'

export default function Notifier({ user, data }) {
  const [toast, setToast] = useState('')
  const [permission, setPermission] = useState(() => 'Notification' in window ? Notification.permission : 'unsupported')
  const seen = useRef(null)

  useEffect(() => { navigator.serviceWorker?.register('/sw.js') }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 6000)
    return () => clearTimeout(timer)
  }, [toast])

  const notify = async message => {
    setToast(message)
    navigator.vibrate?.(200)
    if (window.Notification?.permission === 'granted') {
      const worker = await navigator.serviceWorker?.ready
      worker?.showNotification('QueueLess', { body: message })
    }
  }

  useEffect(() => {
    if (data.loading) return
    const before = seen.current

    if (user.role === 'reception') {
      seen.current = new Set(data.all.map(t => t._id))
      const added = before ? data.all.filter(t => !before.has(t._id)) : []
      if (added.length) notify(added.map(t => `Token ${t.no}: ${t.name} added`).join(', '))
      return
    }

    const t = data.mine
    seen.current = t?._id || 'none'
    if (!t) return
    let message = ''
    if (t.status === 'serving') message = `It’s your turn. Token ${t.no}, please go in.`
    else if (t.status === 'waiting' && data.ahead <= 2)
      message = data.ahead ? `Get ready, ${data.ahead} ahead of you.` : 'You are next. Please be ready.'
    if (message) {
      const key = `note-${t._id}-${t.status}-${data.ahead}`
      if (sessionStorage.getItem(key)) message = ''
      else sessionStorage.setItem(key, '1')
    }
    if (before && before !== t._id) message = `Token ${t.no} booked. ${message}`
    if (message) notify(message)
  }, [data])

  return (
    <>
      {permission === 'default' && <button onClick={async () => setPermission(await Notification.requestPermission())}>Turn on notifications</button>}
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  )
}