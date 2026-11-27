#!/usr/bin/env bash
# =============================================================================
#  Homunculus firmware — host compile check (no toolchain, no hardware)
#
#  Syntax-checks every src/*.cpp against the mock Arduino headers in
#  test/mocks with:
#
#      g++ -std=c++17 -fsyntax-only -Wall -Wextra -I test/mocks -I include src/*.cpp
#
#  Exits nonzero on ANY compiler error — or on ANY warning, even though the
#  compiler itself would exit 0 for warnings.
#
#  Usage:  cd test && bash compile_check.sh     (or: bash test/compile_check.sh)
# =============================================================================

set -u

cd "$(dirname "$0")/.."     # → firmware/

if ! command -v g++ >/dev/null 2>&1; then
  echo "compile_check.sh: g++ not found on PATH" >&2
  exit 1
fi

SRCS="src/*.cpp"
echo "\$ g++ -std=c++17 -fsyntax-only -Wall -Wextra -I test/mocks -I include $SRCS"

OUTPUT="$(g++ -std=c++17 -fsyntax-only -Wall -Wextra -I test/mocks -I include $SRCS 2>&1)"
STATUS=$?

if [ -n "$OUTPUT" ]; then
  printf '%s\n' "$OUTPUT"
fi

if [ "$STATUS" -ne 0 ]; then
  echo "compile_check.sh: FAIL (g++ exited $STATUS)"
  exit "$STATUS"
fi

if printf '%s\n' "$OUTPUT" | grep -q 'warning:'; then
  echo "compile_check.sh: FAIL (compiler emitted warnings)"
  exit 1
fi

echo "compile_check.sh: PASS (0 errors, 0 warnings)"
exit 0
