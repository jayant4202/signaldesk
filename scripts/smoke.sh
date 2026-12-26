#!/usr/bin/env bash
# Live checks for a deployed SignalDesk. Safe to run at any time: it sends one harmless usage event.
# Usage: bash scripts/smoke.sh <base-url>     SITE_HOST=<host> also checks the certificate.
set -uo pipefail
base="${1:?Give the site address}"; base="${base%/}"; pass=0; fail=0
cd "$(dirname "$0")/../public" || exit 1
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
ok() { pass=$((pass + 1)); echo "ok   $1"; }
bad() { fail=$((fail + 1)); echo "FAIL $1"; [[ -n "${GITHUB_ACTIONS:-}" ]] && echo "::error title=Smoke test::$1"; return 0; }
code() { curl -sS --max-time 20 -o /dev/null -w '%{http_code}' "$@" 2>/dev/null; }
status() { local want=$1 name=$2 got; shift 2; got=$(code "$@"); [[ "$got" == "$want" ]] && ok "$name -> $want" || bad "$name: expected $want, got $got"; }

curl -sS --max-time 20 "$base/api/health" > "$tmp/health"
grep -q '"status":"ok"' "$tmp/health" && ok "health" || bad "health: $(head -c 200 "$tmp/health")"
if [[ -n "${GITHUB_ACTIONS:-}" ]]; then grep -qE '"commit":"[0-9a-f]{7,40}"' "$tmp/health" && ok "commit reported" || bad "no commit in health"; fi

while read -r file; do
  path="${file#./}"; [[ "$path" == index.html ]] && path=""
  if curl -sSf --compressed --max-time 20 "$base/$path" 2>/dev/null | cmp -s - "$file"; then ok "/$path matches"; else bad "/$path differs or is missing"; fi
done < <(find . -type f ! -name 404.html ! -name .DS_Store | sort)

curl -sSI --max-time 20 "$base/" | tr -d '\r' > "$tmp/headers"
for want in "content-security-policy: default-src 'none'" "strict-transport-security: max-age=63072000" "x-content-type-options: nosniff" "referrer-policy: strict-origin" "cross-origin-opener-policy: same-origin" "x-trace-id: "; do
  grep -qi "^$want" "$tmp/headers" && ok "header ${want%%:*}" || bad "header ${want%%:*}"
done
grep -qi '^set-cookie' "$tmp/headers" && bad "sets a cookie" || ok "no cookie"

for p in /.env /.git/HEAD /wp-login.php /api/nope; do status 404 "GET $p" "$base$p"; done
json=(-X POST -H 'content-type: application/json')
status 204 "usage event" "${json[@]}" --data '{"events":[{"name":"landing_view"}]}' "$base/api/events"
status 403 "event from another site" "${json[@]}" -H 'origin: https://evil.example' --data '{"events":[]}' "$base/api/events"
status 415 "wrong content type" -X POST -H 'content-type: text/plain' --data x "$base/api/events"

if [[ -n "${SITE_HOST:-}" ]]; then
  if echo | openssl s_client -servername "$SITE_HOST" -connect "$SITE_HOST:443" 2>/dev/null | openssl x509 -noout -checkend 1209600 >/dev/null 2>&1; then ok "certificate good for 14 days"; else bad "certificate missing or expiring"; fi
fi
echo "$pass passed, $fail failed"
[[ "$fail" -eq 0 ]]
