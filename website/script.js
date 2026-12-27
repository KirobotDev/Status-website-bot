const STORAGE_KEY = "webstatus:history";
const CHECK_TIMEOUT = 5000;
const BAR_DAYS = 30;
const DAY_MS = 86400000;
const MAX_RECORDS = 5000;

async function loadConfig() {
	const response = await fetch("./config.json", { cache: "no-store" });
	if (!response.ok) throw new Error("config.json unavailable");
	return response.json();
}

function loadHistory() {
	try {
		const raw = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
		const history = {};
		const now = Date.now();
		for (const [url, entries] of Object.entries(raw)) {
			if (!Array.isArray(entries)) continue;
			history[url] = entries.map((entry, i, arr) => {
				if (typeof entry === "boolean") {
					return { t: now - (arr.length - 1 - i) * 60000, up: entry };
				}
				if (entry && typeof entry.up === "boolean" && typeof entry.t === "number") {
					return { t: entry.t, up: entry.up };
				}
				return null;
			}).filter(Boolean);
		}
		return history;
	} catch {
		return {};
	}
}

function saveHistory(history) {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
	} catch {}
}

function siteName(url) {
	try {
		return new URL(url).hostname.replace(/^www\./, "");
	} catch {
		return url;
	}
}

function dayKey(timestamp) {
	const d = new Date(timestamp);
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function percentOf(records) {
	if (!records.length) return null;
	return (records.filter(r => r.up).length / records.length) * 100;
}

function formatPercent(value) {
	return value === null ? "--" : `${value.toFixed(1)}%`;
}

function dailyBars(records) {
	const now = new Date();
	const buckets = new Map();
	for (let i = BAR_DAYS - 1; i >= 0; i--) {
		const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
		buckets.set(dayKey(date.getTime()), { date, up: 0, total: 0 });
	}
	for (const record of records) {
		const bucket = buckets.get(dayKey(record.t));
		if (bucket) {
			bucket.total += 1;
			if (record.up) bucket.up += 1;
		}
	}
	return [...buckets.values()].map(bucket => ({
		...bucket,
		percent: bucket.total ? (bucket.up / bucket.total) * 100 : null
	}));
}

async function checkSite(url) {
	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), CHECK_TIMEOUT);
	const start = performance.now();
	try {
		await fetch(url, {
			mode: "no-cors",
			cache: "no-store",
			signal: controller.signal
		});
		return { t: Date.now(), up: true, latency: Math.round(performance.now() - start) };
	} catch {
		return { t: Date.now(), up: false, latency: null };
	} finally {
		clearTimeout(timeout);
	}
}

function createStat(label) {
	const stat = document.createElement("div");
	stat.className = "status-stat";

	const title = document.createElement("span");
	title.className = "status-stat__label";
	title.textContent = label;

	const value = document.createElement("span");
	value.className = "status-stat__value";
	value.textContent = "--";

	stat.append(title, value);
	return { stat, value };
}

function createItem(url, list) {
	const item = document.createElement("li");
	item.className = "status-item";
	item.dataset.url = url;

	const header = document.createElement("button");
	header.className = "status-item__header";
	header.type = "button";
	header.setAttribute("aria-expanded", "false");

	const site = document.createElement("div");
	site.className = "status-item__site";

	const dot = document.createElement("span");
	dot.className = "status-item__dot";

	const name = document.createElement("span");
	name.className = "status-item__name";
	name.textContent = siteName(url);

	site.append(dot, name);

	const metrics = document.createElement("div");
	metrics.className = "status-item__metrics";

	const latency = document.createElement("span");
	latency.className = "status-item__latency";
	latency.textContent = "...";

	const uptime = document.createElement("span");
	uptime.className = "status-item__uptime";
	uptime.textContent = "--";

	const chevron = document.createElement("span");
	chevron.className = "status-item__chevron";
	chevron.textContent = "▾";

	metrics.append(latency, uptime, chevron);
	header.append(site, metrics);

	const details = document.createElement("div");
	details.className = "status-details";

	const inner = document.createElement("div");
	inner.className = "status-details__inner";

	const stats = document.createElement("div");
	stats.className = "status-stats";
	const statToday = createStat("Aujourd'hui");
	const statWeek = createStat("7 jours");
	const statMonth = createStat("30 jours");
	const statTotal = createStat("Total");
	stats.append(statToday.stat, statWeek.stat, statMonth.stat, statTotal.stat);

	const bars = document.createElement("div");
	bars.className = "uptime-bars";

	const legend = document.createElement("div");
	legend.className = "uptime-legend";
	legend.innerHTML = "<span><i class=\"uptime-bar uptime-bar--up\"></i>100%</span><span><i class=\"uptime-bar uptime-bar--partial\"></i>Partiel</span><span><i class=\"uptime-bar uptime-bar--down\"></i>Hors ligne</span><span><i class=\"uptime-bar uptime-bar--none\"></i>Aucune donnée</span>";

	inner.append(stats, bars, legend);
	details.append(inner);
	item.append(header, details);
	list.append(item);

	header.addEventListener("click", () => {
		const wasExpanded = item.classList.contains("is-expanded");
		for (const other of list.querySelectorAll(".status-item.is-expanded")) {
			other.classList.remove("is-expanded");
			other.querySelector(".status-item__header").setAttribute("aria-expanded", "false");
		}
		if (wasExpanded) return;
		item.classList.add("is-expanded");
		header.setAttribute("aria-expanded", "true");
		renderDetails(item, historyData);
	});

	return {
		item,
		latency,
		uptime,
		details: {
			today: statToday.value,
			week: statWeek.value,
			month: statMonth.value,
			total: statTotal.value,
			bars
		}
	};
}

