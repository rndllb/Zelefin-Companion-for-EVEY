// The plugin's side of the relay's name lookup. Every request is signed with the channel's ticket key and a
// timestamp, so the relay knows it is this server's plugin asking or answering.
const crypto = require("node:crypto");

const BASE = "https://push.zelefin.app";

function sign(ticketKey, ...parts) {
  return crypto.createHmac("sha256", ticketKey).update(parts.join(".")).digest("hex");
}

/** The long poll: which item ids does the relay want titles for? */
function wantedRequest(channelId, ticketKey, now = Date.now()) {
  const ts = String(Math.floor(now / 1000));
  return {
    url: `${BASE}/evey/v2/channels/${encodeURIComponent(channelId)}/wanted?ts=${ts}`,
    headers: { "X-Zelefin-Signature": sign(ticketKey, "wanted", channelId, ts) },
  };
}

/** The answer: one item's title and type. */
function titleRequest(channelId, ticketKey, itemId, title, type, now = Date.now()) {
  const ts = String(Math.floor(now / 1000));
  const t = String(title).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 160);
  const y = String(type || "").slice(0, 24);
  const query = new URLSearchParams({ i: itemId, t, y, ts }).toString();
  return {
    url: `${BASE}/evey/v2/channels/${encodeURIComponent(channelId)}/title?${query}`,
    headers: { "X-Zelefin-Signature": sign(ticketKey, "title", channelId, itemId, t, y, ts) },
  };
}

/** "Series – Episode" for an episode, the plain title otherwise. [lookup] reads one media item by id. */
async function describeItem(lookup, itemId) {
  const item = await lookup(itemId);
  if (!item || !item.title) {
    return null;
  }
  if (item.type !== "episode") {
    return { title: item.title, type: item.type };
  }
  let parent = item.parent_id ? await lookup(item.parent_id) : null;
  if (parent && parent.type === "season" && parent.parent_id) {
    parent = await lookup(parent.parent_id);
  }
  const series = parent && parent.type === "series" ? parent.title : "";
  return { title: series ? `${series} \u2013 ${item.title}` : item.title, type: "episode" };
}

module.exports = { wantedRequest, titleRequest, describeItem, sign };
