'use strict';
// Measure 10 ms windows once. Effects can then be sampled at any playback
// position, even after seeking backwards or dropping an animation frame.
function flowerScore(buffer) {
  const samples = buffer.getChannelData(0);
  const other = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : samples;
  const rate = buffer.sampleRate, count = Math.ceil(buffer.duration * 100);
  const level = new Float32Array(count), bass = new Float32Array(count);
  const lowPass = 1 - Math.exp(-2 * Math.PI * 155 / rate);
  let low = 0, filtered = 0, i = 0;
  for (let k = 0; k < count; k++) {
    const end = Math.min(samples.length, Math.round((k + 1) * rate / 100));
    const size = Math.max(1, end - i);
    let energy = 0, bottom = 0;
    for (; i < end; i++) {
      const a = samples[i], b = other[i];
      low += lowPass * ((a + b) * .5 - low);
      filtered += lowPass * (low - filtered);
      bottom += filtered * filtered;
      energy += (a * a + b * b) * .5;
    }
    level[k] = Math.sqrt(energy / size);
    bass[k] = Math.sqrt(bottom / size);
  }
  const reference = arr => Math.max(.002, arr.slice().sort()[Math.floor(count * .97)]);
  const peak = reference(level), floor = reference(bass);
  const sustain = new Float32Array(count), beats = [], accents = [];
  let avg = 0, body = 0, strongest = 0, best = 0;
  for (let k = 0; k < count; k++) {
    const power = Math.min(1, level[k] / peak);
    body += (power - body) * (power > body ? .085 : .027);
    sustain[k] = body;
    const low = bass[k] / floor;
    const rise = low - (bass[k - 3] || 0) / floor;
    const hit = Math.min(1, (.75 * rise + .55 * (low - avg)));
    if (low > avg * 1.22 && hit > .19 && power > .09) {
      const last = beats.at(-1);
      if (!last || k - last.index > 23) beats.push({ index:k, strength:hit });
      else if (k - last.index < 5) last.strength = Math.max(last.strength, hit);
    }
    avg += (low - avg) * .07;
    if (body > strongest) { strongest = body; best = k; }
  }
  // Place a single automatic climax on a strong entrance near peak energy.
  if (strongest > .12 && count > 200) {
    let choice = best, weight = 0;
    for (const beat of beats) {
      const k = beat.index;
      const w = beat.strength * sustain[Math.min(count - 1, k + 24)] *
        (1 + Math.max(0, 1 - Math.abs(k - best) / 450));
      if (k > 80 && k < count - 120 && w > weight) { weight = w; choice = k; }
    }
    accents.push(Math.min(choice, count - 120) / 100);
  }
  const wave = Array.from({length:160}, (_, j) => {
    let high = 0;
    for (let k = Math.floor(j * count / 160); k < (j + 1) * count / 160; k++)
      high = Math.max(high, level[k]);
    return Math.min(1, high / peak);
  });

  function latest(arr, time, get) {
    let l = 0, r = arr.length;
    while (l < r) {
      const m = (l + r) >> 1;
      if (get(arr[m]) <= time) l = m + 1;
      else r = m;
    }
    return arr[l - 1];
  }
  function sample(time, offset) {
    const frame = (time - offset) * 100;
    const beat = latest(beats, frame, b => b.index);
    const age = beat ? (frame - beat.index) / 100 : Infinity;
    const mark = latest(accents, time, x => x);
    return {
      age, pulse: beat ? beat.strength * Math.exp(-age * 6) : 0,
      strength: beat ? beat.strength : 0,
      energy: sustain[Math.max(0, Math.min(count - 1, Math.floor(frame)))],
      bloom: mark === undefined ? Infinity : time - mark
    };
  }
  return { wave, accents, sample };
}
