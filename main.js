// The plugin's backend. It answers one question for the Zelefin apps: "which Evey user is looking at this
// screen?" Evey asks the plugin to draw a slot and names the viewer (permission api.user); the plugin answers
// with a short-lived signed ticket the app hands to the Zelefin relay. See lib/ticket.js.
const grpc = require("@grpc/grpc-js");
const protoLoader = require("@grpc/proto-loader");
const path = require("path");
const { buildDocument } = require("./lib/surface");
const { wantedRequest, titleRequest, describeItem } = require("./lib/relay");

const PLUGIN_SOCK = process.env.EVEY_PLUGIN_SOCK;
const HOST_SOCK = process.env.EVEY_HOST_SOCK;

const pkgDef = protoLoader.loadSync(path.join(__dirname, "plugin_api.proto"), {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});
const proto = grpc.loadPackageDefinition(pkgDef).plugin.v1;
const host = new proto.HostService(`unix://${HOST_SOCK}`, grpc.credentials.createInsecure());

const log = (level, message) => host.Log({ level, message, fields: {} }, () => {});
const getConfig = (key) =>
  new Promise((resolve) => host.GetConfig({ key }, (err, res) => resolve(!err && res && res.found ? res.value : "")));

function readPayload(event) {
  try {
    const value = JSON.parse(event.payload_json || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

const call = (method, request) => new Promise((resolve, reject) => host[method](request, (err, res) => (err ? reject(err) : resolve(res))));
const fetchRelay = ({ url, headers }) => call("Fetch", { url, method: "GET", headers });
const lookupItem = (id) => call("GetMediaItem", { id }).catch(() => null);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// While the server has a channel, ask the relay what it wants titles for (a long poll: the answer comes the moment
// an alert is waiting) and answer with the title Evey knows. This is the only thing the plugin sends out.
async function serveRelay() {
  let delay = 2000;
  for (;;) {
    try {
      const channelId = (await getConfig("channel_id")).trim();
      const ticketKey = (await getConfig("ticket_key")).trim();
      if (!channelId || !ticketKey) {
        await sleep(30000);
        continue;
      }
      const reply = await fetchRelay(wantedRequest(channelId, ticketKey));
      if (reply.status_code !== 200) {
        throw new Error(`relay answered ${reply.status_code}`);
      }
      delay = 2000;
      const items = (JSON.parse(Buffer.from(reply.body).toString("utf8")).items || []).slice(0, 10);
      for (const id of items) {
        if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(id)) continue;
        const described = await describeItem(lookupItem, id);
        if (described) await fetchRelay(titleRequest(channelId, ticketKey, id, described.title, described.type));
      }
    } catch (error) {
      log("LOG_LEVEL_WARN", `relay lookup: ${error.message || error}`);
      await sleep(delay);
      delay = Math.min(delay * 2, 60000);
    }
  }
}

const pluginImpl = {
  Initialize(_call, callback) {
    callback(null, { success: true });
    serveRelay();
  },
  Shutdown(_call, callback) {
    callback(null, {});
    setTimeout(() => process.exit(0), 200);
  },
  OnEvent(call, callback) {
    const type = call.request.event_type;
    if (type !== "sdui.render" && type !== "sdui.action") {
      return callback(null, { handled: false });
    }
    Promise.all([getConfig("channel_id"), getConfig("ticket_key")])
      .then(([channelId, ticketKey]) => buildDocument(readPayload(call.request), { channelId: channelId.trim(), ticketKey: ticketKey.trim() }))
      .then((doc) => callback(null, { handled: true, result_json: JSON.stringify(doc) }))
      .catch((error) => {
        log("LOG_LEVEL_ERROR", `${type} failed: ${error}`);
        callback(null, { handled: false });
      });
  },
  HealthCheck(_call, callback) {
    callback(null, { healthy: true, status: "running" });
  },
  GetCapabilities(_call, callback) {
    callback(null, { api_version: "1", capabilities: [] });
  },
};

const server = new grpc.Server();
server.addService(proto.PluginService.service, pluginImpl);
server.bindAsync(`unix://${PLUGIN_SOCK}`, grpc.ServerCredentials.createInsecure(), (error) => {
  if (error) {
    console.error(`bind failed: ${error.message}`);
    process.exit(1);
  }
});
