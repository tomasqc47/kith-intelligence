#!/bin/sh
# Vercel install step for the reporting app.
# Generates the Prisma clients and ensures the Linux query engine is placed
# where the bundled @meridian/reporting client looks for it at runtime
# (apps/reporting/src/generated/client — cwd-relative inside the function).
set -e

# Vercel runs the install command from the project Root Directory (apps/reporting),
# so cd to the repo root (this script lives in <repo>/scripts).
cd "$(dirname "$0")/.."

pnpm --filter=@meridian/db db:generate
pnpm --filter=@meridian/reporting db:generate

mkdir -p apps/reporting/src/generated/client
echo "RHEL_ENGINES_FOUND:"
find packages node_modules -name 'libquery_engine-rhel*.so.node' 2>/dev/null -print -exec cp -f {} apps/reporting/src/generated/client/ \;
echo "TARGET_DIR_CONTENTS:"
ls -la apps/reporting/src/generated/client/
