// Loaded before the app. Counts and answers saved-login calls, refuses programs outside the test set,
// and can hold what the app pushes to a window, like a window that is behind.
const fs = require('fs'), path = require('path'), cp = require('child_process'), { app } = require('electron')
const dir = process.env.ORCA_E2E_QA_DIR, root = process.env.ORCA_E2E_QA_ROOT, win = process.platform === 'win32'
const log = (row) => fs.appendFileSync(path.join(dir, 'guard.jsonl'), JSON.stringify({ at: Date.now(), ...row }) + '\n')
const counts = { credentialCalls: 0, refused: 0 }
const programOf = (f) => String(f).split(/[\\/]/).pop().toLowerCase().replace(/\.(exe|cmd|bat)$/, '')
const inside = (f) => { const p = path.resolve(f).toLowerCase(); return [dir, root].some((d) => p.startsWith(path.resolve(d).toLowerCase() + path.sep)) }
const AGENTS = new Set('agy antigravity claude codex gemini grok cursor-agent copilot opencode kimi'.split(' '))
const spawn = cp.ChildProcess.prototype.spawn
cp.ChildProcess.prototype.spawn = function (o) {
  const name = programOf(o.file), line = [o.file, ...(o.args || [])].join(' ')
  const personal = win && /^c:\\users\\/i.test(o.file) && !inside(o.file)
  const saved = /^(security|secret-tool|gdbus|cmdkey|vaultcmd)$/.test(name)
  if (saved) counts.credentialCalls++
  if (saved || personal || (AGENTS.has(name) && path.isAbsolute(o.file) && !inside(o.file)) || (win && name === 'wsl')) {
    counts.refused++; log({ refused: name, saved }); o.file = win ? 'C:\\refused-by-qa.exe' : '/refused-by-qa'
  } else if (/\bagy\b/i.test(line)) log({ started: name, agy: true })
  return spawn.call(this, o)
}
if (win) {
  const file = fs.realpathSync(require.resolve(path.join(root, 'node_modules/@orca/windows-security')))
  if (require.cache[file]) throw new Error('guard loaded too late')
  const m = require(file)
  for (const key of Object.keys(m).filter((k) => /credential/i.test(k) && typeof m[k] === 'function')) m[key] = () => { counts.credentialCalls++; if (/read/i.test(key)) return null; throw new Error('refused by QA') }
  if (m.readGenericCredential('x') !== null || counts.credentialCalls !== 1) throw new Error('guard does not hold')
  counts.credentialCalls = 0; log({ savedLoginsBlocked: true })
}
globalThis.qaCounts = counts
const windows = new Map()
app.on('web-contents-created', (_e, wc) => {
  const send = wc.send.bind(wc), queue = [], entry = { held: false, queue, release: () => { entry.held = false; for (const a of queue.splice(0)) if (!wc.isDestroyed()) send(...a) } }
  windows.set(wc.id, entry)
  wc.send = (...a) => (entry.held ? void queue.push(a) : send(...a))
  wc.once('destroyed', () => windows.delete(wc.id))
})
globalThis.qaHold = (id) => { windows.get(id).held = true; return true }
globalThis.qaRelease = (id) => { const e = windows.get(id), n = e.queue.map((a) => a[0]); e.release(); return n }
log({ guard: 'on', platform: process.platform })
