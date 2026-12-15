'use strict';
// 《花渡》 · original 16 bars in D minor, 120 BPM. All voices synthesized locally.
function flowerNocturne(ctx) {
  const rate = ctx.sampleRate, song = ctx.createBuffer(2, 32 * rate, rate);
  const left = song.getChannelData(0), right = song.getChannelData(1);
  const { sin, cos, exp, PI } = Math;
  let seed = 117;
  function noise() { return 2 * ((seed = seed * 16807 % 2147483647) / 2147483647) - 1; }
  function note(at, length, midi, gain, pan, voice) {
    const hz = 440 * 2 ** ((midi - 69) / 12), start = Math.round(rate * at);
    const end = Math.min(start + Math.round(length * rate), song.length);
    const l = gain * Math.sqrt(1 - pan), r = gain * Math.sqrt(1 + pan);
    for (let i = start; i < end; i++) {
      const t = (i - start) / rate, a = 2 * PI * hz * t;
      const tail = Math.min(1, (end - i) / (rate * .055));
      let s;
      if (voice === 'kick') {
        s = sin(2 * PI * (51 * t + 3.6 * (1 - exp(-36 * t)))) * exp(-12 * t);
      } else if (voice === 'rim') {
        s = (noise() * .55 + sin(a)) * exp(-31 * t);
      } else if (voice === 'bass') {
        s = (sin(a) + .32 * sin(2 * a)) * Math.min(1, t * 60) * exp(-2.5 * t);
      } else if (voice === 'reed') {
        const phase = a + .16 * sin(32 * t) * Math.min(1, t * 4);
        s = (sin(phase) + .22 * sin(phase * 2) + .09 * sin(phase * 3)) *
          Math.min(1, t * 22) * exp(-1.6 * t);
      } else {
        s = (sin(a) + .37 * sin(a * 2.003) + .27 * sin(a * 3.98) * exp(-9 * t)) *
          Math.min(1, t * 260) * exp(-3.9 * t);
      }
      left[i] += s * tail * l;
      right[i] += s * tail * r;
    }
  }
  // Each column is an eighth note. Let the reed answer the plucked strings.
  const phrases = [
    [74,0,0,69,72,0,74,76], [77,0,0,0,76,74,72,0],
    [67,0,70,72,74,0,69,0], [73,0,76,0,0,0,69,72],
    [74,0,81,0,79,77,76,0], [77,0,74,0,72,69,65,0],
    [67,0,70,74,79,0,77,76], [73,0,76,0,81,0,0,0],
    [86,0,81,84,86,0,88,0], [89,0,0,88,86,0,84,81],
    [82,0,79,0,77,79,81,0], [85,0,81,0,0,0,79,81],
    [86,0,81,84,86,0,88,0], [89,0,88,86,84,81,77,0],
    [79,0,76,0,73,0,69,0], [74,0,0,0,0,0,0,0]
  ];
  const chords = [[38,57,62,65,69], [34,53,58,62,65], [31,55,58,62,67], [33,52,57,61,64]];
  phrases.forEach((phrase, bar) => {
    const time = bar * 2, chorus = bar >= 8 && bar < 14;
    const chord = chords[bar === 15 ? 0 : bar === 14 ? 3 : bar % 4];
    phrase.forEach((key, beat) => {
      const at = time + beat / 4;
      if (key) {
        let n = beat + 1;
        while (n < 8 && !phrase[n]) n++;
        note(at, 1.35, key, chorus ? .078 : .12, .13, 'bell');
        if (bar >= 4) note(at, (n - beat) / 4, key - (chorus ? 12 : 0), .092, -.11, 'reed');
      }
      if (bar < 15 || beat < 3)
        note(at + .012, 1, chord[[1,2,3,2,4,2,3,2][beat]], .05, beat % 2 ? -.54 : .5, 'bell');
    });
    note(time, 1.55, chord[0], .14, 0, 'bass');
    if (bar >= 2 && bar < 15) {
      for (const offset of chorus ? [0,.75,1,1.5] : [0,1])
        note(time + offset, .4, 0, offset === 0 ? .38 : .26, 0, 'kick');
      for (const offset of [.5,1.5]) note(time + offset, .2, 54, .082, .3, 'rim');
      if (chorus) note(time + 1.25, .6, chord[0] + 12, .11, 0, 'bass');
    }
  });
  const delay = Math.round(rate * .375);
  for (let i = delay; i < left.length; i++) {
    const fade = Math.min(1, (left.length - i) / (rate * .45));
    left[i] = fade * (left[i] + .21 * right[i - delay]);
    right[i] = fade * (right[i] + .21 * left[i - delay]);
  }
  return song;
}
