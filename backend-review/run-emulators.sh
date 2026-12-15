#!/usr/bin/env bash
# Disposable Firebase suite. Never source credentials or use the production project.
set -euo pipefail
cd "$(dirname "$0")"
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
unset FIREBASE_TOKEN GOOGLE_APPLICATION_CREDENTIALS FIREBASE_CONFIG
export GCLOUD_PROJECT=demo-cage GOOGLE_CLOUD_PROJECT=demo-cage
export XDG_CONFIG_HOME="$work/config"
mkdir "$work/functions"
cp recovery.cjs stability.cjs catalog.cjs "$work/functions/"
cp integration.cjs "$work/"
node -e 'process.stdout.write(JSON.stringify(require("./emulator.cjs").fixture()))' > "$work/rules.json"
cd "$work"
cat >firebase.json <<'JSON'
{
  "functions":{"source":"functions"},
  "database":{"rules":"rules.json"},
  "emulators":{
    "ui":{"enabled":false},
    "database":{"host":"127.0.0.1","port":9100},
    "functions":{"host":"127.0.0.1","port":5001},
    "auth":{"host":"127.0.0.1","port":9099}
  }
}
JSON
cat >functions/package.json <<'JSON'
{"name":"demo-cage-only","private":true,"engines":{"node":"22"},"dependencies":{"firebase-admin":"13.5.0","firebase-functions":"6.6.0"}}
JSON
cat >functions/index.js <<'JS'
const {onCall}=require('firebase-functions/v2/https');
const {initializeApp}=require('firebase-admin/app');
const {getDatabase}=require('firebase-admin/database');
const {createStability}=require('./stability.cjs');
const {catalog}=require('./catalog.cjs');
const app=initializeApp({projectId:'demo-cage',databaseURL:'https://demo-cage-default-rtdb.firebaseio.com'});
exports.cageRecovery=onCall({region:'us-central1'},async request=>{
  if(process.env.FUNCTIONS_EMULATOR!=='true' ||
     process.env.FIREBASE_DATABASE_EMULATOR_HOST!=='127.0.0.1:9100') throw Error('Emulators only');
  return createStability({database:getDatabase(app),...catalog(['A','B','C','City of Angels'])})(request);
});
JS
npm install --prefix functions --no-fund --no-audit --ignore-scripts
mkdir cli
echo '{"private":true,"dependencies":{"firebase-tools":"14.22.0"},"overrides":{"netmask":"2.0.2"}}' > cli/package.json
npm install --prefix cli --no-fund --no-audit --ignore-scripts
cli/node_modules/.bin/firebase emulators:exec --project demo-cage --only auth,database,functions 'node --test integration.cjs'
