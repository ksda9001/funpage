import { Circle, Eraser, Play, Repeat2, Waves, createIcons } from 'lucide';
import './styles.css';

const canvas = document.querySelector('#stage');
const ctx = canvas.getContext('2d');
const startButton = document.querySelector('#startButton');
const ambientButton = document.querySelector('#ambientButton');
const recordButton = document.querySelector('#recordButton');
const playbackButton = document.querySelector('#playbackButton');
const clearButton = document.querySelector('#clearButton');
const scaleSelect = document.querySelector('#scaleSelect');
const tempoSlider = document.querySelector('#tempoSlider');
const driftToggle = document.querySelector('#driftToggle');
const statusText = document.querySelector('#statusText');
const noteStrip = document.querySelector('#noteStrip');

createIcons({
  icons: {
    Circle,
    Eraser,
    Play,
    Repeat2,
    Waves
  }
});

const NOTE_KEYS = 'QWERTYUIOPASDFGHJKLZXCVBNM'.split('');
const SCALES = {
  pentatonic: [0, 2, 4, 7, 9, 12, 14, 16],
  lydian: [0, 2, 4, 6, 7, 9, 11, 12],
  minor: [0, 2, 3, 5, 7, 8, 10, 12],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7]
};

const palettes = [
  ['#f72585', '#4cc9f0', '#ffd166', '#8ac926', '#f8f7ff'],
  ['#00f5d4', '#fee440', '#f15bb5', '#9b5de5', '#ffffff'],
  ['#ff6b35', '#1b998b', '#f7f052', '#e84855', '#f4f1de'],
  ['#56cfe1', '#ffbe0b', '#fb5607', '#ff006e', '#f6fff8']
];

const state = {
  audio: null,
  master: null,
  delay: null,
  delayFeedback: null,
  filter: null,
  ambientGain: null,
  ambientOscillators: [],
  ambientOn: false,
  started: false,
  recording: false,
  playbackOn: false,
  recordStart: 0,
  recorded: [],
  playbackTimers: [],
  paletteIndex: 0,
  notes: SCALES.pentatonic,
  tempo: 108,
  pointerDown: false,
  lastPointerNoteAt: 0,
  ripples: [],
  particles: [],
  sparks: [],
  cells: [],
  beatPhase: 0,
  lastBeatAt: 0,
  beatTimer: null,
  time: 0,
  width: 0,
  height: 0,
  dpr: 1
};

function resize() {
  state.dpr = Math.min(window.devicePixelRatio || 1, 2);
  state.width = window.innerWidth;
  state.height = window.innerHeight;
  canvas.width = Math.floor(state.width * state.dpr);
  canvas.height = Math.floor(state.height * state.dpr);
  canvas.style.width = `${state.width}px`;
  canvas.style.height = `${state.height}px`;
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  buildCells();
}

function buildCells() {
  const gap = Math.max(10, Math.min(state.width, state.height) * 0.012);
  const columns = Math.max(6, Math.min(12, Math.floor(state.width / 116)));
  const rows = Math.max(5, Math.min(8, Math.floor(state.height / 108)));
  const cellWidth = (state.width - gap * (columns + 1)) / columns;
  const cellHeight = (state.height - gap * (rows + 1)) / rows;

  state.cells = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < columns; col += 1) {
      state.cells.push({
        x: gap + col * (cellWidth + gap),
        y: gap + row * (cellHeight + gap),
        width: cellWidth,
        height: cellHeight,
        energy: 0,
        hue: (col / columns + row / rows) * 180
      });
    }
  }
}

function initNoteStrip() {
  noteStrip.innerHTML = '';
  NOTE_KEYS.slice(0, 18).forEach((key, index) => {
    const note = document.createElement('button');
    note.type = 'button';
    note.className = 'note-key';
    note.textContent = key;
    note.setAttribute('aria-label', `Play note ${key}`);
    note.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      const rect = note.getBoundingClientRect();
      triggerFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2, index, 0.8);
    });
    noteStrip.append(note);
  });
}

