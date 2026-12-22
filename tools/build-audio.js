/**
 * Sintetizza gli effetti sonori in WAV (44.1 kHz, mono 16 bit).
 *
 * Si generano qui invece di scaricarli: zero licenze da verificare, file
 * piccolissimi, e ogni suono e' tarato sul gioco (il tick accelera con il
 * rullo che si ferma, l'alert scatter e' riconoscibile sopra il loop).
 *
 *   node tools/build-audio.js
 */

import fs from 'node:fs';
import path from 'node:path';

const SR = 44100;
const OUT = path.join(process.cwd(), 'public', 'assets', 'audio');

const clamp = (v) => Math.max(-1, Math.min(1, v));
const rnd = () => Math.random() * 2 - 1;

function buffer(seconds, sr = SR) {
  return new Float32Array(Math.ceil(seconds * sr));
}

function addTone(buf, { start = 0, dur, freq, freqEnd = freq, type = 'sine', vol = 0.3, attack = 0.004, release = 0.12, detune = 0, sr = SR }) {
  const s0 = Math.floor(start * sr);
  const n = Math.floor(dur * sr);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const f = freq + (freqEnd - freq) * t;
    phase += (2 * Math.PI * f * (1 + detune)) / sr;
    let v;
    if (type === 'sine') v = Math.sin(phase);
    else if (type === 'tri') v = (2 / Math.PI) * Math.asin(Math.sin(phase));
    else if (type === 'saw') v = ((phase / Math.PI) % 2) - 1;
    else if (type === 'square') v = Math.sin(phase) > 0 ? 1 : -1;
    else v = Math.sin(phase);

    const a = Math.min(1, i / Math.max(1, attack * sr));
    const r = Math.min(1, (n - i) / Math.max(1, release * sr));
    const idx = s0 + i;
    if (idx < buf.length) buf[idx] += v * vol * a * r;
  }
}

function addNoise(buf, { start = 0, dur, vol = 0.2, lp = 0.25, hp = 0.001, attack = 0.002, release = 0.1, sr = SR }) {
  const s0 = Math.floor(start * sr);
  const n = Math.floor(dur * sr);
  let low = 0;
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const white = rnd();
    low += lp * (white - low);
    const hpv = low - prev * 0 + hp * (low - prev);
    prev = low;
    const a = Math.min(1, i / Math.max(1, attack * sr));
    const r = Math.min(1, (n - i) / Math.max(1, release * sr));
    const idx = s0 + i;
    if (idx < buf.length) buf[idx] += (low + hpv * 0.4) * vol * a * r;
  }
}

/** Riverbero a convoluzione con impulso esponenziale, piu' ricco e lungo. */
function reverb(buf, mix = 0.28, decay = 0.55, sr = SR) {
  const len = Math.floor(sr * decay);
  const wet = new Float32Array(buf.length);
  for (let i = 0; i < buf.length; i++) {
    let acc = 0;
    for (let k = 1; k < 10; k++) {
      const d = Math.floor(len * (k / 10));
      if (i - d >= 0) acc += buf[i - d] * Math.pow(0.62, k);
    }
    wet[i] = acc / 5;
  }
  for (let i = 0; i < buf.length; i++) buf[i] = buf[i] * (1 - mix) + wet[i] * mix;
}

