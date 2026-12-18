const test = require("node:test");
const assert = require("node:assert");
const { wantedRequest, titleRequest, describeItem, sign } = require("../lib/relay");

const key = "k".repeat(64);

test("requests are signed over the channel, the title and the time", () => {
  const w = wantedRequest("chan", key, 1_000_000);
  assert.ok(w.url.endsWith("/evey/v2/channels/chan/wanted?ts=1000"));
  assert.strictEqual(w.headers["X-Zelefin-Signature"], sign(key, "wanted", "chan", "1000"));
  const t = titleRequest("chan", key, "item1", "Dune", "movie", 1_000_000);
  const url = new URL(t.url);
  assert.strictEqual(url.searchParams.get("t"), "Dune");
  assert.strictEqual(t.headers["X-Zelefin-Signature"], sign(key, "title", "chan", "item1", "Dune", "movie", "1000"));
});

test("an episode is named with its series, a movie by its title", async () => {
  const items = {
    ep: { id: "ep", type: "episode", title: "Pilot", parent_id: "s1" },
    s1: { id: "s1", type: "season", title: "Season 1", parent_id: "show" },
    show: { id: "show", type: "series", title: "Lost" },
    mov: { id: "mov", type: "movie", title: "Dune" },
  };
  const lookup = async (id) => items[id] || null;
  assert.deepStrictEqual(await describeItem(lookup, "ep"), { title: "Lost \u2013 Pilot", type: "episode" });
  assert.deepStrictEqual(await describeItem(lookup, "mov"), { title: "Dune", type: "movie" });
  assert.strictEqual(await describeItem(lookup, "missing"), null);
});
