#!/usr/bin/env bash
# Fails unless the request answers exactly HTTP 200 (curl --fail lets 3xx pass,
# which would hide a misconfigured URL behind a redirect). Optionally requires a
# substring in the body.
# Usage: expect-200.sh <url> [<required body text>] [-- extra curl args...]
set -euo pipefail

url="${1:?usage: expect-200.sh <url> [body text] [-- curl args]}"
shift
want=""
if [ $# -gt 0 ] && [ "$1" != "--" ]; then want="$1"; shift; fi
if [ $# -gt 0 ] && [ "$1" = "--" ]; then shift; fi

body="$(mktemp)"
trap 'rm -f "$body"' EXIT
code="$(curl -sS -o "$body" -w '%{http_code}' "$@" "$url")"
echo "HTTP $code: $(head -c 300 "$body")"

if [ "$code" != "200" ]; then
  echo "expect-200: expected HTTP 200 from $url, got $code" >&2
  exit 1
fi
if [ -n "$want" ] && ! grep -qF -- "$want" "$body"; then
  echo "expect-200: body does not contain $want" >&2
  exit 1
fi
