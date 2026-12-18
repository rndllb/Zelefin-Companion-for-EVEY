// The document Evey draws (and the Zelefin apps read) for the plugin's two slots.
const { makeTicket } = require("./ticket");

const ADMIN_SLOT = "admin.plugin.config";
const USER_SLOT = "settings.user.appearance";

function buildDocument(request, config, now = Date.now()) {
  const slot = request.slot;
  if (slot !== ADMIN_SLOT && slot !== USER_SLOT) {
    return { version: 1, nodes: [] };
  }
  const admin = slot === ADMIN_SLOT;
  const user = request.user || {};
  const ready = Boolean(config.channelId && config.ticketKey);
  const pairs = [{ k: "zelefin.state", v: ready ? "ready" : "unconfigured", tone: ready ? "ok" : "warn" }];
  if (ready && user.id) {
    const ticket = makeTicket({ channelId: config.channelId, ticketKey: config.ticketKey, userId: user.id, profileId: user.profile_id, admin, now });
    if (ticket) {
      pairs.push({ k: "zelefin.channel", v: config.channelId, tone: "muted" });
      pairs.push({ k: "zelefin.ticket", v: ticket, tone: "muted" });
    }
  }
  const intro = ready
    ? "Alerts for new titles and requests reach your phone when the Zelefin app is closed. Turn them on in Zelefin: Settings > Notifications."
    : admin
      ? "Open Zelefin on your phone, go to Settings > Notifications and turn on Alerts When Zelefin Is Closed. It sets this plugin up for everyone on the server."
      : "Your administrator has not turned on server alerts yet.";
  return {
    version: 1,
    layout: "stack",
    refresh: 0,
    nodes: [
      {
        type: "panel",
        title: "Zelefin Companion for EVEY",
        subtitle: "",
        children: [
          { type: "text", value: intro, tone: "default", size: "md" },
          { type: "kv", pairs },
        ],
      },
    ],
  };
}

module.exports = { buildDocument, ADMIN_SLOT, USER_SLOT };