function writeWav(file, buf, gain = 1, sr = SR) {
  const peak = buf.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  const norm = peak > 0.98 ? 0.98 / peak : 1;
  const data = Buffer.alloc(44 + buf.length * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + buf.length * 2, 4);
  data.write('WAVE', 8);
  data.write('fmt ', 12);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(sr, 24);
  data.writeUInt32LE(sr * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(buf.length * 2, 40);
  for (let i = 0; i < buf.length; i++) {
    data.writeInt16LE(Math.round(clamp(buf[i] * norm * gain) * 32767), 44 + i * 2);
  }
  fs.writeFileSync(file, data);
  return data.length;
}

fs.mkdirSync(OUT, { recursive: true });

const files = {};

// 1. Loop dei rulli: sibilo meccanico continuo, senza attacchi (loopabile).
{
  const b = buffer(2.0);
  addNoise(b, { dur: 2.0, vol: 0.16, lp: 0.08, attack: 0.25, release: 0.25 });
  addTone(b, { dur: 2.0, freq: 62, vol: 0.05, attack: 0.3, release: 0.3, type: 'tri' });
  addTone(b, { dur: 2.0, freq: 124.5, vol: 0.03, attack: 0.3, release: 0.3, type: 'sine' });
  // piccoli click meccanici periodici
  for (let t = 0.05; t < 2.0; t += 0.062) {
    addNoise(b, { start: t, dur: 0.012, vol: 0.05, lp: 0.6, release: 0.01 });
  }
  files['reel-loop.wav'] = writeWav(path.join(OUT, 'reel-loop.wav'), b, 0.85);
}

// 2. Tick: il rullo che passa su un simbolo (accelerato fino allo stop).
{
  const b = buffer(0.09);
  addNoise(b, { dur: 0.02, vol: 0.35, lp: 0.85, release: 0.015 });
  addTone(b, { dur: 0.06, freq: 2600, freqEnd: 1700, vol: 0.16, type: 'sine', release: 0.05 });
  files['tick.wav'] = writeWav(path.join(OUT, 'tick.wav'), b, 0.7);
}

// 3. Stop rullo: tonfo sordo + click.
{
  const b = buffer(0.35);
  addTone(b, { dur: 0.28, freq: 150, freqEnd: 58, vol: 0.5, type: 'sine', release: 0.25 });
  addNoise(b, { dur: 0.08, vol: 0.25, lp: 0.5, release: 0.07 });
  addTone(b, { start: 0.02, dur: 0.12, freq: 900, freqEnd: 400, vol: 0.1, type: 'tri', release: 0.1 });
  files['reel-stop.wav'] = writeWav(path.join(OUT, 'reel-stop.wav'), b, 0.9);
}

// 4. Scatter: campanello d'allerta a due note, tagliente sopra il loop.
{
  const b = buffer(1.1);
  addTone(b, { dur: 0.7, freq: 1318.5, vol: 0.3, type: 'sine', release: 0.65 });
  addTone(b, { start: 0.09, dur: 0.9, freq: 1975.5, vol: 0.22, type: 'sine', release: 0.85 });
  addTone(b, { dur: 0.5, freq: 659.2, vol: 0.12, type: 'tri', release: 0.45 });
  addNoise(b, { dur: 0.35, vol: 0.06, lp: 0.9, release: 0.3 });
  reverb(b, 0.3, 0.4);
  files['scatter.wav'] = writeWav(path.join(OUT, 'scatter.wav'), b, 0.95);
}

// 5. Vincita piccola: arpeggio breve, piu' luminoso.
{
  const b = buffer(1.0);
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => {
    addTone(b, { start: i * 0.07, dur: 0.55, freq: f, vol: 0.24, type: 'tri', release: 0.5 });
    addTone(b, { start: i * 0.07, dur: 0.55, freq: f * 2, vol: 0.08, type: 'sine', release: 0.5 });
  });
  addTone(b, { start: 0.3, dur: 0.6, freq: 1318.5, vol: 0.14, type: 'sine', release: 0.55 });
  reverb(b, 0.28, 0.4);
  files['win.wav'] = writeWav(path.join(OUT, 'win.wav'), b, 0.9);
}

// 6. Vincita grande: fanfara.
{
  const b = buffer(1.9);
  const seq = [523.25, 659.25, 783.99, 1046.5, 1318.5];
  seq.forEach((f, i) => {
    addTone(b, { start: i * 0.1, dur: 0.6, freq: f, vol: 0.2, type: 'tri', release: 0.5 });
    addTone(b, { start: i * 0.1, dur: 0.6, freq: f * 2, vol: 0.07, type: 'sine', release: 0.5 });
  });
  addTone(b, { start: 0.5, dur: 1.2, freq: 1046.5, vol: 0.14, type: 'sine', release: 1.1 });
  addNoise(b, { start: 0.45, dur: 0.6, vol: 0.08, lp: 0.95, attack: 0.05, release: 0.5 });
  reverb(b, 0.32, 0.5);
  files['bigwin.wav'] = writeWav(path.join(OUT, 'bigwin.wav'), b, 0.95);
}

