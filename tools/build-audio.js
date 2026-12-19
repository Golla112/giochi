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

function buffer(seconds) {
  return new Float32Array(Math.ceil(seconds * SR));
}

function addTone(buf, { start = 0, dur, freq, freqEnd = freq, type = 'sine', vol = 0.3, attack = 0.004, release = 0.12, detune = 0 }) {
  const s0 = Math.floor(start * SR);
  const n = Math.floor(dur * SR);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const f = freq + (freqEnd - freq) * t;
    phase += (2 * Math.PI * f * (1 + detune)) / SR;
    let v;
    if (type === 'sine') v = Math.sin(phase);
    else if (type === 'tri') v = (2 / Math.PI) * Math.asin(Math.sin(phase));
    else if (type === 'saw') v = ((phase / Math.PI) % 2) - 1;
    else if (type === 'square') v = Math.sin(phase) > 0 ? 1 : -1;
    else v = Math.sin(phase);

    const a = Math.min(1, i / Math.max(1, attack * SR));
    const r = Math.min(1, (n - i) / Math.max(1, release * SR));
    const idx = s0 + i;
    if (idx < buf.length) buf[idx] += v * vol * a * r;
  }
}

function addNoise(buf, { start = 0, dur, vol = 0.2, lp = 0.25, hp = 0.001, attack = 0.002, release = 0.1 }) {
  const s0 = Math.floor(start * SR);
  const n = Math.floor(dur * SR);
  let low = 0;
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const white = rnd();
    low += lp * (white - low);
    const hpv = low - prev * 0 + hp * (low - prev);
    prev = low;
    const a = Math.min(1, i / Math.max(1, attack * SR));
    const r = Math.min(1, (n - i) / Math.max(1, release * SR));
    const idx = s0 + i;
    if (idx < buf.length) buf[idx] += (low + hpv * 0.4) * vol * a * r;
  }
}

/** Riverbero a convoluzione con impulso esponenziale, piu' ricco e lungo. */
function reverb(buf, mix = 0.28, decay = 0.55) {
  const len = Math.floor(SR * decay);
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

function writeWav(file, buf, gain = 1) {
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
  data.writeUInt32LE(SR, 24);
  data.writeUInt32LE(SR * 2, 28);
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

for (const [name, size] of Object.entries(files)) {
  console.log(`audio: ${name} ${(size / 1024).toFixed(1)} KB`);
}
