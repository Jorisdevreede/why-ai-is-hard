#!/usr/bin/env bash
# Probes the live database rules over REST. Writes to room ZZTEST1; remove it afterwards with
#   npx firebase-tools database:remove /rooms/ZZTEST1 --project <project> --force
set -u
DB="${1:?usage: test/rules.sh https://<db>.firebasedatabase.app}"
R="$DB/rooms/ZZTEST1"
pass=0; fail=0
expect() { # name expected-code actual-code
  if [ "$2" = "$3" ]; then pass=$((pass+1)); echo "ok   $1 ($3)"; else fail=$((fail+1)); echo "FAIL $1: expected $2, got $3"; fi
}
code() { curl -s -o /tmp/wah-rules-body -w '%{http_code}' "$@"; }

expect "valid answer is accepted" 200 "$(code -X POST "$R/responses.json" -d '{"q":"short","d":"abc","a":"{}","n":"Test","ts":{".sv":"timestamp"}}')"
id=$(python3 -c 'import json;print(json.load(open("/tmp/wah-rules-body"))["name"])')
expect "anonymous answer is accepted" 200 "$(code -X POST "$R/responses.json" -d '{"q":"large","d":"abc","a":"{\"l1\":\"a\"}","ts":{".sv":"timestamp"}}')"
expect "room answers are readable" 200 "$(code "$R/responses.json")"
expect "an answer cannot be overwritten" 401 "$(code -X PUT "$R/responses/$id.json" -d '{"q":"short","d":"x","a":"{}","ts":{".sv":"timestamp"}}')"
expect "an answer cannot be deleted" 401 "$(code -X DELETE "$R/responses/$id.json")"
expect "unknown fields are refused" 401 "$(code -X POST "$R/responses.json" -d '{"q":"short","d":"abc","a":"{}","x":1,"ts":{".sv":"timestamp"}}')"
expect "unknown quiz is refused" 401 "$(code -X POST "$R/responses.json" -d '{"q":"huge","d":"abc","a":"{}","ts":{".sv":"timestamp"}}')"
expect "client-made timestamp is refused" 401 "$(code -X POST "$R/responses.json" -d '{"q":"short","d":"abc","a":"{}","ts":1}')"
expect "name over 40 chars is refused" 401 "$(code -X POST "$R/responses.json" -d "{\"q\":\"short\",\"d\":\"abc\",\"a\":\"{}\",\"n\":\"$(printf 'x%.0s' {1..41})\",\"ts\":{\".sv\":\"timestamp\"}}")"
expect "answers over 6000 chars are refused" 401 "$(code -X POST "$R/responses.json" -d "{\"q\":\"short\",\"d\":\"abc\",\"a\":\"$(printf 'x%.0s' {1..6001})\",\"ts\":{\".sv\":\"timestamp\"}}")"
expect "lowercase room codes are refused" 401 "$(code -X POST "$DB/rooms/zztest/responses.json" -d '{"q":"short","d":"abc","a":"{}","ts":{".sv":"timestamp"}}')"
expect "the list of rooms is private" 401 "$(code "$DB/rooms.json")"
expect "the root is private" 401 "$(code "$DB/.json")"
expect "room meta can be created" 200 "$(code -X PUT "$R/meta.json" -d '{"q":"medium","ts":{".sv":"timestamp"}}')"
expect "room meta cannot be changed" 401 "$(code -X PUT "$R/meta.json" -d '{"q":"short","ts":{".sv":"timestamp"}}')"
expect "room meta is readable" 200 "$(code "$R/meta.json")"
cors=$(curl -s -D - -o /dev/null -H 'Origin: https://jorisdevreede.github.io' "$R/meta.json" | tr -d '\r' | grep -i '^access-control-allow-origin' | cut -d' ' -f2)
[ "$cors" = "*" ] && cors="https://jorisdevreede.github.io"
expect "browsers on GitHub Pages may read (CORS)" "https://jorisdevreede.github.io" "$cors"
echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
