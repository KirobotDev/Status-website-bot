/* From Uiverse.io by hoshikawamaki - https://uiverse.io/hoshikawamaki/pretty-panther-5
MIT License, Copyright (c) hoshikawamaki (Haruhi Yunona) */
const VINYL_SVG = `
<svg width="128" height="128" viewBox="0 0 128 128" class="sp-player__vinyl">
	<svg>
		<rect width="128" height="128" fill="black"></rect>
		<circle cx="20" cy="20" r="2" fill="white"></circle>
		<circle cx="40" cy="30" r="2" fill="white"></circle>
		<circle cx="60" cy="10" r="2" fill="white"></circle>
		<circle cx="80" cy="40" r="2" fill="white"></circle>
		<circle cx="100" cy="20" r="2" fill="white"></circle>
		<circle cx="120" cy="50" r="2" fill="white"></circle>
		<circle cx="90" cy="30" r="10" fill="white" fill-opacity="0.5"></circle>
		<circle cx="90" cy="30" r="8" fill="white"></circle>
		<path d="M0 128 Q32 64 64 128 T128 128" fill="purple" stroke="black" stroke-width="1"></path>
		<path d="M0 128 Q32 48 64 128 T128 128" fill="mediumpurple" stroke="black" stroke-width="1"></path>
		<path d="M0 128 Q32 32 64 128 T128 128" fill="rebeccapurple" stroke="black" stroke-width="1"></path>
		<path d="M0 128 Q16 64 32 128 T64 128" fill="purple" stroke="black" stroke-width="1"></path>
		<path d="M64 128 Q80 64 96 128 T128 128" fill="mediumpurple" stroke="black" stroke-width="1"></path>
	</svg>
</svg>`;

const ICONS = {
	repeat: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>',
	shuffle: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"></polyline><line x1="4" y1="20" x2="21" y2="3"></line><polyline points="21 16 21 21 16 21"></polyline><line x1="15" y1="15" x2="21" y2="21"></line><line x1="4" y1="4" x2="9" y2="9"></line></svg>',
	prev: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="19 20 9 12 19 4 19 20"></polygon><line x1="5" y1="19" x2="5" y2="5"></line></svg>',
	play: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>',
	pause: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>',
	next: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 4 15 12 5 20 5 4"></polygon><line x1="19" y1="5" x2="19" y2="19"></line></svg>',
	volume: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>',
	mute: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>'
};

function el(tag, className, text) {
	const node = document.createElement(tag);
	if (className) node.className = className;
	if (text !== undefined) node.textContent = text;
	return node;
}

function iconButton(className, icon, label) {
	const button = el("button", className);
	button.type = "button";
	button.setAttribute("aria-label", label);
	button.innerHTML = icon;
	return button;
}