// 7. Bonus free spins: sweep in salita + accordo.
{
  const b = buffer(1.6);
  addTone(b, { dur: 0.9, freq: 220, freqEnd: 880, vol: 0.22, type: 'saw', release: 0.6 });
  [659.25, 783.99, 987.77, 1318.5].forEach((f) => {
    addTone(b, { start: 0.7, dur: 0.9, freq: f, vol: 0.13, type: 'sine', release: 0.8 });
  });
  addNoise(b, { start: 0.6, dur: 0.8, vol: 0.08, lp: 0.9, attack: 0.1, release: 0.6 });
  reverb(b, 0.3, 0.5);
  files['bonus.wav'] = writeWav(path.join(OUT, 'bonus.wav'), b, 0.95);
}

// 8. Click UI.
{
  const b = buffer(0.07);
  addNoise(b, { dur: 0.02, vol: 0.3, lp: 0.9, release: 0.018 });
  addTone(b, { dur: 0.05, freq: 1400, freqEnd: 900, vol: 0.14, type: 'sine', release: 0.04 });
  files['click.wav'] = writeWav(path.join(OUT, 'click.wav'), b, 0.6);
}

// 9. Monetina (particelle).
{
  const b = buffer(0.4);
  addTone(b, { dur: 0.22, freq: 2100, freqEnd: 2600, vol: 0.16, type: 'sine', release: 0.2 });
  addTone(b, { start: 0.03, dur: 0.25, freq: 3150, vol: 0.08, type: 'sine', release: 0.22 });
  files['coin.wav'] = writeWav(path.join(OUT, 'coin.wav'), b, 0.7);
}

// 10-12. Jingle di vincita piu' ricchi al salire dell'importo.
//   win2    vincita media       (6x-20x)
//   bigwin  vincita grande      (20x-50x, gia' esistente)
//   megawin vincita molto grande (50x-100x)
//   epicwin vincita epica       (100x+)
// 10. Vincita media: arpeggio piu' lungo con campanelle.
{
  const b = buffer(1.5);
  const seq = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568.0];
  seq.forEach((f, i) => {
    const t = i * 0.075;
    addTone(b, { start: t, dur: 0.7, freq: f, vol: 0.2, type: 'tri', release: 0.6 });
    addTone(b, { start: t, dur: 0.7, freq: f * 2, vol: 0.07, type: 'sine', release: 0.6 });
    addTone(b, { start: t, dur: 0.5, freq: f * 3, vol: 0.03, type: 'sine', release: 0.45 });
  });
  addTone(b, { start: 0.45, dur: 0.9, freq: 1046.5, vol: 0.13, type: 'sine', release: 0.85 });
  addTone(b, { start: 0.45, dur: 0.9, freq: 1318.5, vol: 0.1, type: 'sine', release: 0.85 });
  addNoise(b, { start: 0.5, dur: 0.5, vol: 0.05, lp: 0.95, attack: 0.05, release: 0.4 });
  reverb(b, 0.3, 0.45);
  files['win2.wav'] = writeWav(path.join(OUT, 'win2.wav'), b, 0.92);
}

