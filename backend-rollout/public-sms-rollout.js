"use strict";

const DAY = 24 * 60 * 60 * 1000;
const config = {
  verification: "CAGE_SMS_PUBLIC_VERIFY_DAILY_LIMIT",
  notification: "CAGE_SMS_PUBLIC_SEND_DAILY_LIMIT"
};

function dailyLimit(kind, env = process.env) {
  const value = Number(env[config[kind]]);
  return Number.isSafeInteger(value) && value > 0 ? value : 0;
}

function publicRegistrationAllowed(request, env = process.env) {
  return env.CAGE_SMS_PUBLIC_ENABLED === "true" &&
    dailyLimit("verification", env) > 0 &&
    dailyLimit("notification", env) > 0 &&
    Boolean(request.auth?.uid && request.app?.appId);
}

function publicNotificationsAllowed(type, env = process.env) {
  return env.CAGE_SMS_PUBLIC_ENABLED === "true" &&
    dailyLimit("verification", env) > 0 &&
    dailyLimit("notification", env) > 0 &&
    ["turn", "challenge", "skip"].includes(type);
}

// An administrator-only Firebase transaction shares a daily limit across
// instances. Failed transport attempts still count against the budget.
async function reservePublicSms(database, kind, env = process.env, now = Date.now()) {
  if (env.CAGE_SMS_PUBLIC_ENABLED !== "true") return true;
  const limit = dailyLimit(kind, env);
  if (!limit || !config[kind]) return false;
  const day = Math.floor(now / DAY);
  const result = await database.ref("privateSmsPublicUsage/" + kind + "/" + day).transaction(current => {
    const count = current == null ? 0 : current;
    if (!Number.isSafeInteger(count) || count < 0 || count >= limit) return;
    return count + 1;
  }, undefined, false);
  return result.committed === true;
}

module.exports = { dailyLimit, publicRegistrationAllowed, publicNotificationsAllowed, reservePublicSms };

