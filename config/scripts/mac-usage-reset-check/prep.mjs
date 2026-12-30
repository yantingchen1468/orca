// prep.mjs <checkout> <out dir>: bundles the stand-in and the finished-setup profile from that checkout.
import { createRequire } from 'node:module'; import { readFileSync, mkdirSync } from 'node:fs'; import path from 'node:path'
const [root, out] = process.argv.slice(2).map((p) => path.resolve(p)); mkdirSync(out, { recursive: true })
const { build } = createRequire(root + '/x.js')('esbuild'), lab = path.join(root, 'tests/tools/native-chat-lab/agent')
const swap = (text, from, to) => { if (!text.includes(from)) throw new Error('stand-in base changed: ' + from); return text.replace(from, to) }
await build({ entryPoints: [path.join(import.meta.dirname, 'codex-standin.ts')], bundle: true, platform: 'node', format: 'cjs', outfile: out + '/codex.cjs', plugins: [{ name: 'lab', setup(b) {
  b.onResolve({ filter: /^LAB\// }, (a) => ({ path: path.join(lab, a.path.slice(4)) }))
  b.onLoad({ filter: /codex-app-server\.ts$/ }, () => { let t = readFileSync(path.join(lab, 'codex-app-server.ts'), 'utf8')
    t = swap(t, "const fact = FACTS[method]", "const qa = globalThis as any\n    if (method === 'account/rateLimits/read') return qa.qaUsage()\n    if (method === 'account/read') return qa.qaAccount()\n    if (method === 'account/rateLimitResetCredit/consume') return qa.qaReset(params)\n    const fact = FACTS[method]")
    return { contents: t, loader: 'ts', resolveDir: lab } }) } }] })
await build({ stdin: { resolveDir: root, contents: "export {getE2ECompletedOnboardingProfile} from './tests/e2e/desktop/electron-fixtures/e2e-completed-onboarding-profile';export {ALL_TUI_AGENTS} from './src/shared/agent-launch/catalog/tui-agent-display-names'" }, bundle: true, platform: 'node', packages: 'external', outfile: out + '/profile.cjs' })
console.log('prepared')
