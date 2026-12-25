#!/usr/bin/env bash
# Every check a push must pass, in one command: CI runs this file (.github/workflows/ci.yml), and so can you.
#
#   dev/ci.sh        # needs `orca` and node 22 or newer
#
# A test that skips itself still leaves the suite green, so this fails on any skip. The model runs (dev/model-runs.mjs) are not here:
# they need a signed-in Claude Code and use its account.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

log=$(mktemp)
trap 'rm -f "$log"' EXIT

echo "== orca-plugin.json matches src/"
node dev/build.mjs --check

echo "== orca plugin validate"
orca plugin validate .

echo "== orca plugin test"
orca plugin test . 2>&1 | tee "$log"

echo "== skipped tests"
if grep -E '# SKIP' "$log"; then
  echo "FAILED: these tests must run, not skip" >&2
  exit 1
fi
echo "none"

echo "== orca plugin check"
orca plugin check .

echo "== all checks passed"
