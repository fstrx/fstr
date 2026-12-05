#!/bin/bash
# WEBKIT-002 reproduction — cross-origin OPFS access via forged FileSystemHandleIdentifier
#
# RUN THIS ON THE MACBOOK (not over ssh on the Linux box). It builds WebKit twice
# and runs one TestWebKitAPI regression test; it does not touch the read-only
# audit mirrors on the Linux host. Nothing here is a weaponized exploit: it is the
# upstream regression test that Apple shipped with the fix, run against the
# unfixed revision to show the missing authorization check, then against the fix.
#
# What it demonstrates:
#   A "victim" page at https://good.example/ creates an OPFS file and, by listing
#   its own directory, causes a NetworkStorageManager_GetHandleNames IPC carrying a
#   FileSystemHandleIdentifier. A separate "attacker" page at https://bad.example/
#   (a DIFFERENT origin in a DIFFERENT WebContent process) takes that identifier and
#   sends the same IPC straight to the Networking process. If the directory listing
#   comes back, one origin read another origin's private file system.
#
#   - Unfixed revision  -> test prints FAIL:access-granted  (BUG REPRODUCED)
#   - Fixed revision     -> test prints PASS:access-denied    (fix confirmed)
#
# Boundaries: the test only ever touches storage it created itself, in a throwaway
# data store under a temp dir. No persistence, no privilege escalation, no real
# target. Builds are large (tens of GB, ~1-2h each on first build).
#
set -euo pipefail

TEST='IPCTestingAPI.FileSystemForgedHandleIdentifierRejected'
TEST_FILE='Tools/TestWebKitAPI/Tests/WebKit/WKWebView/IPCTestingAPI.mm'
VULN='df95fbb390cb4d73277d3c40251d322473385b84'   # parent of the FileSystem fix (unfixed)
FIXED='07d83d0d699eedc4e80908d99470a5fca06acdc8'   # "Validate connection access to FileSystem storage ..."

WK_DIR="${WK_DIR:-$HOME/webkit-webkit}"           # set WK_DIR to reuse an existing checkout
CONFIG='--debug'                                   # Debug => ENABLE(IPC_TESTING_API) is on automatically

usage() {
  cat <<EOF
Usage: WK_DIR=<path> $0 [--go] [--fixed-only|--vuln-only]

  (no args)     dry run: print exactly what would happen, build nothing
  --go          actually clone/checkout, build, and run
  --vuln-only   only the unfixed revision (one build) — fastest confirmation
  --fixed-only  only the fixed revision (one build) — shows the fix passes
  --go alone    runs both (before/after)

Env:
  WK_DIR   WebKit checkout to use/create (default ~/webkit-webkit).
           Created with a git --depth=2 fetch of the two needed commits only
           (~one source tree, NOT WebKit's full ~20 GB history).
EOF
}

MODE='both'; GO=0
for a in "$@"; do case "$a" in
  --go) GO=1;; --vuln-only) MODE='vuln'; GO=1;; --fixed-only) MODE='fixed'; GO=1;;
  -h|--help) usage; exit 0;; *) echo "unknown arg: $a"; usage; exit 2;;
esac; done

say() { printf '\n\033[1m== %s\033[0m\n' "$*"; }

ensure_checkout() {
  if [ -d "$WK_DIR/.git" ]; then return; fi
  # We need exactly two commits, and they are adjacent: $FIXED's parent IS $VULN.
  # So a depth-2 fetch of $FIXED brings BOTH, with none of WebKit's ~20 GB of history.
  say "Fetching ONLY the two needed commits into $WK_DIR (git --depth=2, no history)"
  if [ "$GO" = 1 ]; then
    git init -q "$WK_DIR"
    git -C "$WK_DIR" remote add origin https://github.com/WebKit/WebKit.git 2>/dev/null || true
    git -C "$WK_DIR" fetch --depth=2 origin "$FIXED"
    git -C "$WK_DIR" checkout -q --detach "$FIXED"
  fi
}

run_at() { # <rev> <overlay-test-from-fixed?> <expect>
  local rev="$1" overlay="$2" expect="$3"
  say "Checking out $rev"
  if [ "$GO" = 1 ]; then
    git -C "$WK_DIR" checkout -q --detach "$rev"
    git -C "$WK_DIR" clean -qfd "$(dirname "$TEST_FILE")" || true
    if [ "$overlay" = 1 ]; then
      say "Overlaying ONLY the regression test (not the NetworkProcess fix) from $FIXED"
      git -C "$WK_DIR" checkout -q "$FIXED" -- "$TEST_FILE"
    fi
  fi
  say "Build:  Tools/Scripts/build-webkit $CONFIG   &&   Tools/Scripts/build-api-tests $CONFIG"
  say "Run:    Tools/Scripts/run-api-tests $CONFIG $TEST"
  say "Expect: $expect"
  if [ "$GO" = 1 ]; then
    ( cd "$WK_DIR" && Tools/Scripts/build-webkit $CONFIG && Tools/Scripts/build-api-tests $CONFIG \
        && Tools/Scripts/run-api-tests $CONFIG "$TEST" ) \
      && echo ">>> run-api-tests reported PASS for $rev" \
      || echo ">>> run-api-tests reported FAIL for $rev  (for the unfixed rev this is the BUG: look for 'FAIL:access-granted')"
  fi
}

[ "$GO" = 0 ] && { usage; echo; say "DRY RUN — re-run with --go to build."; }

ensure_checkout
case "$MODE" in
  vuln)  run_at "$VULN"  1 "run-api-tests FAILS; alert text 'FAIL:access-granted' == cross-origin read succeeded (BUG)";;
  fixed) run_at "$FIXED" 0 "run-api-tests PASSES; alert text 'PASS:access-denied'";;
  both)
    run_at "$VULN"  1 "FAILS -> 'FAIL:access-granted' (BUG REPRODUCED on the unfixed revision)"
    run_at "$FIXED" 0 "PASSES -> 'PASS:access-denied' (fix confirmed)";;
esac

say "Done. Paste the two 'run-api-tests reported ...' lines (and any 'FAIL:'/'PASS:' alert text) back to the audit."
