#!/bin/sh
# caffeine.sh on|auto|off|status|end <claude-pid>   |   caffeine.sh watch
# auto = default-on at session start, unless the user turned this session off.
# Keeps the Mac awake (one `caffeinate -i`) while any "important" Claude session is busy.
D="$HOME/.claude/caffeine"; S="$HOME/.claude/sessions"; GRACE=${CAFFEINE_GRACE:-90}
mkdir -p "$D/important" "$D/optout"
watcher_alive() { [ -f "$D/watcher.pid" ] && kill -0 "$(cat "$D/watcher.pid")" 2>/dev/null; }
mark_on() { : > "$D/important/$1"
  watcher_alive || { nohup sh "$0" watch >/dev/null 2>&1 </dev/null & }; }
case "$1" in
  on)  rm -f "$D/optout/$2"; mark_on "$2" ;;
  auto)
       for f in "$D"/optout/*; do [ -e "$f" ] && ! kill -0 "${f##*/}" 2>/dev/null && rm -f "$f"; done
       [ -f "$D/optout/$2" ] || mark_on "$2" ;;
  off) rm -f "$D/important/$2"; : > "$D/optout/$2" ;;
  end) rm -f "$D/important/$2" "$D/optout/$2" ;;
  status) [ -f "$D/important/$2" ] && echo on || echo off ;;
  watch)
    watcher_alive && exit 0
    echo $$ > "$D/watcher.pid"; cp=""; last=0
    trap '[ -n "$cp" ] && kill "$cp" 2>/dev/null; rm -f "$D/watcher.pid"' EXIT INT TERM
    while :; do
      busy=0; n=0
      for f in "$D"/important/*; do
        [ -e "$f" ] || continue; pid=${f##*/}
        kill -0 "$pid" 2>/dev/null || { rm -f "$f"; continue; }
        n=$((n+1))
        grep -q '"status" *: *"busy"' "$S/$pid.json" 2>/dev/null && busy=1
      done
      [ "$n" -eq 0 ] && exit 0
      now=$(date +%s)
      [ $busy -eq 1 ] && last=$now
      if [ $busy -eq 1 ] || [ $((now-last)) -lt "$GRACE" ]; then
        { [ -n "$cp" ] && kill -0 "$cp" 2>/dev/null; } || { caffeinate -i -w $$ & cp=$!; }
      elif [ -n "$cp" ]; then kill "$cp" 2>/dev/null; cp=""; fi
      sleep 5
    done ;;
esac
