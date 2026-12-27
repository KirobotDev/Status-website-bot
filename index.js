
import { Client, Events, EmbedBuilder, GatewayIntentBits } from 'discord.js';
import fs from 'node:fs';
const config = JSON.parse(fs.readFileSync('./config.json', 'utf8'));

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

const prefix = "+";

const websites = Array.isArray(config.websites) ? config.websites : [
    "https://github.com",
    "https://python.org",
    "https://youtube.com"
];

let description = '';
let status_code_str = '';
let color = '';
let channel_id_config = '';
let count_website_on = 0;
let count_website_off = 0;

let pingInterval = null;

for (const website of websites) {
    try {
        const res = await fetch(website);

        if (res.status === 200) {
            status_code_str = 'On 🟢';
            count_website_on += 1;
        } else {
            status_code_str = 'Off 🔴';
            count_website_off += 1;
        }

    } catch (error) {
        status_code_str = 'Off 🔴 (ERROR)';
        count_website_off += 1;
    }

    description += `${website} -> ${status_code_str}\n\n`;
}

if (count_website_on >= count_website_off) {
    color = 'Green'
} else {
    color = 'Red'
}

const statusFile = './website/status.json';
const uptime = {};

if (fs.existsSync(statusFile)) {
    try {
        const previous = JSON.parse(fs.readFileSync(statusFile, 'utf8'));
        for (const site of previous.sites || []) {
            uptime[site.url] = { checks: site.checks || 0, online: site.online || 0 };
        }
    } catch {}
}

async function updateStatus() {
    const sites = [];

    for (const website of websites) {
        const start = Date.now();
        let up = false;
        let status = null;

        try {
            const res = await fetch(website);
            status = res.status;
            up = res.status === 200;
        } catch {}

        const entry = uptime[website] || { checks: 0, online: 0 };
        entry.checks += 1;
        if (up) entry.online += 1;
        uptime[website] = entry;

        sites.push({
            url: website,
            up,
            status,
            responseTime: Date.now() - start,
            uptime: Math.round((entry.online / entry.checks) * 10000) / 100,
            checks: entry.checks
        });
    }

    fs.writeFileSync(statusFile, JSON.stringify({
        updatedAt: new Date().toISOString(),
        sites
    }, null, 4));
}

updateStatus();
setInterval(updateStatus, 5 * 60 * 1000);

client.on(Events.ClientReady, readyClient => {
    console.log(`Bot start sur : ${readyClient.user.tag}!`);

    if (config.on_off === "1" && pingInterval === null) {
        pingInterval = setInterval(async () => {
            await ping(config.channel_id_config);
        }, 60 * 60 * 1000);
    }

});

async function ping(channel_id) {
    const embed = new EmbedBuilder()
        .setColor(color)
        .setTitle('Website Status')
        .setDescription(description);

    const channel = await client.channels.fetch(channel_id);

    await channel.bulkDelete(100, true);

    await channel.send({ embeds: [embed] });
}

client.on(Events.MessageCreate, async message => {
    if (message.author.bot) return;
    if (!message.content.startsWith(prefix)) return;

    const command = message.content.slice(prefix.length).trim();

    if (command === 'ping') {
        websites.forEach(website => {
            fetch(website)
                .then(res => console.log(website, res.status))
                .catch(err => console.error(err));
        });

        const embed = new EmbedBuilder()
            .setColor(`${color}`)
            .setTitle('Website Status')
            .setDescription(description);

        await message.channel.send({ embeds: [embed] });
    }

    if (command === 'config') {
        config.channel_id_config = message.channel.id;
        config.on_off = "1";

        fs.writeFileSync('./config.json', JSON.stringify(config, null, 4));
        await ping(config.channel_id_config);

        if (pingInterval === null) {
            pingInterval = setInterval(async () => {
                await ping(config.channel_id_config);
            }, 60 * 60 * 1000);
        }

        await message.channel.send(
            `Votre channel de status a etais changé pour : ${message.channel.name} 🪢`
        );
    }
});

client.login("Ton_Token");