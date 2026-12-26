import express from 'express'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { createServer } from 'http'
import { Server } from 'socket.io'

const { MONGO_URI, JWT_SECRET, RECEPTION_CODE } = process.env
const app = express(), http = createServer(app), io = new Server(http)
app.use(express.json())
app.use(express.static('dist'))

const User = mongoose.model('User', new mongoose.Schema({
  name: String, email: { type: String, unique: true }, password: String, role: String
}))
const schema = new mongoose.Schema({
  day: String, no: Number, name: String, user: mongoose.Schema.Types.ObjectId,
  status: { type: String, default: 'waiting' }, active: { type: Boolean, default: true },
  calledAt: Date, rating: Number, comment: String
}, { timestamps: true })
schema.index({ day: 1, no: 1 }, { unique: true })
schema.index({ day: 1, user: 1 }, { unique: true, partialFilterExpression: { active: true, user: { $exists: true } } })
schema.index({ day: 1, status: 1 }, { unique: true, partialFilterExpression: { status: 'serving' } })
const Token = mongoose.model('Token', schema)

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
const fail = (res, msg, code = 400) => res.status(code).json({ error: msg })
const wrap = fn => (req, res) => fn(req, res).catch(e => { console.error(e); fail(res, 'Something went wrong. Try again.', 500) })
const auth = role => (req, res, next) => {
  try {
    req.user = jwt.verify(req.headers.authorization?.split(' ')[1], JWT_SECRET)
    if (role && req.user.role !== role) return fail(res, 'Not allowed', 403)
    next()
  } catch { fail(res, 'Please log in again', 401) }
}
const session = u => ({ name: u.name, role: u.role,
  token: jwt.sign({ id: u.id, name: u.name, role: u.role }, JWT_SECRET, { expiresIn: '8h' }) })

app.post('/api/register', wrap(async (req, res) => {
  const { name = '', email = '', password = '', role, code } = req.body
  if (!String(name).trim() || !String(email).includes('@') || String(password).length < 6)
    return fail(res, 'Enter name, email and a password of 6+ characters')
  if (!['patient', 'reception'].includes(role)) return fail(res, 'Invalid role')
  if (role === 'reception' && code !== RECEPTION_CODE) return fail(res, 'Wrong staff code', 403)
  const mail = String(email).toLowerCase()
  if (await User.exists({ email: mail })) return fail(res, 'Email already registered')
  const u = await User.create({ name: String(name).trim(), email: mail, role, password: await bcrypt.hash(String(password), 10) })
  res.json(session(u))
}))

app.post('/api/login', wrap(async (req, res) => {
  const u = await User.findOne({ email: String(req.body.email).toLowerCase(), role: String(req.body.role) })
  if (!u || !(await bcrypt.compare(String(req.body.password), u.password))) return fail(res, 'Wrong email or password', 401)
  res.json(session(u))
}))

app.get('/api/queue', auth(), wrap(async (req, res) => {
  const all = await Token.find({ day: today() }).sort({ no: 1 }).lean()
  const serving = all.find(t => t.status === 'serving')
  const waiting = all.filter(t => t.status === 'waiting')
  const base = { serving: serving?.no, next: waiting.slice(0, 3).map(t => t.no) }
  if (req.user.role === 'reception') return res.json({ ...base, all })
  const mine = all.filter(t => String(t.user) === req.user.id).pop()
  res.json({ ...base, mine, ahead: mine ? waiting.filter(t => t.no < mine.no).length : 0 })
}))

app.post('/api/tokens', auth(), wrap(async (req, res) => {
  const staff = req.user.role === 'reception', day = today()
  const name = staff ? String(req.body.name || '').trim() : req.user.name
  if (!name) return fail(res, 'Enter a name')
  if (!staff && await Token.exists({ day, user: req.user.id, active: true })) return fail(res, 'You already have a token')
  for (let i = 0; i < 5; i++) {
    const last = await Token.findOne({ day }).sort({ no: -1 })
    try {
      await Token.create({ day, name, no: (last?.no || 0) + 1, user: staff ? undefined : req.user.id })
      io.emit('changed')
      return res.json({ ok: true })
    } catch (e) { if (e.code !== 11000) throw e }
  }
  fail(res, 'Could not book. Try again.')
}))

app.post('/api/next', auth('reception'), wrap(async (req, res) => {
  const day = today(), { id, result } = req.body
  if (id) {
    const done = await Token.updateOne({ _id: id, status: 'serving' },
      { status: result === 'missed' ? 'missed' : 'done', active: false })
    if (!done.modifiedCount) return fail(res, 'Queue already moved')
  }
  if (!(await Token.exists({ day, status: 'serving' })))
    await Token.findOneAndUpdate({ day, status: 'waiting' },
      { status: 'serving', calledAt: new Date() }, { sort: { no: 1 } })
  io.emit('changed')
  res.json({ ok: true })
}))

app.get('/api/history', auth('patient'), wrap(async (req, res) => {
  res.json(await Token.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(20).lean())
}))

app.post('/api/rate', auth('patient'), wrap(async (req, res) => {
  const rating = Number(req.body.rating)
  if (![1, 2, 3, 4, 5].includes(rating)) return fail(res, 'Choose 1 to 5 stars')
  const result = await Token.updateOne(
    { _id: String(req.body.id), user: req.user.id, status: 'done', rating: { $exists: false } },
    { rating, comment: String(req.body.comment || '').slice(0, 200) })
  if (!result.modifiedCount) return fail(res, 'This visit cannot be rated')
  io.emit('changed')
  res.json({ ok: true })
}))

await mongoose.connect(MONGO_URI)
await Promise.all([User.init(), Token.init()])
http.listen(process.env.PORT || 5000, () => console.log('Server running'))