function createAudio() {
  const audio = new AudioContext();
  const master = audio.createGain();
  const delay = audio.createDelay(1.2);
  const delayFeedback = audio.createGain();
  const filter = audio.createBiquadFilter();
  const ambientGain = audio.createGain();

  master.gain.value = 0.78;
  delay.delayTime.value = 0.23;
  delayFeedback.gain.value = 0.28;
  filter.type = 'lowpass';
  filter.frequency.value = 4800;
  ambientGain.gain.value = 0;

  delay.connect(delayFeedback);
  delayFeedback.connect(delay);
  delay.connect(filter);
  filter.connect(master);
  ambientGain.connect(master);
  master.connect(audio.destination);

  state.audio = audio;
  state.master = master;
  state.delay = delay;
  state.delayFeedback = delayFeedback;
  state.filter = filter;
  state.ambientGain = ambientGain;
}

async function ensureAudio() {
  if (!state.audio) {
    createAudio();
  }

  if (!state.started) {
    state.started = true;
    startButton.classList.add('active');
    startButton.setAttribute('aria-label', 'Audio ready');
    statusText.textContent = 'Audio is awake.';
    pulseAmbient(true);
    scheduleBeat();
  }

  if (state.audio.state === 'suspended') {
    try {
      await state.audio.resume();
    } catch {
      statusText.textContent = 'Tap the page once more to wake audio.';
    }
  }
}

function midiToFrequency(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

function noteForIndex(index) {
  const scale = state.notes;
  const octave = Math.floor(index / scale.length);
  return 54 + scale[index % scale.length] + octave * 12;
}

function playTone(index, velocity = 0.8, pan = 0, color = palettes[state.paletteIndex][0]) {
  if (!state.audio) return;

  const now = state.audio.currentTime;
  const frequency = midiToFrequency(noteForIndex(index));
  const voice = state.audio.createOscillator();
  const shimmer = state.audio.createOscillator();
  const gain = state.audio.createGain();
  const panNode = state.audio.createStereoPanner();
  const filter = state.audio.createBiquadFilter();

  voice.type = index % 3 === 0 ? 'triangle' : 'sine';
  shimmer.type = 'sine';
  voice.frequency.setValueAtTime(frequency, now);
  shimmer.frequency.setValueAtTime(frequency * (index % 2 ? 2.01 : 1.5), now);
  shimmer.detune.setValueAtTime((index % 5) * 3, now);

  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(frequency * 2.5, now);
  filter.Q.value = 6 + velocity * 4;
  panNode.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.18 * velocity, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62 + velocity * 0.22);

  voice.connect(filter);
  shimmer.connect(filter);
  filter.connect(gain);
  gain.connect(panNode);
  panNode.connect(state.master);
  panNode.connect(state.delay);

  voice.start(now);
  shimmer.start(now);
  voice.stop(now + 1);
  shimmer.stop(now + 1);

  if (index % 7 === 0) {
    playPercussion(velocity, color);
  }
}

function playPercussion(velocity = 0.7) {
  if (!state.audio) return;

  const now = state.audio.currentTime;
  const kick = state.audio.createOscillator();
  const kickGain = state.audio.createGain();
  const noiseLength = Math.floor(state.audio.sampleRate * 0.11);
  const noiseBuffer = state.audio.createBuffer(1, noiseLength, state.audio.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  const noise = state.audio.createBufferSource();
  const noiseGain = state.audio.createGain();
  const noiseFilter = state.audio.createBiquadFilter();

  kick.type = 'sine';
  kick.frequency.setValueAtTime(150, now);
  kick.frequency.exponentialRampToValueAtTime(46, now + 0.14);
  kickGain.gain.setValueAtTime(0.16 * velocity, now);
  kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
  kick.connect(kickGain);
  kickGain.connect(state.master);
  kick.start(now);
  kick.stop(now + 0.22);

  for (let i = 0; i < noiseLength; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / noiseLength);
  }

  noise.buffer = noiseBuffer;
  noiseFilter.type = 'highpass';
  noiseFilter.frequency.value = 5200;
  noiseGain.gain.setValueAtTime(0.07 * velocity, now + 0.02);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
  noise.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(state.master);
  noise.start(now + 0.02);
}

