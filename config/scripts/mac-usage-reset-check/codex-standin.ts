// Stand-in Codex. Answers usage and resets for the login in CODEX_HOME and records which one was asked.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { runCodex } from 'LAB/codex-app-server.ts'
const root = path.dirname(path.dirname(process.argv[1]))
const home = process.env.CODEX_HOME ?? path.join(root, 'home', '.codex')
const args = process.argv.slice(2)
const log = (row: object) => appendFileSync(path.join(root, 'events.jsonl'), JSON.stringify({ at: Date.now(), ...row }) + '\n')
const who = () => {
  try {
    const token = JSON.parse(readFileSync(path.join(home, 'auth.json'), 'utf8')).tokens.access_token
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).qa
  } catch { return '?' }
}
const file = path.join(root, 'readings.json')
const read = () => JSON.parse(readFileSync(file, 'utf8'))
const flag = (name: string) => existsSync(path.join(root, name))
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
if (args.includes('--version')) { console.log('codex-cli 0.177.3'); process.exit(0) }
if (!args.includes('app-server')) { log({ action: 'other', args: args.slice(0, 3) }); process.exit(1) }
Object.assign(globalThis, {
  qaUsage: () => {
    const id = who(), r = read()[id]
    log({ action: 'read', id })
    if (!r) throw new Error('no stand-in reading')
    const at = Math.floor(Date.now() / 1000)
    return { rateLimits: { limitId: 'codex', primary: { usedPercent: r.session, windowDurationMins: 300, resetsAt: r.sessionEnd }, secondary: { usedPercent: r.weekly, windowDurationMins: 10080, resetsAt: at - (at % 86400) + 4 * 86400 }, planType: 'pro' }, rateLimitResetCredits: { availableCount: r.credits, nextExpiresAt: r.creditEnd } }
  },
  qaAccount: () => ({ account: { type: 'chatgpt', email: `${who()}@example.invalid`, planType: 'pro' }, requiresOpenaiAuth: true }),
  qaReset: async (params: { idempotencyKey?: string }) => {
    const id = who(), all = read(), key = String(params.idempotencyKey)
    const repeat = all.usedKeys.includes(key)
    log({ action: 'RESET', id, key, repeat })
    if (!repeat) {
      all.usedKeys.push(key); all[id].credits -= 1; all[id].spent = (all[id].spent ?? 0) + 1; all[id].session = 0
      writeFileSync(file, JSON.stringify(all))
    }
    if (flag('lose-answer') && !repeat) { log({ action: 'answer lost', id }); process.exit(1) }
    while (flag('hold-reset')) await sleep(40)
    return { outcome: repeat ? 'alreadyRedeemed' : 'reset' }
  }
})
runCodex({
  args, workspace: process.cwd(), scratch: root,
  openChat: (createWire: any) => {
    const wire = createWire({
      message: (message: any) => setTimeout(async () => {
        const id = who(), stopped = read()[id]?.chatStops
        log({ action: 'chat', id, stopped: !!stopped })
        wire.openTurn(message)
        await sleep(300)
        while (stopped && flag('hold-chat')) await sleep(40)
        if (stopped) { const all = read(); all[id].session = 100; writeFileSync(file, JSON.stringify(all)) }
        else { const t = wire.main.text(); t.append(`Answered on ${id}`); t.end() }
        wire.closeTurn(stopped ? { outcome: 'failed', failure: 'usage-limit' } : { outcome: 'completed' })
      }, 20),
      interrupt: () => wire.closeTurn({ outcome: 'interrupted' }), stopTask: () => {}
    })
  }
} as any)
