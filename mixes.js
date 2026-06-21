'use strict';

// ── Playlist data ─────────────────────────────────────────────────────────────
// Replace src values here when real audio files are ready.
const tracks = [
  { title: 'Neon Arrival',     src: './audio/track-01.mp3'},
  { title: 'Midnight Circuit', src: './audio/track-02.mp3'},
  { title: 'Voltage Rush',     src: './audio/track-03.mp3'},
  { title: 'Afterhours Bloom', src: './audio/track-04.mp3'},
  { title: 'City Lights',      src: './audio/track-05.mp3'},
];

// ── State ─────────────────────────────────────────────────────────────────────
let currentIndex    = 0;
let isPlaying       = false;
let isSeeking       = false;
let isTransitioning = false;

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
const canvas     = document.getElementById('waveform');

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
  const icon = isPlaying ? '\u23F8\uFE0E' : '\u25B6\uFE0E';
  const label = isPlaying ? 'Pause' : 'Play';
  btnPlay.textContent = icon;
  btnPlay.setAttribute('aria-label', label);
  btnPlaySticky.textContent = icon;
  btnPlaySticky.setAttribute('aria-label', label);
}

// ── Waveform (Web Audio API) ──────────────────────────────────────────────────
let audioCtx    = null;
let analyser    = null;
let freqData    = null;
let animFrameId = null;

const canvasCtx = canvas.getContext('2d');
const BAR_WIDTH = 3;
const BAR_GAP   = 1;

function resizeCanvas() {
  canvas.width  = canvas.offsetWidth  || 600;
  canvas.height = canvas.offsetHeight || 72;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// Creates AudioContext and wires source → analyser → destination exactly once.
// Safe to call from any play path; subsequent calls only resume a suspended context.
function initAudio() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return;
  }
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    freqData = new Uint8Array(analyser.frequencyBinCount);
    const source = audioCtx.createMediaElementSource(audio);
    source.connect(analyser);
    analyser.connect(audioCtx.destination);
  } catch (err) {
    console.warn('Web Audio API unavailable:', err);
    audioCtx = null;
    analyser  = null;
  }
}

function drawWaveform() {
  animFrameId = requestAnimationFrame(drawWaveform);
  analyser.getByteFrequencyData(freqData);

  const W = canvas.width;
  const H = canvas.height;
  canvasCtx.clearRect(0, 0, W, H);

  const barCount = Math.floor(W / (BAR_WIDTH + BAR_GAP));
  const step     = Math.max(1, Math.floor(analyser.frequencyBinCount / barCount));

  const gradient = canvasCtx.createLinearGradient(0, H, 0, 0);
  gradient.addColorStop(0, 'rgba(139, 92, 246, 0.9)');
  gradient.addColorStop(1, 'rgba(236, 72, 153, 0.8)');
  canvasCtx.fillStyle = gradient;

  for (let i = 0; i < barCount; i++) {
    const value = freqData[i * step] / 255;
    const barH  = Math.max(2, value * H);
    canvasCtx.fillRect(i * (BAR_WIDTH + BAR_GAP), H - barH, BAR_WIDTH, barH);
  }
}

// Starts the animation loop only after a successful audio.play() resolution.
function startWaveform() {
  if (!analyser || animFrameId !== null) return;
  drawWaveform();
}

function stopWaveform() {
  if (animFrameId !== null) {
    cancelAnimationFrame(animFrameId);
    animFrameId = null;
  }
}

// ── Skip transition ───────────────────────────────────────────────────────────

function fadeVolume(targetVol, duration, onComplete) {
  const startVol  = audio.volume;
  const startTime = performance.now();
  function step(now) {
    const pct  = Math.min((now - startTime) / duration, 1);
    audio.volume = startVol + (targetVol - startVol) * pct;
    if (pct < 1) {
      requestAnimationFrame(step);
    } else {
      audio.volume = targetVol;
      if (onComplete) onComplete();
    }
  }
  requestAnimationFrame(step);
}

// Fade out → load next/prev track → fade in.
// When paused, falls through to the existing direct-load behavior.
function skipWithFade(idx) {
  if (isTransitioning) return;
  if (!isPlaying) {
    loadTrack(idx, false);
    return;
  }
  isTransitioning = true;
  const userVol = parseFloat(volumeEl.value);
  fadeVolume(0, 250, () => {
    loadTrack(idx, true);
    // Override the volume restored by loadTrack so the fade-in has full range.
    audio.volume = 0;
    fadeVolume(userVol, 250, () => {
      audio.volume    = userVol; // guarantee exact restoration
      isTransitioning = false;
    });
  });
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
    initAudio();
    audio.play().then(() => startWaveform()).catch(() => {});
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
    stopWaveform();
  } else {
    initAudio();
    audio.play().then(() => startWaveform()).catch(() => {});
    isPlaying = true;
  }
  setPlayIcon();
});

btnPrev.addEventListener('click', () => {
  const idx = currentIndex > 0 ? currentIndex - 1 : tracks.length - 1;
  skipWithFade(idx);
});

btnNext.addEventListener('click', () => {
  const idx = (currentIndex + 1) % tracks.length;
  skipWithFade(idx);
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
    stopWaveform();
  } else {
    initAudio();
    audio.play().then(() => startWaveform()).catch(() => {});
    isPlaying = true;
  }
  setPlayIcon();
});

// ── Sticky previous / next ────────────────────────────────────────────────────
btnPrevSticky.addEventListener('click', () => {
  const idx = currentIndex > 0 ? currentIndex - 1 : tracks.length - 1;
  skipWithFade(idx);
});

btnNextSticky.addEventListener('click', () => {
  const idx = (currentIndex + 1) % tracks.length;
  skipWithFade(idx);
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
