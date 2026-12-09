#!/usr/bin/env bash
# Refuses to let a backup leave the runner unless it is GPG-encrypted.
# Usage: scripts/backup/encrypt-check.sh <file.gpg>
set -euo pipefail

f="${1:?usage: encrypt-check.sh <file>}"
kind="$(file -b "$f")"
case "$kind" in
  *"PGP symmetric key encrypted data"* | *"GPG symmetrically encrypted data"*) ;;
  *)
    echo "encrypt-check: $f is not GPG-encrypted ($kind)" >&2
    exit 1
    ;;
esac

# Belt and braces: no readable SQL may survive, compressed or not.
if zgrep -q 'CREATE TABLE' "$f" 2>/dev/null; then
  echo "encrypt-check: $f contains plaintext SQL" >&2
  exit 1
fi
echo "encrypt-check: ok ($kind)"
