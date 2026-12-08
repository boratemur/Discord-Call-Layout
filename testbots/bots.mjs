// Joins a voice channel with N test bots so the call grid has extra voice-only tiles.
// Usage: TOKENS=tok1,tok2 CHANNEL_ID=123 node bots.mjs
import { Client, GatewayIntentBits } from "discord.js";
import { joinVoiceChannel } from "@discordjs/voice";

const tokens = (process.env.TOKENS ?? "").split(",").map(s => s.trim()).filter(Boolean);
const channelId = process.env.CHANNEL_ID;
if (!tokens.length || !channelId) {
    console.error("Set TOKENS (comma separated) and CHANNEL_ID");
    process.exit(1);
}

for (const token of tokens) {
    const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates] });
    client.once("clientReady", async () => {
        const channel = await client.channels.fetch(channelId);
        joinVoiceChannel({
            channelId: channel.id,
            guildId: channel.guild.id,
            adapterCreator: channel.guild.voiceAdapterCreator,
            selfDeaf: false
        });
        console.log(`${client.user.tag} joined #${channel.name}`);
    });
    client.login(token);
}
