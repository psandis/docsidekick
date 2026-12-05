#!/bin/sh
# macOS: double click
cd "$(dirname "$0")" || exit 1
if command -v node >/dev/null 2>&1; then
  node tools/start.js "$@"
  status=$?
else
  # Without Node there is nothing that could read the settings, so this text is here
  echo "docsidekick needs Node.js 22.12 or newer: https://nodejs.org"
  status=1
fi
if [ "$status" -ne 0 ] && [ -t 0 ]; then
  printf "Press Enter to close."
  read -r _
fi
exit "$status"
