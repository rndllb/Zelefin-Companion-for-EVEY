# Zelefin Companion for EVEY

Push notifications for **every user of your Evey server**, delivered by the Zelefin app on iPhone, iPad, Mac and Android,
**even when the app is closed**. The administrator sets it up **once** (one plugin, one webhook). Everybody else just turns on one switch in their own app.

- New movies, series and episodes added
- "Your request was answered / is ready"
- Admin only: new requests, someone started watching, server problems (failed backups, plugin errors, transcode failures, …)

Contents: [How it works](#how-it-works) · [Before you start](#before-you-start) · [Administrator setup](#administrator-setup-once-per-server) ·
[Every other user](#every-other-user) · [Checking that it works](#checking-that-it-works) · [Choosing alerts](#choosing-what-you-are-alerted-about) ·
[Troubleshooting](#troubleshooting) · [Privacy and security](#privacy-and-security) · [Updating, resetting, removing](#updating-resetting-and-removing) · [Development](#development)

---

## How it works

Evey cannot push to phones, and an Evey plugin cannot receive Evey's webhooks or send notifications by itself. So three
pieces work together:

```
Evey server ──webhook──▶ Zelefin push relay (push.zelefin.app) ──▶ Apple / Google ──▶ your phone
     ▲                              ▲
     └─ this plugin ────────────────┘   (vouches for each user, looks up titles)
```

1. **The webhook.** Evey sends one signed message to the relay every time something happens (a title is added, a request
   is answered, someone starts watching…). The administrator adds this webhook once.
2. **This plugin.** The relay needs to know *which Evey user a phone belongs to* (so your request answers reach only you,
   and admin alerts reach only admins). The plugin runs inside your Evey server, so it knows who is signed in, and hands each
   app a short-lived signed **ticket**. The relay checks the ticket's signature; it never sees a password or login token
   and never has to reach into your (possibly private) network.
3. **Titles.** Evey's webhook only carries IDs. When the relay is about to alert about an item, the plugin looks up its title
   in Evey and gives it to the relay, so the alert says *"Lost – Pilot"* and not *"something was added"*.

Evey 0.1.22 or newer is required (it is the first version with native plugin screens).

## Before you start

You need:

| What | Why |
| --- | --- |
| **Evey 0.1.22 or newer** | Native plugin screens. |
| **An Evey administrator account** | Install the plugin and add the webhook. |
| **The Zelefin app with Evey push** (iOS/iPadOS/Mac or Android), signed in to your Evey server | The app joins your server's alerts. Use the latest version. |
| **Notifications allowed for Zelefin** on the phone | iOS: Settings → Notifications → Zelefin. Android: Settings → Apps → Zelefin → Notifications. |
| **Internet access from your Evey server** (outbound HTTPS) | The webhook and the plugin both call `push.zelefin.app`. Evey needs no inbound ports opened. |
| **Internet access from the phones** | Alerts are delivered through Apple/Google as for any app. |

Your Evey server can stay on a private network (for example `192.168.x.x`). Only the phones need to reach it when you use the app.

---

## Administrator setup (once per server)

Do these in order. It takes about five minutes.

### Step 1 · Install the plugin in Evey

1. Sign in to the Evey web interface as an administrator.
2. In the left sidebar open **Integrations → Plugins** (the page that lists *Installed plugins*).
3. Click **Install Plugin** (bottom right of the *Installed plugins* heading), choose the **From URL** tab.
4. In **Source URL** paste:

   ```
   https://github.com/rndllb/zelefin-companion-for-evey
   ```

   Leave **Name** empty (or type `Zelefin`).
5. Click **Preview & Install**. Evey shows what the plugin asks for. Check that it lists exactly:

   | Permission | Why the plugin needs it |
   | --- | --- |
   | `api.user` | Learn which user opened the plugin's screen, to vouch for them. |
   | `api.library` | Read the title of the one item an alert is about. |
   | `network` (host `push.zelefin.app` only) | Talk to the push relay. |

   There are **no capabilities** and no other hosts. If you see more than this, stop and do not install.
6. Install it. The plugin appears in the list as **Zelefin Companion for EVEY** and should show as **Running**.

> **"plugin blocked: plugin signature verification failed … is not a trusted publisher"**
> Evey only installs plugins from publishers you trust. Add the publisher key once:
>
> 1. In the sidebar open **Integrations → Plugins**, scroll down to the **Trusted publishers** section (below *Resource limits*,
>    above *Installed plugins*) and click **Add a publisher**.
> 2. In the **Add a trusted publisher** dialog type the name `Zelefin`, paste this into **Public key (PEM)**
>    (including the `BEGIN`/`END` lines), then click **Add a publisher**:
>
>    ```
>    -----BEGIN PUBLIC KEY-----
>    MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAElbmTPS/lvgVNWxZBrb0CDDd3Y5SH
>    SajOpZw5I/B6x+MQPZihO94+DS7g0i9D8hUMy8d3u+PaXqLwJy8eUyfGLA==
>    -----END PUBLIC KEY-----
>    ```
> 3. The new entry shows a fingerprint (click it to expand). It must start with `sha256:e27b782d…` and is exactly `sha256:e27b782dbe2f30a772decd6062440ac6cafc2d8866ccf3e257cf7f62b48b7f94`
>    (also in the [release notes](https://github.com/rndllb/zelefin-companion-for-evey/releases)).
> 4. Install again.
>
> Once the key is trusted, new versions from this repository that ask for nothing new install by themselves.

### Step 2 · Turn on server alerts in the Zelefin app

1. Open **Zelefin** on your phone and sign in to your Evey server **with the administrator account**.
2. Go to **Settings → Notifications**.
3. Switch on **Alerts When Zelefin Is Closed**.
4. Allow notifications if the phone asks.

What happens behind the scenes (you don't do anything): the app creates a **channel** for your server on the relay, stores
its signing key inside this plugin's settings (Evey keeps it encrypted and never shows it again), asks the plugin for a ticket
that proves you are an administrator, and joins the channel.

If the app says *"Install the Zelefin plugin in Evey first"*, do Step 1. If it says this device has no push token, allow
notifications for Zelefin in the phone's settings and try again.

### Step 3 · Add the webhook in Evey (the one webhook for everyone)

Still in the app, below the switch there is a **Webhook for Evey (once per server)** section with a **URL** and a **Secret**.
Tap each row to copy it.

1. In the Evey web interface open **Admin → Webhooks**.
2. Click **Create Webhook**.
3. Fill in:

   | Field | Value |
   | --- | --- |
   | **Name** | `Zelefin` (anything you like) |
   | **URL** | the **URL** from the app (it looks like `https://push.zelefin.app/evey/v2/hook/…`) |
   | **Secret** | the **Secret** from the app |
   | **Events** | tick the events below |

4. Events to tick:

   | Event | What it gives people |
   | --- | --- |
   | `media.item.added` | New titles |
   | `media.request.answered` | Your request was answered |
   | `media.request.available` | Your request is ready to watch |
   | `media.request.created` | *(admins)* someone requested a title |
   | `playback.started` | *(admins)* someone started watching |
   | `backup.failed` | *(admins)* a backup failed |
   | `plugin.error` | *(admins)* a plugin reported an error |
   | `library.prune.suspended` | *(admins)* many files vanished, deletions on hold |
   | `transcode.failed` | *(admins)* a transcode failed |
   | `transcoding.derived_cache_full` | *(admins)* the subtitle store is nearly full |

   Don't tick everything else: other events (artwork downloads, trickplay, logins…) are ignored by the relay and only create traffic.
5. Save, then press **Test** on the webhook.
6. In the Zelefin app the **Server** row changes from *Waiting for the webhook* to **Connected**. (Tap the row to refresh it.)

> Keep the **Secret** private. Anyone who has it could post fake alerts to your users' phones. If it leaks, reset the setup
> (see [Updating, resetting and removing](#updating-resetting-and-removing)).

### Step 4 · Send yourself a test alert

In the app, under **Alerts When Zelefin Is Closed**, tap **Send Test Alert**. This checks the *relay → phone* leg. The webhook
**Test** in Step 3 checks the *Evey → relay* leg. Together they cover the whole path.

You're done. Tell your users to follow the next section.

---

## Every other user

Nothing to install, nothing to configure in Evey.

1. Open **Zelefin** and sign in to your Evey server with your own account.
2. **Settings → Notifications → Alerts When Zelefin Is Closed** → switch **on**. Allow notifications when asked.
3. Pick what you want under **Alert Me About**.

If you see *"Your Evey administrator hasn't turned on server alerts yet"*, the administrator hasn't done the setup above.
If you see *"Your Evey administrator needs to install the Zelefin plugin"*, the plugin isn't installed yet.

Each person only receives their own request answers. Admin-only alerts are never delivered to regular users, even if they
try to select them.

---

## Checking that it works

| Check | How | Expected |
| --- | --- | --- |
| Plugin installed | Admin → Plugins | **Zelefin Companion for EVEY**, state *Running* |
| Webhook | Admin → Webhooks → **Test** | Success; in the app the **Server** row says **Connected** |
| Phone path | App → **Send Test Alert** | An alert on this phone within seconds |
| Real event | Close the app, then play something from another profile (admin alert) or add a title | A push within about 1–3 seconds |

An alert for someone starting playback reads *"<name> started <title>"*. The name appears once the person's profile is
known to the relay (administrators' apps send every profile's name, once an hour and when push is switched on); until then it says
*"Someone"*.

---

## Choosing what you are alerted about

Settings → Notifications → **Alert Me About**:

| Switch | Who sees it | Default |
| --- | --- | --- |
| New Titles | everyone | on |
| Your Requests | everyone | on |
| New Requests | admins | off |
| Someone Starts Watching | admins | **off** |
| Server Problems | admins | off |

**An alert only arrives if its switch is on.** If the webhook test works but nothing arrives when someone starts watching,
check *Someone Starts Watching*.

**Duplicates when you open the app:** while push is on for a category, the app does not repeat that category from its own
check of Evey's notification list. If you turn a category off, the app covers it itself again (every 15 seconds while the app is open).

---

## Troubleshooting

| Symptom | Likely cause and fix |
| --- | --- |
| **"plugin preview failed … the repository has no published release"** | Wrong or private repo URL, or no release yet. Use `https://github.com/rndllb/zelefin-companion-for-evey`. |
| **"plugin blocked … not a trusted publisher"** | Add the publisher key (see Step 1). |
| **"plugin blocked … code obfuscation"** | You installed an edited copy. Install the published release. |
| Plugin install is refused as too new | Evey is older than 0.1.22. Update Evey. |
| App says **"Install the Zelefin plugin in Evey first"** | Plugin not installed, disabled, or stopped. Admin → Plugins → enable it. |
| App says **"hasn't turned on server alerts yet"** | The administrator hasn't done Step 2 yet. |
| Switch is on but **Server** stays *Waiting for the webhook* | The webhook isn't created, the URL/secret was mistyped, or **Test** wasn't pressed. Re-copy URL and Secret from the app (tap to copy, don't retype). |
| **Test** in Evey fails or the webhook shows errors | Evey must reach `https://push.zelefin.app` (outbound HTTPS, nothing blocking it). Also check the server clock: signatures must be within 5 minutes of real time (use NTP). |
| **Send Test Alert** does nothing | Notifications are off for Zelefin on the phone, or Focus/Do Not Disturb is on. iOS: Settings → Notifications → Zelefin → Allow. Android: Settings → Apps → Zelefin → Notifications. Turn the switch off and on again to refresh the push token. |
| Webhook works but **nothing arrives for an event** | That category's switch is off for you (see the table above), or it's an admin-only category and you are not an administrator. |
| Alert says **"Someone started a title"** | The title lookup missed or the person's profile name isn't known yet. The plugin must be running (it needs `api.library` and `network`); administrators' apps sync names hourly and when push is switched on. |
| **"Your request is ready"** never arrives | Request alerts go only to the person who made the request; if the requester can't be matched to your user, the alert is dropped rather than sent to everyone. Check that you joined with the same account that made the request. |
| Two alerts for the same event | One from push, one from the app's own check. Update the app; with push on for that category the app stays quiet. |
| A removed user or a demoted admin still gets alerts | Phones prove themselves again every few days when the app is opened; a phone not renewed for 60 days stops receiving alerts. |
| No alerts for a long time on Android | Battery optimisation may block pushes: Settings → Apps → Zelefin → Battery → Unrestricted. |

Still stuck? Open an issue at <https://github.com/rndllb/zelefin-companion-for-evey/issues> with the exact text the app showed.
Never post the webhook **Secret**.

---

## Privacy and security

- **What the relay sees:** the alert text (title, a person's display name, event type), the IDs of the items and profiles
  involved, and each phone's push token. Titles are kept for **10 minutes** only; profile display names are kept per
  server so alerts can say who.
- **What it never sees:** passwords, Evey login tokens, your library, files, or your server's address. Your Evey
  server is never contacted from outside.
- **Proving who you are:** tickets are HMAC-SHA256 signed by the plugin with a key only the plugin and the relay have, last
  10 minutes, and can be used once. A phone can only ever claim the Evey user the plugin vouched for.
- **Admin-only alerts:** only a ticket drawn on Evey's administration screen (which Evey shows to administrators only)
  makes a phone an administrator. Regular users can't switch those alerts on, and the relay checks again before sending.
- **Webhook:** every delivery is verified (Evey's `X-Evey-Signature-V2`, ±5 minutes, repeats ignored) with the secret
  only you and Evey have. Fake posts are refused.
- **Plugin permissions:** `api.user`, `api.library` (read), `network` to `push.zelefin.app` only. It writes nothing and
  sends nothing except title lookups for items the relay asks about.
- **Evey's installer** statically checks the package and verifies its signature against your trusted publisher list.

---

## Updating, resetting and removing

- **Update:** if you installed from the repository link and trust the publisher key, new releases that ask for no new
  permission install on their own. Otherwise Evey shows **Version … awaits your approval**; review and approve.
- **Reset the server setup** (leaked secret, lost settings): in Evey uninstall the plugin (this wipes its settings), delete
  the webhook, install the plugin again, then in the app turn **Alerts When Zelefin Is Closed** off and on to create a fresh
  channel, and add the new webhook URL and secret.
- **A user leaves push:** they switch it off in the app; their phone is removed from the relay immediately.
- **Remove everything:** delete the webhook in Admin → Webhooks, uninstall the plugin in Admin → Plugins, and (optionally)
  remove the *Zelefin* entry under **Trusted publishers** (expand it, then **Remove**).

---

## Development

```sh
npm install
npm test            # ticket, surface and relay-request tests
```

- `main.js` is the plugin backend (gRPC). `lib/ticket.js` signs tickets, `lib/surface.js` draws the screen, `lib/relay.js`
  signs the title look-ups.
- Releases follow the [Evey plugin template](https://github.com/eveyproject/evey-plugin-template): bump `version` in
  `plugin.yaml` and `package.json`, tag `vX.Y.Z`. A release contains `zelefin-push-X.Y.Z.zip`, its `.sig` (base64 ECDSA
  P-256/SHA-256 signature) and `.sha256`, with `cosign.pub` inside the zip.
- The relay is `relay-node` in [rndllb/Zelefin-Plugin](https://github.com/rndllb/Zelefin-Plugin) (`evey-channels.js`).

MIT.
