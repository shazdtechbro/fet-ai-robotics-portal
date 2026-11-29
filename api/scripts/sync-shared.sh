#!/usr/bin/env bash
# Copies the pure modules shared between the web app and the API.
# The API uses NodeNext ESM, so relative imports need ".js": both `from "./x"` and `import("./x")` are rewritten.
set -euo pipefail
cd "$(dirname "$0")/../.."
for f in personalize message-library checkin-email weekly-email schemas types; do
  sed -E \
    -e 's#from "\./([a-z-]+)";#from "./\1.js";#' \
    -e 's#import\("\./([a-z-]+)"\)#import("./\1.js")#g' \
    "web/src/lib/$f.ts" > "api/src/$f.ts"
done
echo "shared modules synced"
