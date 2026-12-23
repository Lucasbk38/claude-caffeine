import type { EngineInterface, Register } from 'claude-code'

const run = ($: EngineInterface, ...args: string[]) =>
  $.process.run(['sh', `${$.plugin.root}/bin/caffeine.sh`, ...args]).then(r => r.stdout.trim()).catch(() => '')
// the claude process: the parent of a command the host starts
const pidOf = ($: EngineInterface) =>
  $.process.run(['sh', '-c', 'p=$PPID; while [ "$p" -gt 1 ]; do [ -f "$HOME/.claude/sessions/$p.json" ] && { echo $p; exit; }; p=$(ps -o ppid= -p $p | tr -d " "); done']).then(r => r.stdout.trim()).catch(() => '')

let isInteractive = false
let isMarked = false

async function mark($: EngineInterface) {
  const pid = await pidOf($)
  if (!pid || isMarked) return
  isMarked = true
  await run($, 'auto', pid)
}

// default on: the sessions/<pid>.json file may not exist yet at start, so retry for ~5 s
async function autoOn($: EngineInterface) {
  for (let i = 0; i < 10 && !isMarked; i++) {
    await mark($)
    if (isMarked) return
    await $.process.run(['sleep', '0.5']).catch(() => undefined)
  }
}

async function toggle($: EngineInterface) {
  const pid = await pidOf($)
  if (!pid) return { text: 'caffeine: could not find the Claude process.' }
  const isOn = (await run($, 'status', pid)) === 'on'
  await run($, isOn ? 'off' : 'on', pid)
  return { text: isOn ? 'Caffeine off: the Mac may sleep.' : 'Caffeine on: the Mac stays awake while this session works, and may sleep ~90 s after it goes idle.' }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    for (const name of ['caffeine', 'caffeinate'])
      await $.command.register({ name, description: 'Toggle (on by default): keep the Mac awake while this session works' })
    isInteractive = e.isInteractive
    if (isInteractive) void autoOn($)  // not awaited: must not delay the first turn
    return next(e)
  })

  // a slow start can take longer than those retries
  on('turn.start', ($, e, next) => {
    if (isInteractive && !isMarked) void mark($)
    return next(e)
  })

  on('command.run', { command: 'caffeine' }, $ => toggle($))
  on('command.run', { command: 'caffeinate' }, $ => toggle($))

  on('session.end', async ($, e, next) => {
    // after /clear or resume the same process goes on and no session.start fires: keep the state
    if (e.reason !== 'clear' && e.reason !== 'resume') {
      const pid = await pidOf($)
      if (pid) await run($, 'end', pid)
    }
    return next(e)
  })
}
