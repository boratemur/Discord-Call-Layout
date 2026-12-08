# CallLayout – Plugin Showcase

A [BetterDiscord](https://betterdiscord.app) plugin that rearranges Discord voice calls:
**screen shares get the big stage, everyone else moves into a compact strip.**
No more tiny streams surrounded by huge avatar tiles.

> The illustrations below are schematic diagrams of each layout, not screenshots.

---

## Features at a glance

| | |
|---|---|
| **Big streams, small people** | Streams (and activities) fill the main area, participants sit in a separate strip. |
| **4 strip positions** | Bottom, top, left or right. |
| **4 stream arrangements** | Auto, side by side, stacked, or a 3D coverflow carousel. |
| **Live adjustable** | Gear button inside the call, or the normal BetterDiscord settings page. |
| **Drag to resize** | Drag the bar above the strip, or the corner grip of the centre stream. |
| **Safe by design** | If the custom layout ever throws, it falls back to Discord's default grid. |

---

## Strip position

The participant strip can sit on any edge of the call view.

![Strip positions: bottom, top, left, right](docs/img/layout-positions.svg)

Drag the thin bar between the streams and the strip to change the size of the participant tiles
(40–400 px).

## Stream arrangement

When more than one stream is shared, pick how they are laid out.

![Stream arrangements: side by side, stacked, auto](docs/img/arrangements.svg)

- **Auto** tries every column count and picks the one that gives the largest 16:9 tiles.
- **Side by side** forces two or more columns.
- **Stacked** forces a single column.

## 3D Coverflow

One stream is shown large in the centre, the others tilt away on both sides with a soft blur,
like a music-player cover carousel.

![3D coverflow carousel](docs/img/coverflow.svg)

- Switch streams with the **mouse wheel**, the **‹ ›** buttons, or by **clicking a side tile**.
- Drag the **corner grip** of the centre stream to resize it from 20% up to 200%.
- Side tile size (20–100%) and side blur (0–12 px) are adjustable.

## In-call settings panel

Hover the call view and a **⚙** button appears in the top-right corner. It opens a panel with the
same options as the plugin settings, so you can tune the layout without leaving the call.

![In-call settings panel](docs/img/settings-panel.svg)

---

## Settings reference

| Setting | Range / values | Default |
|---|---|---|
| Enabled | on / off | on |
| Strip position | bottom, top, left, right | bottom |
| Stream arrangement | auto, side by side, stacked, 3D coverflow | auto |
| Strip tile height | 40–400 px | 130 |
| Stream size | 20–100% (20–200% in coverflow) | 100 |
| Coverflow: side tile size | 20–100% | 50 |
| Coverflow: side blur | 0–12 px | 3 |
| Spacing between tiles | 0–32 px | 8 |

Settings are saved through BetterDiscord and persist between sessions.

---

## Install

1. Install [BetterDiscord](https://betterdiscord.app).
2. Copy [`betterdiscord/CallLayout.plugin.js`](betterdiscord/CallLayout.plugin.js) into your plugins folder:
   `%APPDATA%\BetterDiscord\plugins`
3. Enable **CallLayout** under *Settings → Plugins*.
4. Join a voice call and start (or watch) a screen share.

Works on Discord Stable and PTB.

## How it works (short version)

- While you are **in a call**, the plugin looks (once every 2 s, cheaply) for Discord's call grid and
  participant tile components among the loaded webpack modules.
- When found, it swaps the grid component for its own wrapper and **stops scanning**.
- The wrapper only takes over when you are in a call and at least one participant is a stream;
  otherwise Discord's original grid renders untouched.
- Disabling the plugin restores the original component immediately.

## Limitations

- Relies on Discord's internal component structure, so a Discord update can break it until the
  detection is adjusted.
- BetterDiscord and client mods are against Discord's Terms of Service. Use at your own risk.

## License

[MIT](LICENSE)