// 11. Mega vincita: fanfara ampia con ottoni e shimmer.
{
  const b = buffer(2.6);
  const seq = [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1568.0];
  seq.forEach((f, i) => {
    const t = i * 0.085;
    addTone(b, { start: t, dur: 0.85, freq: f, vol: 0.18, type: 'tri', release: 0.7 });
    addTone(b, { start: t, dur: 0.85, freq: f, vol: 0.08, type: 'saw', release: 0.7 });
    addTone(b, { start: t, dur: 0.6, freq: f * 2, vol: 0.06, type: 'sine', release: 0.5 });
  });
  [523.25, 659.25, 783.99, 1046.5].forEach((f) => {
    addTone(b, { start: 0.7, dur: 1.5, freq: f, vol: 0.11, type: 'tri', release: 1.3 });
  });
  for (let i = 0; i < 10; i++) {
    addTone(b, { start: 0.1 + i * 0.05, dur: 0.2, freq: 1568 + (i % 3) * 220, vol: 0.05, type: 'sine', release: 0.18 });
  }
  addNoise(b, { start: 0.6, dur: 1.0, vol: 0.07, lp: 0.95, attack: 0.08, release: 0.8 });
  reverb(b, 0.33, 0.55);
  files['megawin.wav'] = writeWav(path.join(OUT, 'megawin.wav'), b, 0.95);
}

// 12. Vincita epica: fanfara trionfale con coro e rullata.
{
  const b = buffer(3.4);
  for (let i = 0; i < 16; i++) addNoise(b, { start: i * 0.035, dur: 0.06, vol: 0.05 + i * 0.006, lp: 0.5, release: 0.05 });
  const seq = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568.0, 2093.0];
  seq.forEach((f, i) => {
    const t = 0.55 + i * 0.095;
    addTone(b, { start: t, dur: 1.0, freq: f, vol: 0.17, type: 'tri', release: 0.85 });
    addTone(b, { start: t, dur: 1.0, freq: f, vol: 0.07, type: 'saw', release: 0.85 });
    addTone(b, { start: t, dur: 0.7, freq: f * 2, vol: 0.055, type: 'sine', release: 0.6 });
  });
  // coro lungo
  [261.63, 392.0, 523.25, 659.25, 783.99].forEach((f, i) => {
    addTone(b, { start: 1.05, dur: 2.1, freq: f, vol: 0.085, type: i % 2 ? 'tri' : 'sine', release: 1.7, detune: i * 0.003 });
  });
  addTone(b, { dur: 0.5, freq: 110, freqEnd: 55, vol: 0.4, type: 'sine', release: 0.4 });
  addNoise(b, { start: 0.55, dur: 1.4, vol: 0.08, lp: 0.95, attack: 0.1, release: 1.1 });
  reverb(b, 0.36, 0.6);
  files['epicwin.wav'] = writeWav(path.join(OUT, 'epicwin.wav'), b, 0.97);
}

// 13. Musica di sottofondo per mondo: un loop breve per ciascuno dei 12 mondi.
// Campionato a 22.05 kHz mono per restare leggero; il loop e' continuo.
const MSR = 22050;
function renderMusic({
  bpm, lead = [], bass = [], pad = [],
  leadType = 'tri', bassType = 'saw', leadVol = 0.16, bassVol = 0.13, padVol = 0.05,
  double = false, kick = [], hat = [], snare = [], tom = [], reverbMix = 0.22,
}) {
  const steps = lead.length || 32;
  const step = 60 / bpm / 4;
  const dur = steps * step;
  const b = buffer(dur, MSR);
  const f = (m) => 440 * 2 ** ((m - 69) / 12);
  for (let i = 0; i < steps; i++) {
    const n = lead[i];
    if (n) {
      addTone(b, { start: i * step, dur: step * 1.75, freq: f(n), type: leadType, vol: leadVol, attack: 0.008, release: step * 0.9, sr: MSR });
      if (double) addTone(b, { start: i * step, dur: step * 1.75, freq: f(n + 12), type: 'sine', vol: leadVol * 0.35, attack: 0.008, release: step * 0.9, sr: MSR });
    }
    const bn = bass[i];
    if (bn) addTone(b, { start: i * step, dur: step * 1.9, freq: f(bn), type: bassType, vol: bassVol, attack: 0.01, release: step * 0.6, sr: MSR });
  }
  for (const pn of pad) {
    addTone(b, { start: 0, dur, freq: f(pn), type: 'sine', vol: padVol, attack: 0.35, release: 0.35, sr: MSR, detune: 0.002 });
  }
  for (const i of kick) addTone(b, { start: i * step, dur: 0.22, freq: 140, freqEnd: 44, type: 'sine', vol: 0.3, attack: 0.002, release: 0.18, sr: MSR });
  for (const i of tom) addTone(b, { start: i * step, dur: 0.18, freq: 190, freqEnd: 90, type: 'tri', vol: 0.18, attack: 0.003, release: 0.15, sr: MSR });
  for (const i of hat) addNoise(b, { start: i * step, dur: 0.045, vol: 0.09, lp: 0.9, release: 0.04, sr: MSR });
  for (const i of snare) addNoise(b, { start: i * step, dur: 0.13, vol: 0.17, lp: 0.55, release: 0.1, sr: MSR });
  reverb(b, reverbMix, 0.3, MSR);
  // dissolvenza breve ai bordi per un loop senza click
  const edge = Math.floor(MSR * 0.015);
  for (let i = 0; i < edge; i++) {
    const k = i / edge;
    b[i] *= k;
    b[b.length - 1 - i] *= k;
  }
  return b;
}