function pulseAmbient(force = false) {
  if (!state.audio) return;

  state.ambientOn = force || !state.ambientOn;
  ambientButton.classList.toggle('active', state.ambientOn);
  const now = state.audio.currentTime;
  state.ambientGain.gain.cancelScheduledValues(now);
  state.ambientGain.gain.setTargetAtTime(state.ambientOn ? 0.14 : 0, now, 0.6);

  if (state.ambientOscillators.length === 0) {
    [42, 49, 54, 61].forEach((midi, index) => {
      const oscillator = state.audio.createOscillator();
      const gain = state.audio.createGain();
      const panner = state.audio.createStereoPanner();
      oscillator.type = index % 2 ? 'triangle' : 'sine';
      oscillator.frequency.value = midiToFrequency(midi);
      oscillator.detune.value = index * 4 - 6;
      gain.gain.value = 0.18 / (index + 1);
      panner.pan.value = index % 2 ? 0.38 : -0.38;
      oscillator.connect(gain);
      gain.connect(panner);
      panner.connect(state.ambientGain);
      oscillator.start();
      state.ambientOscillators.push({ oscillator, gain });
    });
  }
}

function scheduleBeat() {
  window.clearInterval(state.beatTimer);
  state.beatTimer = window.setInterval(() => {
    if (!state.started || !state.audio) return;
    const beatIndex = state.beatPhase % 8;
    state.beatPhase += 1;
    state.lastBeatAt = performance.now();

    if (driftToggle.checked && state.ambientOn) {
      const chordNote = [0, 2, 4, 7][beatIndex % 4] + (beatIndex > 3 ? 8 : 0);
      playTone(chordNote, beatIndex % 4 === 0 ? 0.38 : 0.18, beatIndex % 2 ? 0.45 : -0.45);
    }

    if (beatIndex === 0) {
      state.paletteIndex = (state.paletteIndex + 1) % palettes.length;
    }
  }, Math.max(200, 60000 / state.tempo));
}

function triggerFromPoint(x, y, explicitIndex = null, pressure = 0.7) {
  ensureAudio();
  const palette = palettes[state.paletteIndex];
  const normalizedX = x / state.width;
  const normalizedY = y / state.height;
  const index = explicitIndex ?? Math.floor((normalizedX * 9 + (1 - normalizedY) * 7) % 16);
  const color = palette[index % palette.length];
  const velocity = Math.max(0.25, Math.min(1, pressure + (1 - normalizedY) * 0.34));

  playTone(index, velocity, normalizedX * 2 - 1, color);
  addRipple(x, y, color, index, velocity);
  wakeCells(x, y, color);

  if (state.recording) {
    state.recorded.push({
      t: performance.now() - state.recordStart,
      x: normalizedX,
      y: normalizedY,
      index,
      pressure
    });
  }
}

function addRipple(x, y, color, index, velocity) {
  state.ripples.push({
    x,
    y,
    color,
    radius: 6,
    life: 1,
    speed: 4.2 + velocity * 5.8,
    line: 2 + velocity * 3
  });

  const count = 14 + Math.round(velocity * 16);
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + index * 0.2;
    const speed = 1.2 + Math.random() * 5.2;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 2 + Math.random() * 4,
      color,
      life: 0.75 + Math.random() * 0.45,
      spin: Math.random() * 8 - 4
    });
  }
}

function wakeCells(x, y, color) {
  state.cells.forEach((cell) => {
    const cx = cell.x + cell.width / 2;
    const cy = cell.y + cell.height / 2;
    const distance = Math.hypot(cx - x, cy - y);
    const influence = Math.max(0, 1 - distance / 360);
    if (influence > 0) {
      cell.energy = Math.max(cell.energy, influence);
      cell.color = color;
    }
  });
}

function toggleRecording() {
  ensureAudio();
  state.recording = !state.recording;
  recordButton.classList.toggle('recording', state.recording);
  if (state.recording) {
    state.recorded = [];
    state.recordStart = performance.now();
    statusText.textContent = 'Recording your pattern...';
  } else {
    statusText.textContent = state.recorded.length ? `${state.recorded.length} gestures captured.` : 'Recording stopped.';
  }
}

