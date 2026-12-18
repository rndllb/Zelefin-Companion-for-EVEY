const test = require("node:test");
const assert = require("node:assert");
const crypto = require("node:crypto");
const { makeTicket } = require("../lib/ticket");
const { buildDocument } = require("../lib/surface");

const key = crypto.randomBytes(32).toString("hex");
const config = { channelId: "A".repeat(22), ticketKey: key };
const pairsOf = (doc) => doc.nodes[0].children[1].pairs;

test("a ticket verifies with the key and names the viewer", () => {
  const ticket = makeTicket({ ...config, userId: "usr-1", profileId: "prf-1", admin: false, now: 1_000_000 });
  const [v, payload, mac] = ticket.split(".");
  assert.strictEqual(v, "z1");
  const expected = crypto.createHmac("sha256", key).update(`z1.${payload}`).digest("base64url");
  assert.strictEqual(mac, expected);
  const body = JSON.parse(Buffer.from(payload, "base64url").toString());
  assert.deepStrictEqual([body.c, body.u, body.p, body.a, body.e], [config.channelId, "usr-1", "prf-1", 0, 1600]);
  assert.ok(body.n.length >= 16);
});

test("the administration slot makes administrator tickets, the profile slot never does", () => {
  const admin = pairsOf(buildDocument({ slot: "admin.plugin.config", user: { id: "u", profile_id: "p" } }, config)).find((p) => p.k === "zelefin.ticket");
  const user = pairsOf(buildDocument({ slot: "settings.user.appearance", user: { id: "u", profile_id: "p" } }, config)).find((p) => p.k === "zelefin.ticket");
  const flag = (t) => JSON.parse(Buffer.from(t.v.split(".")[1], "base64url").toString()).a;
  assert.strictEqual(flag(admin), 1);
  assert.strictEqual(flag(user), 0);
});

test("an unconfigured plugin or an anonymous request yields no ticket", () => {
  assert.ok(!pairsOf(buildDocument({ slot: "settings.user.appearance", user: { id: "u" } }, {})).some((p) => p.k === "zelefin.ticket"));
  assert.ok(!pairsOf(buildDocument({ slot: "settings.user.appearance" }, config)).some((p) => p.k === "zelefin.ticket"));
  assert.deepStrictEqual(pairsOf(buildDocument({ slot: "settings.user.appearance" }, {}))[0].v, "unconfigured");
});

test("other slots draw nothing; a bad key makes no ticket", () => {
  assert.deepStrictEqual(buildDocument({ slot: "home.section", user: { id: "u" } }, config).nodes, []);
  assert.strictEqual(makeTicket({ channelId: "x", ticketKey: "nothex", userId: "u" }), null);
});
