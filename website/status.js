const statusList = document.getElementById("status-list");
const statusUpdated = document.getElementById("status-updated");
const defaultWebsites = [
    "https://github.com",
    "https://python.org",
    "https://youtube.com"
];

function displayHost(url) {
    try {
        return new URL(url).host;
    } catch {
        return url;
    }
}

async function loadWebsites() {
    for (const path of ["../config.json", "./config.json"]) {
        try {
            const response = await fetch(path);
            if (!response.ok) continue;
            const config = await response.json();
            if (Array.isArray(config.websites)) return config.websites;
        } catch {}
    }
    return defaultWebsites;
}

function renderCards(websites) {
    statusList.innerHTML = "";
    for (const url of websites) {
        const card = document.createElement("div");
        card.className = "status-card is-pending";
        card.dataset.url = url;

        const head = document.createElement("div");
        head.className = "status-card__head";

        const dot = document.createElement("span");
        dot.className = "status-card__dot";

        const label = document.createElement("span");
        label.className = "status-card__url";
        label.textContent = displayHost(url);
        label.title = url;

        head.append(dot, label);

        const metrics = document.createElement("div");
        metrics.className = "status-card__metrics";

        const uptime = document.createElement("span");
        uptime.className = "status-card__uptime";
        uptime.textContent = "—";

        const ping = document.createElement("span");
        ping.className = "status-card__ping";
        ping.textContent = "—";

        metrics.append(uptime, ping);
        card.append(head, metrics);
        statusList.append(card);
    }
}

async function refreshStatus() {
    try {
        const response = await fetch("./status.json?t=" + Date.now());
        if (!response.ok) return;
        const data = await response.json();

        for (const site of data.sites || []) {
            const card = statusList.querySelector(`[data-url="${CSS.escape(site.url)}"]`);
            if (!card) continue;

            card.classList.remove("is-pending", "is-up", "is-down");
            card.classList.add(site.up ? "is-up" : "is-down");

            card.querySelector(".status-card__uptime").textContent =
                typeof site.uptime === "number" ? site.uptime.toFixed(2).replace(".", ",") + "%" : "—";
            card.querySelector(".status-card__ping").textContent =
                typeof site.responseTime === "number" ? site.responseTime + " ms" : "—";
        }

        if (data.updatedAt) {
            const date = new Date(data.updatedAt);
            if (!Number.isNaN(date.getTime())) {
                statusUpdated.textContent = "Mis à jour le " + date.toLocaleString("fr-FR");
            }
        }
    } catch {}
}

loadWebsites().then(websites => {
    renderCards(websites);
    refreshStatus();
});

setInterval(refreshStatus, 30000);