function formatTime(seconds) {
	if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
	const total = Math.floor(seconds);
	return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

async function loadTracks() {
	try {
		const response = await fetch("./config.json", { cache: "no-store" });
		if (!response.ok) return [];
		const config = await response.json();
		return Array.isArray(config.music) ? config.music.filter(t => t && t.src) : [];
	} catch {
		return [];
	}
}

function initPlayer(tracks) {
	const audio = new Audio();
	audio.preload = "metadata";
	audio.volume = 0.7;
	let index = 0;
	let shuffle = false;
	let lastVolume = 0.7;

	const root = el("div", "sp-player");

	const discTop = el("div", "sp-player__disc-top");
	discTop.innerHTML = VINYL_SVG;
	discTop.append(el("div", "sp-player__hole"));

	const card = el("div", "sp-player__card");

	const discMini = el("div", "sp-player__disc-mini");
	discMini.innerHTML = VINYL_SVG.replace('width="128" height="128"', 'width="96" height="96"');
	discMini.append(el("div", "sp-player__hole sp-player__hole--mini"));

	const head = el("div", "sp-player__head");
	const meta = el("div", "sp-player__meta");
	const title = el("p", "sp-player__title", "Aucune musique");
	const artist = el("p", "sp-player__artist", "Ajoute tes MP3 dans config.json");
	meta.append(title, artist);
	head.append(meta);

	const progressRow = el("div", "sp-player__progress-row");
	const timeLeft = el("span", "sp-player__time", "0:00");
	const seek = el("input", "sp-player__seek");
	seek.type = "range";
	seek.min = "0";
	seek.max = "100";
	seek.step = "0.1";
	seek.value = "0";
	seek.setAttribute("aria-label", "Progression");
	const timeRight = el("span", "sp-player__time", "0:00");
	progressRow.append(timeLeft, seek, timeRight);

	const controls = el("div", "sp-player__controls");
	const mode = iconButton("sp-player__mode", ICONS.repeat, "Répéter / Aléatoire");
	const prev = iconButton("sp-player__ctrl", ICONS.prev, "Précédent");
	const play = iconButton("sp-player__ctrl sp-player__ctrl--play", ICONS.play, "Lire / Pause");
	const next = iconButton("sp-player__ctrl", ICONS.next, "Suivant");
	const volumeGroup = el("div", "sp-player__volume-group");
	const mute = iconButton("sp-player__volume-btn", ICONS.volume, "Couper le son");
	const volume = el("input", "sp-player__volume");
	volume.type = "range";
	volume.min = "0";
	volume.max = "1";
	volume.step = "0.01";
	volume.value = String(audio.volume);
	volume.setAttribute("aria-label", "Volume");
	volumeGroup.append(mute, volume);
	controls.append(mode, prev, play, next, volumeGroup);

	card.append(discMini, head, progressRow, controls);
	root.append(discTop, card);
	document.body.append(root);

	function updateTime() {
		const percent = audio.duration ? (audio.currentTime / audio.duration) * 100 : 0;
		seek.value = String(percent);
		seek.style.setProperty("--progress", `${percent}%`);
		timeLeft.textContent = formatTime(audio.currentTime);
		timeRight.textContent = formatTime(audio.duration);
	}

	function setPlayIcon(playing) {
		play.innerHTML = playing ? ICONS.pause : ICONS.play;
	}

	function selectTrack(i, autoplay = true, random = false) {
		if (!tracks.length) return;
		index = random ? Math.floor(Math.random() * tracks.length) : (i + tracks.length) % tracks.length;
		const track = tracks[index];
		audio.src = track.src;
		title.textContent = track.title || track.src;
		artist.textContent = track.artist || "WebStatus";
		updateTime();
		if (autoplay) audio.play().catch(() => {});
	}

	function togglePlay() {
		if (!tracks.length) return;
		if (!audio.src) {
			selectTrack(index);
			return;
		}
		if (audio.paused) audio.play().catch(() => {});
		else audio.pause();
	}

	function updateVolumeUI() {
		const level = audio.muted ? 0 : audio.volume;
		volume.value = String(level);
		volume.style.setProperty("--progress", `${level * 100}%`);
		mute.innerHTML = audio.muted ? ICONS.mute : ICONS.volume;
	}

	play.addEventListener("click", togglePlay);
	prev.addEventListener("click", () => selectTrack(index - 1));
	next.addEventListener("click", () => selectTrack(index + 1));
	mode.addEventListener("click", () => {
		shuffle = !shuffle;
		root.classList.toggle("is-shuffle", shuffle);
		mode.innerHTML = shuffle ? ICONS.shuffle : ICONS.repeat;
	});

	volume.addEventListener("input", () => {
		audio.volume = Number(volume.value);
		audio.muted = audio.volume === 0;
		if (audio.volume > 0) lastVolume = audio.volume;
		updateVolumeUI();
	});

	mute.addEventListener("click", () => {
		if (audio.muted || audio.volume === 0) {
			audio.muted = false;
			audio.volume = lastVolume || 0.7;
		} else {
			lastVolume = audio.volume;
			audio.muted = true;
		}
		updateVolumeUI();
	});

	seek.addEventListener("input", () => {
		if (audio.duration) audio.currentTime = (Number(seek.value) / 100) * audio.duration;
		updateTime();
	});

	audio.addEventListener("play", () => setPlayIcon(true));
	audio.addEventListener("pause", () => setPlayIcon(false));
	audio.addEventListener("timeupdate", updateTime);
	audio.addEventListener("loadedmetadata", updateTime);
	audio.addEventListener("ended", () => {
		if (tracks.length > 1) selectTrack(index + 1, true, shuffle);
		else if (tracks.length === 1) {
			audio.currentTime = 0;
			audio.play().catch(() => {});
		} else {
			setPlayIcon(false);
		}
	});
	audio.addEventListener("error", () => {
		title.textContent = "Erreur de lecture";
		setPlayIcon(false);
	});

	updateVolumeUI();

	if (tracks.length) {
		title.textContent = tracks[0].title || tracks[0].src;
		artist.textContent = tracks[0].artist || "WebStatus";
		audio.src = tracks[0].src;
	}
}

loadTracks().then(initPlayer);
