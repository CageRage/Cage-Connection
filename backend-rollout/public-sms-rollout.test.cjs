const assert = require("node:assert/strict");
const { publicRegistrationAllowed, publicNotificationsAllowed, reservePublicSms } = require("./public-sms-rollout");

const enabled = {
  CAGE_SMS_PUBLIC_ENABLED: "true",
  CAGE_SMS_PUBLIC_VERIFY_DAILY_LIMIT: "2",
  CAGE_SMS_PUBLIC_SEND_DAILY_LIMIT: "3"
};
const request = { auth: { uid: "new-player" }, app: { appId: "attested-app" } };
assert.equal(publicRegistrationAllowed(request, enabled), true);
assert.equal(publicRegistrationAllowed({auth:request.auth}, enabled), false);
assert.equal(publicRegistrationAllowed({app:request.app}, enabled), false);
assert.equal(publicRegistrationAllowed(request, {}), false);
assert.equal(publicRegistrationAllowed(request, {...enabled,CAGE_SMS_PUBLIC_SEND_DAILY_LIMIT:""}), false);
for (const type of ["turn","challenge","skip"]) assert.equal(publicNotificationsAllowed(type,enabled),true);
assert.equal(publicNotificationsAllowed("marketing",enabled),false);
assert.equal(publicNotificationsAllowed("turn",{}),false);

const store = new Map();
const db = {ref(path) { return { async transaction(update) {
  const value = update(store.get(path));
  if (value === undefined) return {committed:false};
  store.set(path,value);
  return {committed:true};
} }; }};
async function main() {
  const attempts = await Promise.all(Array.from({length:10},()=>reservePublicSms(db,"verification",enabled,0)));
  assert.equal(attempts.filter(Boolean).length,2);
  const sends = await Promise.all(Array.from({length:10},()=>reservePublicSms(db,"notification",enabled,0)));
  assert.equal(sends.filter(Boolean).length,3);
  assert.equal(await reservePublicSms(db,"verification",enabled,86400000),true);
  assert.equal(await reservePublicSms(db,"notification",{...enabled,CAGE_SMS_PUBLIC_SEND_DAILY_LIMIT:""},0),false);
  assert.equal(await reservePublicSms(db,"notification",{},0),true);
  console.log("Public SMS rollout: attestation, eligibility, daily limits and disabled mode passed.");
}
main().catch(error=>{console.error(error);process.exitCode=1;});