const MUSIC = {
  // regale: arpeggio d'ottone su accordi maggiori
  corona: {
    bpm: 104, leadType: 'tri', double: true, leadVol: 0.15, bassType: 'tri', bassVol: 0.16,
    lead: [72, 0, 76, 0, 79, 0, 84, 0, 79, 0, 76, 0, 74, 0, 76, 0, 72, 0, 76, 0, 79, 0, 83, 0, 81, 0, 79, 0, 76, 0, 74, 0],
    bass: [48, 0, 0, 0, 0, 0, 0, 0, 55, 0, 0, 0, 0, 0, 0, 0, 53, 0, 0, 0, 0, 0, 0, 0, 55, 0, 0, 0, 0, 0, 0, 0],
    pad: [60, 64, 67], kick: [0, 8, 16, 24], hat: [2, 4, 6, 10, 12, 14, 18, 20, 22, 26, 28, 30], snare: [8, 24],
  },
  // temporale: basso pulsante e arpeggio elettrico
  tuono: {
    bpm: 128, leadType: 'saw', leadVol: 0.1, bassType: 'saw', bassVol: 0.16,
    lead: [76, 76, 79, 76, 76, 79, 83, 79, 76, 76, 79, 76, 84, 83, 79, 76, 74, 74, 77, 74, 74, 77, 81, 77, 74, 74, 77, 74, 83, 81, 77, 74],
    bass: [40, 0, 40, 0, 40, 0, 40, 0, 40, 0, 40, 0, 40, 0, 40, 0, 38, 0, 38, 0, 38, 0, 38, 0, 43, 0, 43, 0, 43, 0, 43, 0],
    pad: [64, 67, 71], kick: [0, 4, 8, 12, 16, 20, 24, 28], hat: [2, 6, 10, 14, 18, 22, 26, 30], snare: [8, 24],
  },
  // olimpo: arpa divina e coro
  olimpo: {
    bpm: 96, leadType: 'sine', double: true, leadVol: 0.17, bassType: 'tri', bassVol: 0.12, reverbMix: 0.3,
    lead: [74, 81, 86, 81, 77, 81, 84, 81, 76, 79, 83, 79, 74, 81, 86, 88, 86, 81, 74, 81, 77, 84, 81, 76, 74, 81, 86, 81, 79, 83, 86, 90],
    bass: [50, 0, 0, 0, 0, 0, 0, 0, 45, 0, 0, 0, 0, 0, 0, 0, 43, 0, 0, 0, 0, 0, 0, 0, 50, 0, 0, 0, 0, 0, 0, 0],
    pad: [62, 66, 69], hat: [4, 12, 20, 28],
  },
  // egitto: scala frigia, liuto del deserto
  egitto: {
    bpm: 98, leadType: 'tri', leadVol: 0.17, bassType: 'tri', bassVol: 0.15, reverbMix: 0.26,
    lead: [76, 77, 76, 74, 72, 74, 76, 72, 74, 76, 79, 76, 74, 72, 71, 72, 76, 77, 76, 74, 72, 74, 76, 79, 81, 79, 76, 74, 72, 71, 72, 0],
    bass: [40, 0, 0, 0, 0, 0, 0, 0, 40, 0, 0, 0, 0, 0, 0, 0, 36, 0, 0, 0, 0, 0, 0, 0, 40, 0, 0, 0, 0, 0, 0, 0],
    pad: [64, 67, 71], kick: [0, 8, 16, 24], hat: [3, 7, 11, 15, 19, 23, 27, 31], snare: [12, 28],
  },
  // frutta: saltellante in maggiore
  frutta: {
    bpm: 120, leadType: 'tri', double: true, leadVol: 0.15, bassType: 'tri', bassVol: 0.15,
    lead: [72, 76, 79, 84, 79, 76, 72, 0, 74, 77, 81, 86, 81, 77, 74, 0, 72, 76, 79, 84, 86, 84, 79, 76, 77, 79, 81, 84, 79, 0, 72, 0],
    bass: [48, 0, 0, 0, 48, 0, 0, 0, 50, 0, 0, 0, 50, 0, 0, 0, 48, 0, 0, 0, 48, 0, 0, 0, 55, 0, 0, 0, 55, 0, 0, 0],
    pad: [64, 67, 72], kick: [0, 8, 16, 24], hat: [2, 6, 10, 14, 18, 22, 26, 30], snare: [8, 24],
  },
  // pirata: giga di bordo
  pirata: {
    bpm: 112, leadType: 'square', leadVol: 0.08, bassType: 'tri', bassVol: 0.16, reverbMix: 0.2,
    lead: [69, 72, 74, 76, 74, 72, 69, 67, 69, 0, 72, 74, 76, 79, 76, 74, 72, 69, 72, 0, 74, 76, 74, 72, 69, 67, 69, 72, 74, 0, 69, 0],
    bass: [45, 0, 0, 0, 45, 0, 0, 0, 50, 0, 0, 0, 50, 0, 0, 0, 45, 0, 0, 0, 45, 0, 0, 0, 43, 0, 0, 0, 50, 0, 0, 0],
    pad: [57, 60, 64], kick: [0, 12, 16, 28], hat: [2, 4, 6, 10, 14, 18, 20, 22, 26, 30], snare: [8, 24],
  },
  // spazio: arpeggio synth e pad
  spazio: {
    bpm: 116, leadType: 'sine', double: true, leadVol: 0.15, bassType: 'saw', bassVol: 0.14, reverbMix: 0.28,
    lead: [81, 0, 88, 0, 85, 0, 81, 0, 79, 0, 86, 0, 83, 0, 79, 0, 77, 0, 84, 0, 81, 0, 77, 0, 76, 0, 83, 0, 88, 0, 91, 0],
    bass: [45, 0, 45, 0, 0, 0, 45, 0, 41, 0, 41, 0, 0, 0, 41, 0, 43, 0, 43, 0, 0, 0, 43, 0, 40, 0, 40, 0, 0, 0, 40, 0],
    pad: [69, 76, 81], kick: [0, 8, 16, 24], hat: [2, 6, 10, 14, 18, 22, 26, 30], snare: [12, 28], tom: [4, 20],
  },
  // oceano: ambientale, onde e campanelle
  oceano: {
    bpm: 92, leadType: 'sine', double: true, leadVol: 0.15, bassType: 'sine', bassVol: 0.14, padVol: 0.07, reverbMix: 0.32,
    lead: [76, 0, 0, 0, 0, 79, 0, 0, 74, 0, 0, 0, 0, 72, 0, 0, 76, 0, 0, 0, 0, 81, 0, 0, 79, 0, 0, 0, 0, 74, 0, 0],
    bass: [45, 0, 0, 0, 0, 0, 0, 0, 50, 0, 0, 0, 0, 0, 0, 0, 45, 0, 0, 0, 0, 0, 0, 0, 43, 0, 0, 0, 0, 0, 0, 0],
    pad: [57, 64, 69], hat: [4, 12, 20, 28],
  },
  // dolce: carillon
  dolce: {
    bpm: 108, leadType: 'sine', double: true, leadVol: 0.16, bassType: 'tri', bassVol: 0.13, reverbMix: 0.26,
    lead: [84, 0, 83, 84, 0, 79, 0, 76, 81, 0, 79, 81, 0, 76, 0, 72, 84, 0, 86, 84, 0, 81, 0, 79, 76, 79, 81, 0, 84, 0, 0, 0],
    bass: [48, 0, 0, 0, 0, 0, 0, 0, 55, 0, 0, 0, 0, 0, 0, 0, 53, 0, 0, 0, 0, 0, 0, 0, 55, 0, 0, 0, 0, 0, 0, 0],
    pad: [72, 76, 79], kick: [0, 16], hat: [2, 6, 10, 14, 18, 22, 26, 30],
  },
  // giungla: tamburi e marimba
  giungla: {
    bpm: 104, leadType: 'tri', leadVol: 0.16, bassType: 'tri', bassVol: 0.15, reverbMix: 0.16,
    lead: [72, 74, 76, 74, 72, 0, 67, 0, 72, 74, 76, 79, 76, 74, 72, 0, 69, 72, 74, 72, 69, 0, 64, 0, 67, 69, 72, 74, 72, 69, 67, 0],
    bass: [43, 0, 0, 0, 43, 0, 0, 0, 43, 0, 0, 0, 43, 0, 0, 0, 45, 0, 0, 0, 45, 0, 0, 0, 50, 0, 0, 0, 50, 0, 0, 0],
    pad: [55, 62, 67], kick: [0, 6, 8, 14, 16, 22, 24, 30], hat: [2, 4, 6, 10, 12, 14, 18, 20, 22, 26, 28, 30], snare: [8, 24], tom: [4, 12, 20, 28],
  },
  // nordico: corno e campane di ghiaccio
  nordico: {
    bpm: 88, leadType: 'tri', leadVol: 0.15, bassType: 'saw', bassVol: 0.12, padVol: 0.07, reverbMix: 0.3,
    lead: [67, 0, 0, 0, 72, 0, 0, 0, 71, 0, 0, 0, 67, 0, 0, 0, 65, 0, 0, 0, 69, 0, 0, 0, 67, 0, 0, 0, 0, 0, 0, 0],
    bass: [43, 0, 0, 0, 0, 0, 0, 0, 43, 0, 0, 0, 0, 0, 0, 0, 41, 0, 0, 0, 0, 0, 0, 0, 43, 0, 0, 0, 0, 0, 0, 0],
    pad: [55, 62, 67], kick: [0, 16], hat: [8, 24],
  },
  // show: cabaret swing
  show: {
    bpm: 122, leadType: 'tri', leadVol: 0.15, bassType: 'saw', bassVol: 0.14, reverbMix: 0.2,
    lead: [72, 0, 75, 0, 76, 0, 79, 0, 81, 0, 79, 76, 75, 0, 72, 0, 74, 0, 77, 0, 79, 0, 81, 0, 84, 0, 81, 79, 77, 0, 74, 0],
    bass: [48, 0, 0, 52, 0, 0, 55, 0, 50, 0, 0, 53, 0, 0, 57, 0, 48, 0, 0, 52, 0, 0, 55, 0, 50, 0, 57, 0, 53, 0, 0, 0],
    pad: [60, 64, 67], kick: [0, 8, 16, 24], hat: [2, 6, 10, 14, 18, 22, 26, 30], snare: [8, 24],
  },
};

for (const [world, cfg] of Object.entries(MUSIC)) {
  const track = renderMusic(cfg);
  const name = `music-${world}.wav`;
  files[name] = writeWav(path.join(OUT, name), track, 0.9, MSR);
}

for (const [name, size] of Object.entries(files)) {
  console.log(`audio: ${name} ${(size / 1024).toFixed(1)} KB`);
}