function togglePlayback() {
  ensureAudio();
  if (state.playbackOn) {
    stopPlayback();
    return;
  }

  if (state.recorded.length === 0) {
    statusText.textContent = 'Record a few taps first.';
    return;
  }

  state.playbackOn = true;
  playbackButton.classList.add('active');
  statusText.textContent = 'Playing your loop.';
  const duration = Math.max(1200, state.recorded[state.recorded.length - 1].t + 520);

  const loop = () => {
    if (!state.playbackOn) return;
    state.recorded.forEach((event) => {
      const timer = window.setTimeout(() => {
        triggerFromPoint(event.x * state.width, event.y * state.height, event.index, event.pressure);
      }, event.t);
      state.playbackTimers.push(timer);
    });

    const loopTimer = window.setTimeout(loop, duration);
    state.playbackTimers.push(loopTimer);
  };

  loop();
}

function stopPlayback() {
  state.playbackOn = false;
  playbackButton.classList.remove('active');
  state.playbackTimers.forEach((timer) => window.clearTimeout(timer));
  state.playbackTimers = [];
  statusText.textContent = 'Playback stopped.';
}

function clearEverything() {
  stopPlayback();
  state.recorded = [];
  state.ripples = [];
  state.particles = [];
  state.cells.forEach((cell) => {
    cell.energy = 0;
  });
  statusText.textContent = 'Fresh canvas. Make it bloom again.';
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, state.width, state.height);
  gradient.addColorStop(0, '#10151f');
  gradient.addColorStop(0.42, '#172229');
  gradient.addColorStop(1, '#1c171f');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, state.width, state.height);

  const palette = palettes[state.paletteIndex];
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.12;
  for (let i = 0; i < palette.length; i += 1) {
    const x = state.width * (0.18 + i * 0.18 + Math.sin(state.time * 0.00025 + i) * 0.04);
    const y = state.height * (0.22 + Math.cos(state.time * 0.0002 + i * 2) * 0.1);
    const radius = Math.max(state.width, state.height) * (0.24 + i * 0.03);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, palette[i]);
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, state.width, state.height);
  }
  ctx.restore();
}

function drawCells() {
  ctx.save();
  ctx.lineWidth = 1;
  state.cells.forEach((cell, index) => {
    const lift = cell.energy;
    const x = cell.x;
    const y = cell.y - lift * 8;
    const radius = 12;
    const color = cell.color || palettes[state.paletteIndex][index % palettes[state.paletteIndex].length];

    ctx.globalAlpha = 0.1 + lift * 0.42;
    ctx.fillStyle = color;
    roundRect(ctx, x, y, cell.width, cell.height, radius);
    ctx.fill();

    ctx.globalAlpha = 0.24 + lift * 0.5;
    ctx.strokeStyle = color;
    roundRect(ctx, x, y, cell.width, cell.height, radius);
    ctx.stroke();

    ctx.globalAlpha = 0.08 + lift * 0.24;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + cell.width * 0.12, y + cell.height * 0.5, cell.width * 0.76, 1 + lift * 4);

    cell.energy *= 0.92;
  });
  ctx.restore();
}

function drawRipples() {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  state.ripples = state.ripples.filter((ripple) => ripple.life > 0.01);
  state.ripples.forEach((ripple) => {
    ripple.radius += ripple.speed;
    ripple.life *= 0.94;
    ctx.globalAlpha = ripple.life;
    ctx.strokeStyle = ripple.color;
    ctx.lineWidth = ripple.line;
    ctx.beginPath();
    ctx.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
    ctx.stroke();
  });

  state.particles = state.particles.filter((particle) => particle.life > 0.01);
  state.particles.forEach((particle) => {
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.vy += 0.035;
    particle.vx *= 0.992;
    particle.life *= 0.96;
    ctx.save();
    ctx.translate(particle.x, particle.y);
    ctx.rotate(state.time * 0.001 * particle.spin);
    ctx.globalAlpha = particle.life;
    ctx.fillStyle = particle.color;
    ctx.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size);
    ctx.restore();
  });

  ctx.restore();
}

