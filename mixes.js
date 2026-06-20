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

// ── Sticky player refs ────────────────────────────────────────────────────────
const stickyEl       = document.getElementById('player-sticky');
const stickyTitleEl  = document.getElementById('player-title-sticky');
const stickyProgress = document.getElementById('progress-sticky');
const stickyVolume   = document.getElementById('volume-sticky');
const btnPlaySticky  = document.getElementById('btn-play-sticky');
const btnPrevSticky  = document.getElementById('btn-prev-sticky');
const btnNextSticky  = document.getElementById('btn-next-sticky');
const btnExpand      = document.getElementById('btn-expand');
const sentinel       = document.getElementById('player-sentinel');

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

// Updates both the in-page and sticky play/pause buttons together
function setPlayIcon() {
  const icon  = isPlaying ? '⏸' : '▶';
  const label = isPlaying ? 'Pause' : 'Play';
  btnPlay.textContent = icon;
  btnPlay.setAttribute('aria-label', label);
  btnPlaySticky.textContent = icon;
  btnPlaySticky.setAttribute('aria-label', label);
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

  // Keep sticky bar in sync
  stickyTitleEl.textContent = tracks[index].title;
  stickyProgress.value      = 0;
  setFill(stickyProgress, 0);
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

// ── In-page controls ──────────────────────────────────────────────────────────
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
    // Keep sticky progress bar in sync
    stickyProgress.value = pct;
    setFill(stickyProgress, pct);
  }
});

audio.addEventListener('ended', () => {
  const next = (currentIndex + 1) % tracks.length;
  loadTrack(next, true);
});

// ── In-page seeking ───────────────────────────────────────────────────────────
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

// ── In-page volume ────────────────────────────────────────────────────────────
audio.volume = parseFloat(volumeEl.value);
setFill(volumeEl, parseFloat(volumeEl.value) * 100);

volumeEl.addEventListener('input', () => {
  const val = parseFloat(volumeEl.value);
  audio.volume = val;
  setFill(volumeEl, val * 100);
  // Keep sticky volume slider in sync
  stickyVolume.value = val;
  setFill(stickyVolume, val * 100);
});

// ── Init ──────────────────────────────────────────────────────────────────────
loadTrack(0, false);

// ── Sticky play / pause ───────────────────────────────────────────────────────
btnPlaySticky.addEventListener('click', () => {
  if (isPlaying) {
    audio.pause();
    isPlaying = false;
  } else {
    audio.play();
    isPlaying = true;
  }
  setPlayIcon();
});

// ── Sticky previous / next ────────────────────────────────────────────────────
btnPrevSticky.addEventListener('click', () => {
  const idx = currentIndex > 0 ? currentIndex - 1 : tracks.length - 1;
  loadTrack(idx, isPlaying);
});

btnNextSticky.addEventListener('click', () => {
  const idx = (currentIndex + 1) % tracks.length;
  loadTrack(idx, isPlaying);
});

// ── Sticky seeking (shares isSeeking flag with in-page bar) ──────────────────
stickyProgress.addEventListener('mousedown',  () => { isSeeking = true; });
stickyProgress.addEventListener('touchstart', () => { isSeeking = true; }, { passive: true });

stickyProgress.addEventListener('input', () => {
  const pct = parseFloat(stickyProgress.value);
  setFill(stickyProgress, pct);
  progressEl.value = pct;
  setFill(progressEl, pct);
  if (isFinite(audio.duration) && audio.duration > 0) {
    elapsedEl.textContent = formatTime((pct / 100) * audio.duration);
  }
});

stickyProgress.addEventListener('change', () => {
  isSeeking = false;
  const pct = parseFloat(stickyProgress.value);
  if (isFinite(audio.duration) && audio.duration > 0) {
    audio.currentTime = (pct / 100) * audio.duration;
  }
});

// ── Sticky volume ─────────────────────────────────────────────────────────────
setFill(stickyVolume, parseFloat(stickyVolume.value) * 100);

stickyVolume.addEventListener('input', () => {
  const val = parseFloat(stickyVolume.value);
  audio.volume = val;
  volumeEl.value = val;
  setFill(volumeEl, val * 100);
  setFill(stickyVolume, val * 100);
});

// ── Expand / collapse ─────────────────────────────────────────────────────────
btnExpand.addEventListener('click', () => {
  const isExpanded = stickyEl.classList.toggle('player-sticky--expanded');
  btnExpand.setAttribute('aria-expanded', String(isExpanded));
  btnExpand.setAttribute('aria-label', isExpanded ? 'Collapse player' : 'Expand player');
});

// ── IntersectionObserver: show sticky bar when in-page player scrolls away ───
const observer = new IntersectionObserver(
  ([entry]) => {
    if (!entry.isIntersecting) {
      stickyEl.classList.add('player-sticky--visible');
    } else {
      stickyEl.classList.remove('player-sticky--visible');
      // Always reset to compact when the in-page player comes back into view
      stickyEl.classList.remove('player-sticky--expanded');
      btnExpand.setAttribute('aria-expanded', 'false');
      btnExpand.setAttribute('aria-label', 'Expand player');
    }
  },
  { threshold: 0 }
);

observer.observe(sentinel);
