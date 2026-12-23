# caffeine

A Claude Code mod that keeps your Mac awake while Claude works, and lets it sleep again afterwards.

- **On by default** in every interactive session. `/caffeine` (or `/caffeinate`) turns it off or back on for the current session.
- The Mac stays awake while at least one session is working or waiting on a tool. 90 seconds after the last one goes idle, normal sleep resumes.
- It uses macOS's own `caffeinate -i`: the screen can still turn off, no setting is changed, and closing the lid still puts the Mac to sleep.
- One small background process serves all sessions, and stops with the last of them.

## Requirements

macOS. Nothing else to install.

## Install

At the prompt of a terminal session:

```
/plugin install caffeine --marketplace Lucasbk38/claude-caffeine
```

From a shell: `claude plugin install caffeine --marketplace Lucasbk38/claude-caffeine`.

## How it works

`bin/caffeine.sh` reads the state Claude Code keeps for each running session in `~/.claude/sessions/` every 5 seconds. That file is not a documented interface: if a Claude Code update changes it, the Mac simply sleeps as usual. The mod's own files are in `~/.claude/caffeine/`. The delay is `CAFFEINE_GRACE`, in seconds.