let historyData = {};

function renderDetails(item, history) {
	const elements = item._elements;
	if (!elements) return;
	const records = history[item.dataset.url] || [];
	const now = Date.now();
	const todayKey = dayKey(now);

	elements.details.today.textContent = formatPercent(percentOf(records.filter(r => dayKey(r.t) === todayKey)));
	elements.details.week.textContent = formatPercent(percentOf(records.filter(r => r.t >= now - 7 * DAY_MS)));
	elements.details.month.textContent = formatPercent(percentOf(records.filter(r => r.t >= now - BAR_DAYS * DAY_MS)));
	elements.details.total.textContent = formatPercent(percentOf(records));

	const bars = elements.details.bars;
	bars.replaceChildren();
	for (const bucket of dailyBars(records)) {
		const bar = document.createElement("span");
		const label = bucket.date.toLocaleDateString("fr-FR");
		let state = "none";
		if (bucket.percent === 100) state = "up";
		else if (bucket.percent === 0) state = "down";
		else if (bucket.percent !== null) state = "partial";
		bar.className = `uptime-bar uptime-bar--${state}`;
		bar.title = bucket.total
			? `${label} — ${bucket.percent.toFixed(1)}% (${bucket.up}/${bucket.total} vérifications)`
			: `${label} — aucune donnée`;
		bars.append(bar);
	}
}

function updateItem(elements, result, history) {
	const { item, latency, uptime } = elements;
	const url = item.dataset.url;
	const records = history[url] || [];

	item.classList.toggle("status-item--up", result.up);
	item.classList.toggle("status-item--down", !result.up);
	latency.textContent = result.up ? `${result.latency} ms` : "indisponible";
	uptime.textContent = `${formatPercent(percentOf(records))} uptime`;

	if (item.classList.contains("is-expanded")) renderDetails(item, history);
}

async function start() {
	const list = document.getElementById("status-list");
	let config;
	try {
		config = await loadConfig();
	} catch {
		const item = document.createElement("li");
		item.className = "status-item status-item--down";
		item.textContent = "Impossible de charger config.json (servez le dossier website en HTTP)";
		list.append(item);
		return;
	}

	const urls = Array.isArray(config.websites) ? config.websites : [];
	historyData = loadHistory();
	const elements = new Map();

	for (const url of urls) {
		const el = createItem(url, list);
		el.item._elements = el;
		elements.set(url, el);
	}

	async function refresh() {
		await Promise.all(urls.map(async url => {
			const result = await checkSite(url);
			const cutoff = Date.now() - 90 * DAY_MS;
			const records = (historyData[url] || []).filter(r => r.t >= cutoff);
			records.push(result);
			historyData[url] = records.slice(-MAX_RECORDS);
			updateItem(elements.get(url), result, historyData);
		}));
		saveHistory(historyData);
	}

	await refresh();
	const interval = Math.max(5000, Number(config.refreshInterval) || 60000);
	setInterval(refresh, interval);
}

start();
