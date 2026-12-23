import { expect, test } from 'claude-code/testing'

// Answers for the shell: the Claude process is 42, and the script's state is `mode`.
const shell = (on: any, mode: string, answers = { pid: '42' }) => {
  const calls: string[][] = []
  on('process.run', (_: unknown, e: { argv: string[] }) => {
    const script = e.argv[1]?.endsWith('/bin/caffeine.sh')
    if (script) calls.push(e.argv.slice(2))
    const stdout = script ? (e.argv[2] === 'status' ? mode : '') : answers.pid
    return { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  return calls
}

// Lets what the mod starts without waiting for it come to its end.
const settled = async () => { for (let i = 0; i < 2000; i++) await Promise.resolve() }

test('/caffeine turns a session that is on off', async ($, on) => {
  const calls = shell(on, 'on')
  const r = await $.command.run({ command: 'caffeine', args: '' } as never) as { text?: string }
  expect(r.text).toContain('Caffeine off')
  expect(calls).toEqual([['status', '42'], ['off', '42']])
})

test('/caffeinate turns a session that is off on', async ($, on) => {
  const calls = shell(on, 'off')
  const r = await $.command.run({ command: 'caffeinate', args: '' } as never) as { text?: string }
  expect(r.text).toContain('Caffeine on')
  expect(calls).toEqual([['status', '42'], ['on', '42']])
})

test('says so when the Claude process is not found', async ($, on) => {
  const calls = shell(on, 'off', { pid: '' })
  const r = await $.command.run({ command: 'caffeine', args: '' } as never) as { text?: string }
  expect(r.text).toContain('could not find')
  expect(calls).toEqual([])
})

test('a session whose file appears late is marked when Claude starts working, once', async ($, on) => {
  const answers = { pid: '' }
  const calls = shell(on, 'off', answers)
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  await $.session.start({ cwd: '/tmp', surface: 'terminal', isInteractive: true } as never)
  await settled()
  expect(calls).toEqual([])
  answers.pid = '42'
  await $.turn.start({ turnId: 'a', text: 'hi' } as never)
  await settled()
  await $.turn.start({ turnId: 'b', text: 'again' } as never)
  await settled()
  expect(calls).toEqual([['auto', '42']])
})
