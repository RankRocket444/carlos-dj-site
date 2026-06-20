'use strict';

// ── Playlist data ─────────────────────────────────────────────────────────────
// Replace src values here when real audio files are ready.
const tracks = [
  { title: 'Neon Arrival',     src: 'https://samplelib.com/mp3/sample-3s.mp3'  },
  { title: 'Midnight Circuit', src: 'https://samplelib.com/mp3/sample-6s.mp3'  },
  { title: 'Voltage Rush',     src: 'https://samplelib.com/mp3/sample-9s.mp3'  },
  { title: 'Afterhours Bloom', src: 'https://samplelib.com/mp3/sample-12s.mp3' },
  { title: 'City Lights',      src: 'https://samplelib.com/mp3/sample-15s.mp3' },
];

// ── State ─────────────────────────────────────────────────────────────────────
let currentIndex = 0;
let isPlaying    = false;
let isSeeking    = false;

// ── DOM refs ──────────────────────────────────────────────────────────────────
const audio      = document.getElementById('audio');
const btnPlay    = document.getElementById('btn-play');
const btnPrev    = document.getElementById('btn-prev');
const btnNext    = document.getElementById('btn-next');
const progressEl = document.getElementById('progress');
const volumeEl   = document.getElementById('volume');
const elapsedEl  = document.getElementById('time-elapsed');
const totalEl    = document.getElementById('time-total');
const titleEl    = document.getElementById('player-title');
const playlistEl = document.getElementById('playlist');

// ── Helpers ───────────────────────────────────────────────────────────────────
function formatTime(secs) {
  if (!isFinite(secs) || isNaN(secs) || secs < 0) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function setFill(el, pct) {
  el.style.setProperty('--pct', `${pct}%`);
}

function highlightActive() {
  playlistEl.querySelectorAll('.playlist-item').forEach((el, i) => {
    el.classList.toggle('active', i === currentIndex);
  });
}

function setPlayIcon() {
  btnPlay.textContent = isPlaying ? '⏸' : '▶';
  btnPlay.setAttribute('aria-label', isPlaying ? 'Pause' : 'Play');
}

// ── Load a track ──────────────────────────────────────────────────────────────
function loadTrack(index, autoPlay) {
  currentIndex = index;
  audio.src    = tracks[index].src;
  audio.volume = parseFloat(volumeEl.value);

  titleEl.textContent   = tracks[index].title;
  elapsedEl.textContent = '0:00';
  totalEl.textContent   = '0:00';
  progressEl.value      = 0;
  setFill(progressEl, 0);
  highlightActive();

  if (autoPlay) {
    audio.play();
    isPlaying = true;
  } else {
    isPlaying = false;
  }
  setPlayIcon();
}

// ── Build playlist ────────────────────────────────────────────────────────────
tracks.forEach((track, i) => {
  const li = document.createElement('li');
  li.className = 'playlist-item';
  li.innerHTML = `<span class="playlist-number">${i + 1}</span>
                  <span class="playlist-name">${track.title}</span>`;
  li.addEventListener('click', () => loadTrack(i, true));
  playlistEl.appendChild(li);
});

// ── Controls ──────────────────────────────────────────────────────────────────
btnPlay.addEventListener('click', () => {
  if (isPlaying) {
    audio.pause();
    isPlaying = false;
  } else {
    audio.play();
    isPlaying = true;
  }
  setPlayIcon();
});

btnPrev.addEventListener('click', () => {
  const idx = currentIndex > 0 ? currentIndex - 1 : tracks.length - 1;
  loadTrack(idx, isPlaying);
});

btnNext.addEventListener('click', () => {
  const idx = (currentIndex + 1) % tracks.length;
  loadTrack(idx, isPlaying);
});

// ── Audio events ──────────────────────────────────────────────────────────────
audio.addEventListener('loadedmetadata', () => {
  totalEl.textContent = formatTime(audio.duration);
});

audio.addEventListener('timeupdate', () => {
  if (isSeeking) return;
  elapsedEl.textContent = formatTime(audio.currentTime);
  if (isFinite(audio.duration) && audio.duration > 0) {
    const pct = (audio.currentTime / audio.duration) * 100;
    progressEl.value = pct;
    setFill(progressEl, pct);
  }
});

audio.addEventListener('ended', () => {
  const next = (currentIndex + 1) % tracks.length;
  loadTrack(next, true);
});

// ── Seeking ───────────────────────────────────────────────────────────────────
progressEl.addEventListener('mousedown',  () => { isSeeking = true; });
progressEl.addEventListener('touchstart', () => { isSeeking = true; }, { passive: true });

progressEl.addEventListener('input', () => {
  const pct = parseFloat(progressEl.value);
  setFill(progressEl, pct);
  if (isFinite(audio.duration) && audio.duration > 0) {
    elapsedEl.textContent = formatTime((pct / 100) * audio.duration);
  }
});

progressEl.addEventListener('change', () => {
  isSeeking = false;
  const pct = parseFloat(progressEl.value);
  if (isFinite(audio.duration) && audio.duration > 0) {
    audio.currentTime = (pct / 100) * audio.duration;
  }
});

// ── Volume ────────────────────────────────────────────────────────────────────
audio.volume = parseFloat(volumeEl.value);
setFill(volumeEl, parseFloat(volumeEl.value) * 100);

volumeEl.addEventListener('input', () => {
  const val = parseFloat(volumeEl.value);
  audio.volume = val;
  setFill(volumeEl, val * 100);
});

// ── Init ──────────────────────────────────────────────────────────────────────
// Load first track into the player but do not autoplay.
loadTrack(0, false);
