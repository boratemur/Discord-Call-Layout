# CallLayout

A [BetterDiscord](https://betterdiscord.app) plugin that gives screen shares the big stage in voice calls
and moves everyone else into a compact, configurable strip.

![3D coverflow carousel for multiple streams](docs/img/coverflow.svg)

## Features

- Streams fill the main area, participants sit in a separate strip
- Strip on the bottom, top, left or right
- Stream arrangement: auto, side by side, stacked, or a **3D coverflow** carousel
- **Cinema mode** for shows and movies: participants as round bubbles over the stream, with names, a green speaking ring, a **+N** overflow and a hide button
- Drag to resize the strip and the streams (corner grip in every arrangement)
- In-call **⚙** panel with icon pickers and *Reset to defaults*, plus normal BetterDiscord settings
- CallLayout logo button to switch back on after bypassing it
- Falls back to Discord's default grid if anything goes wrong

See the [README](README.md) for illustrations of every layout and the full settings reference.

## Install

1. Install [BetterDiscord](https://betterdiscord.app).
2. Download `CallLayout.plugin.js` from the [latest release](../../releases/latest).
3. Put it in `%APPDATA%\BetterDiscord\plugins`.
4. Enable **CallLayout** in *Settings → Plugins* and join a call with a screen share.

Works on Discord Stable and PTB.

## Notes

- The plugin relies on Discord's internal components, so a Discord update can break it until it is adjusted.
- Set `DEBUG = true` at the top of the plugin file to log what it is doing.
- BetterDiscord and other client mods are against Discord's Terms of Service. Use at your own risk.
