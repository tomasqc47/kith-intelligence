#!/usr/bin/env bash
set -euo pipefail

NEW_BRAND="Meridian"
NEW_BRAND_LOWER="meridian"
NEW_BRAND_UPPER="MERIDIAN"
NEW_ASSISTANT="ARIA"

# Only tracked files, respecting .gitignore — this automatically excludes
# .env.local, node_modules, .next, dist, etc. without a manual list.
# Explicitly also excludes lockfiles, which should be regenerated instead.
FILES=$(git ls-files | grep -vE '(package-lock\.json|pnpm-lock\.yaml)$' | xargs grep -il "kith" 2>/dev/null || true)

echo "== Tracked files containing 'kith' (excluding lockfiles) =="
echo "$FILES"
echo ""
read -p "Review the list above. Proceed with replacement? (y/N) " confirm
if [[ "$confirm" != "y" ]]; then
  echo "Aborted, no changes made."
  exit 0
fi

for f in $FILES; do
  sed -i '' \
    -e "s/Kith Intelligence/${NEW_BRAND} Intelligence/g" \
    -e "s/Kith/${NEW_BRAND}/g" \
    -e "s/kith_auth/${NEW_BRAND_LOWER}_auth/g" \
    -e "s/@kith\//@${NEW_BRAND_LOWER}\//g" \
    -e "s/kith/${NEW_BRAND_LOWER}/g" \
    -e "s/KITH/${NEW_BRAND_UPPER}/g" \
    -e "s/KATI/${NEW_ASSISTANT}/g" \
    "$f"
done

echo "Done with content replacement."
echo ""
echo "Now rename the logo file manually, e.g.:"
echo "  git mv 'apps/reporting/app/(platform)/components/kithLogo.tsx' 'apps/reporting/app/(platform)/components/${NEW_BRAND_LOWER}Logo.tsx'"
echo ""
echo "Then grep for any remaining reference to the old filename:"
echo "  git grep -n 'kithLogo'"
