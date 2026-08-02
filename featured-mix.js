'use strict';

(function () {
  const TRACK_SRC   = './audio/track-05.mp3';
  const TRACK_TITLE = 'City Lights';

  const audio      = document.getElementById('featured-audio');
  const player     = document.getElementById('featured-player');
  const titleEl    = document.getElementById('featured-player-title');
  const canvas     = document.getElementById('featured-waveform');
  const progressEl = document.getElementById('featured-progress');
  const volumeEl   = document.getElementById('featured-volume');
  const elapsedEl  = document.getElementById('featured-current-time');
  const totalEl    = document.getElementById('featured-duration');
  const btnPlay    = document.getElementById('featured-play');

  // Bail out quietly if this page doesn't have the Featured Mix markup
  if (!audio || !player || !titleEl || !canvas || !progressEl || !volumeEl || !elapsedEl || !totalEl || !btnPlay) {
    return;
  }

  let isPlaying = false;
  let isSeeking = false;

  function formatTime(secs) {
    if (!isFinite(secs) || isNaN(secs) || secs < 0) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  function setFill(el, pct) {
    el.style.setProperty('--pct', `${pct}%`);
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

  // ── Play / pause icon + label ─────────────────────────────────────────────────
  function setPlayIcon() {
    const icon  = isPlaying ? '⏸︎' : '▶︎';
    const label = isPlaying ? 'Pause' : 'Play';
    btnPlay.textContent = icon;
    btnPlay.setAttribute('aria-label', label);
  }

  // ── Init (no autoplay) ────────────────────────────────────────────────────────
  titleEl.textContent = TRACK_TITLE;
  audio.src    = TRACK_SRC;
  audio.volume = parseFloat(volumeEl.value);
  setFill(volumeEl, parseFloat(volumeEl.value) * 100);
  setPlayIcon();

  // ── Play / pause ──────────────────────────────────────────────────────────────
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

  // ── Metadata / progress ───────────────────────────────────────────────────────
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
    isPlaying = false;
    stopWaveform();
    setPlayIcon();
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
  volumeEl.addEventListener('input', () => {
    const val = parseFloat(volumeEl.value);
    audio.volume = val;
    setFill(volumeEl, val * 100);
  });
})();
