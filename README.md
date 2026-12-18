# Zelefin Companion for EVEY

Lets the Zelefin apps send push alerts to **every user of an Evey server** from **one webhook**.

Evey cannot push to phones, and a plugin cannot receive Evey's webhooks or send notifications. So the events travel
Evey → webhook → Zelefin's push relay (`push.zelefin.app`) → Apple/Google → phones. The one thing the relay cannot know
is *which Evey user a phone belongs to* (a private server can't be reached from outside, and login tokens must never
leave the phone's session). This plugin answers exactly that, and nothing else.

## How it works

1. Evey asks the plugin to draw a small screen (`settings.user.appearance`, and `admin.plugin.config` for
   administrators) and names the viewer (permission `api.user`).
2. The plugin answers with a **ticket**: `z1.<payload>.<mac>`, an HMAC-SHA256 over `{channel, user, profile, admin, expiry, nonce}`
   made with a key only this plugin and the relay know. Tickets last 10 minutes and the relay accepts each once.
3. The Zelefin app gives the ticket to the relay, which verifies it and registers the phone as that user.
   Request answers go only to the person who asked; admin-only alerts go only to phones whose ticket was drawn on
   the administration slot (which Evey shows to administrators only).

The plugin has **no network access, no library access and no capability**: it can't read your media, and it sends nothing.

## Setup (administrator, once per server)

1. Evey → Admin → Plugins → Install Plugin → From URL → `https://github.com/rndllb/zelefin-companion-for-evey`
   (trust the publisher key the first time).
2. In Zelefin: Settings → Notifications → **Alerts When Zelefin Is Closed**. The app creates the channel on the relay
   and stores its key in this plugin's settings (the key is write-only in Evey).
3. The same screen shows a **URL** and a **Secret**. In Evey → Admin → Webhooks → Create Webhook, paste them and tick
   the events listed there. Press Test: the status turns to *Connected*.

Everyone else only turns on **Alerts When Zelefin Is Closed** in their own app.

## Develop

```sh
npm install && npm test        # ticket and surface tests
```

Release as in the [template](https://github.com/eveyproject/evey-plugin-template): tag `vX.Y.Z` matching `plugin.yaml`
with the `COSIGN_PRIVATE_KEY` / `COSIGN_PASSWORD` repository secrets set. The relay side is in
[Zelefin-Plugin/relay-node](https://github.com/rndllb/Zelefin-Plugin) (`evey-channels.js`).

MIT.
