// A ticket is the plugin's statement to the Zelefin relay: "Evey says this viewer is user U of channel C".
//   z1.<base64url JSON {c, u, p, a, e, n}>.<base64url HMAC-SHA256 over "z1.<payload>">
// c channel id, u Evey user id, p profile id, a 1 when drawn on an administration surface (Evey answers that
// slot to administrators only), e expiry (unix seconds), n a random nonce (the relay accepts each once).
// The key is the channel's ticket key, known to this plugin and the relay and nowhere else.
const crypto = require("node:crypto");

const LIFETIME_SECONDS = 10 * 60;

function makeTicket({ channelId, ticketKey, userId, profileId, admin, now = Date.now() }) {
  if (!channelId || !/^[0-9a-f]{64}$/.test(ticketKey || "") || !userId) {
    return null;
  }
  const payload = Buffer.from(
    JSON.stringify({
      c: channelId,
      u: String(userId).slice(0, 80),
      p: String(profileId || "").slice(0, 80),
      a: admin ? 1 : 0,
      e: Math.floor(now / 1000) + LIFETIME_SECONDS,
      n: crypto.randomBytes(12).toString("base64url"),
    }),
  ).toString("base64url");
  const mac = crypto.createHmac("sha256", ticketKey).update(`z1.${payload}`).digest("base64url");
  return `z1.${payload}.${mac}`;
}

module.exports = { makeTicket, LIFETIME_SECONDS };
