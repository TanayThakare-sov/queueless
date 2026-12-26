import { useCallback, useEffect, useState } from 'react'
import { io } from 'socket.io-client'

export async function api(path, body, token) {
  const res = await fetch('/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body && JSON.stringify(body)
  })
  const data = await res.json().catch(() => ({ error: 'Server is not running' }))
  if (!res.ok) throw Object.assign(new Error(data.error), { status: res.status })
  return data
}

export function useQueue(user, logout) {
  const [data, setData] = useState({ next: [], all: [], loading: true })
  const [error, setError] = useState('')
  const load = useCallback(() => api('queue', null, user.token).then(setData)
    .catch(e => e.status === 401 ? logout() : setError(e.message)), [user.token])
  useEffect(() => {
    load()
    const socket = io()
    socket.on('changed', load)
    socket.on('connect', load)
    return () => socket.disconnect()
  }, [load])
  const send = async (path, body) => {
    setError('')
    try { await api(path, body, user.token); await load() } catch (e) { setError(e.message) }
  }
  return { data, error, send }
}