function drawWave() {
  const palette = palettes[state.paletteIndex];
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let lane = 0; lane < 3; lane += 1) {
    ctx.beginPath();
    const baseY = state.height * (0.72 + lane * 0.065);
    for (let x = 0; x <= state.width; x += 12) {
      const beat = Math.max(0, 1 - (performance.now() - state.lastBeatAt) / 380);
      const y =
        baseY +
        Math.sin(x * 0.012 + state.time * 0.001 + lane * 1.8) * (16 + lane * 7) +
        Math.sin(x * 0.03 - state.time * 0.0015) * 8 * beat;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.globalAlpha = 0.26;
    ctx.strokeStyle = palette[(lane + 1) % palette.length];
    ctx.lineWidth = 2 + lane;
    ctx.stroke();
  }
  ctx.restore();
}

function roundRect(context, x, y, width, height, radius) {
  const safeRadius = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + safeRadius, y);
  context.arcTo(x + width, y, x + width, y + height, safeRadius);
  context.arcTo(x + width, y + height, x, y + height, safeRadius);
  context.arcTo(x, y + height, x, y, safeRadius);
  context.arcTo(x, y, x + width, y, safeRadius);
  context.closePath();
}

function frame(time) {
  state.time = time;
  drawBackground();
  drawCells();
  drawWave();
  drawRipples();
  window.requestAnimationFrame(frame);
}

function onPointerDown(event) {
  if (event.target.closest('button, select, input, label')) return;
  state.pointerDown = true;
  const pressure = event.pressure && event.pressure > 0 ? event.pressure : 0.72;
  triggerFromPoint(event.clientX, event.clientY, null, pressure);
}

function onPointerMove(event) {
  if (event.target.closest('button, select, input, label')) return;
  if (!state.pointerDown) return;
  const now = performance.now();
  if (now - state.lastPointerNoteAt < 82) return;
  state.lastPointerNoteAt = now;
  const pressure = event.pressure && event.pressure > 0 ? event.pressure : 0.52;
  triggerFromPoint(event.clientX, event.clientY, null, pressure);
}

function onKeyDown(event) {
  if (event.repeat) return;
  const key = event.key.toUpperCase();
  const index = NOTE_KEYS.indexOf(key);
  if (index === -1) return;
  event.preventDefault();
  const x = state.width * (0.14 + (index % 9) * 0.09);
  const y = state.height * (0.28 + Math.floor(index / 9) * 0.19);
  triggerFromPoint(x, y, index, 0.88);
  const keyButton = [...noteStrip.children].find((button) => button.textContent === key);
  if (keyButton) {
    keyButton.classList.add('active');
    window.setTimeout(() => keyButton.classList.remove('active'), 180);
  }
}

function bindEvents() {
  window.addEventListener('resize', resize);
  window.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', () => {
    state.pointerDown = false;
  });
  window.addEventListener('pointercancel', () => {
    state.pointerDown = false;
  });
  window.addEventListener('keydown', onKeyDown);

  startButton.addEventListener('click', ensureAudio);
  ambientButton.addEventListener('click', () => {
    const wasStarted = state.started;
    ensureAudio().then(() => {
      if (wasStarted) pulseAmbient();
    });
  });
  recordButton.addEventListener('click', toggleRecording);
  playbackButton.addEventListener('click', togglePlayback);
  clearButton.addEventListener('click', clearEverything);

  scaleSelect.addEventListener('change', () => {
    state.notes = SCALES[scaleSelect.value];
    statusText.textContent = `${scaleSelect.options[scaleSelect.selectedIndex].text} scale selected.`;
  });

  tempoSlider.addEventListener('input', () => {
    state.tempo = Number(tempoSlider.value);
    statusText.textContent = `${state.tempo} BPM`;
    if (state.started) {
      scheduleBeat();
    }
  });
}

resize();
initNoteStrip();
bindEvents();
window.requestAnimationFrame(frame);
