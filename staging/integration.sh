#!/bin/sh
set -eu
node staging/cache_check.cjs
game=6c3f886a51f99391285a036683d811e60ce94dba
host=1e351d268f9861a89a130921d5eb36b13f83640c
scratch=$(mktemp -d)
trap 'python -c "import shutil,sys; shutil.rmtree(sys.argv[1])" "$scratch"' EXIT
git archive "$game" games-api preview-500/launch-candidate preview-500/free-tree-progression.js platform-preview/guest-policy-v1.js platform-preview/checkout-consent-v1.js platform-preview/avatar-picker-v1.js platform-preview/avatars platform-preview/privacy.html platform-preview/upgrade-message.css platform-preview/welcome.css > "$scratch/source.tar"
tar xf "$scratch/source.tar" -C "$scratch"
git show 7fc1481ecc03dc24a0ea3f4934ad2776d9caaf81:tidy-manor-development/enchanted-kitchen.png > "$scratch/kitchen.png"
git show "$game:platform-preview/terms.html" > "$scratch/platform-preview/terms.html"
python staging/prepare.py "$scratch"
git -C "$scratch" apply --unidiff-zero "$PWD/staging/accounts.patch"
git -C "$scratch" apply --unidiff-zero "$PWD/staging/commerce.patch"
git -C ../lumea-prototype show "$host:backend/app/mystic_hosting.py" > "$scratch/mystic_hosting.py"
export PYTHONPATH="$scratch:$scratch/games-api:${PYTHONPATH:-}"
mkdir -p "$scratch/hosting/app"
cp "$scratch/mystic_hosting.py" "$scratch/hosting/app/"
touch "$scratch/hosting/app/__init__.py"
git -C ../lumea-prototype show "$host:backend/app/mystic_stage.py" > "$scratch/hosting/app/mystic_stage.py"
git -C ../lumea-prototype show "$host:backend/tests/test_mystic_hosting.py" > "$scratch/hosting/test_hosts.py"
PYTHONPATH="$scratch/hosting:$PYTHONPATH" python -m pytest -q "$scratch/hosting/test_hosts.py" -k "exact_hosts or disabled_and_incomplete or invalid_gate or dedicated_mail_allowlist"
export STAGE2_COOKIE_CHECK=1
sh staging/check_pg.sh
