'use strict';

function makeMusic() {
  const dialog = $('#recital'), status = $('#musicStatus'), hint = status.textContent;
  const file = $('#songFile'), panel = $('#songOptions'), mark = $('#mark');
  const clock = $('#songClock'), wave = $('#waveform'), cues = $('#cues');
  let ctx, gain, source, song, score, previous, start = 0, position = 0, generation = 0;
  const timeText = seconds => [Math.floor(seconds / 60), Math.floor(seconds % 60)]
    .map(n => String(n).padStart(2, '0')).join(':');

  const recorder = makeShowRecorder();
  const arrangement = makeArrangement({seek, refresh:showMarks, position:() => position});
  const actions = {flower:'点花',rift:'跃迁',collapse:'引爆',glass:'碎钟',butterfly:'化樱',mirror:'分镜'};
  let trigger = -Infinity;
  function stop() {
    recorder.end();
    if (!source) return;
    position = Math.min(song.duration, Math.max(0, ctx.currentTime - start));
    source.stop();
    source.disconnect();
    source = null;
  }
  function run(on) {
    if (!on) { stop(); return; }
    if (source) return;
    if (position >= song.duration - .001) { position = 0; trigger = -Infinity; }
    ctx.resume().catch(() => { if (song) play(false); });
    source = ctx.createBufferSource();
    source.buffer = song;
    source.connect(gain);
    start = ctx.currentTime - position;
    source.start(0, position);
  }
  function seek(seconds, resume) {
    stop();
    trigger = -Infinity;
    position = Math.min(song.duration, Math.max(0, seconds));
    play(resume);
    dirty = true;
  }
  // An arranged cue is the impact beat. Use the preceding part of this
  // segment for the time stop, without pausing audio or starting a timer.
  function glassTime(signal, at, offset) {
    const lead = clockwork.freezeSeconds;
    const next = score.accents.find(x => x > position);
    const cue = next !== undefined && arrangement.current(next).at === at ? next : Infinity;
    const impact = Math.min(cue, trigger > position ? trigger : Infinity);
    const lastImpact = position - signal.bloom;
    const begin = Math.max(at, impact - lead, lastImpact + .25);
    if (position >= begin && position < impact) {
      signal.freeze = (position - begin) / (impact - begin);
      signal.motion = score.sample(begin, offset).motion;
      return signal.motion % 7.9;
    }
    if (signal.bloom < 3.6) {
      // Shards inherit the stopped hands instead of jumping to the solo clock.
      signal.stoppedAt = score.sample(Math.max(at,lastImpact - lead), offset).motion;
      return clockwork.SHATTER_T + 4.2 * signal.bloom;
    }
    return signal.motion % 7.9;
  }
  function tick() {
    if (source) {
      position = Math.min(song.duration, Math.max(0, ctx.currentTime - start));
      if (position >= song.duration) play(false);
    }
    const segment = arrangement.segment(position);
    const {at,act} = segment.cut;
    if (currentAct !== act) {
      trigger = -Infinity;
      setStage(act);
    }
    const offset = Number($('#offset').value) / 1000;
    const signal = score.sample(position, offset);
    const local = segment.local;
    // A cue belongs to its own act, even when seeking back from the next one.
    if (signal.bloom > local + 1e-6) signal.bloom = Infinity;
    if (trigger >= at && trigger <= position) signal.bloom = Math.min(signal.bloom, position - trigger);
    signal.flare = 1 - ease((signal.bloom - .35) / 1.65);
    signal.time = position;
    if (reduced) signal.pulse = 0;
    const age = signal.bloom;
    const upcoming = score.accents.find(x => x > position);
    const until = upcoming < segment.end ? upcoming - position : Infinity;
    signal.bridge = !reduced ? segment.bridge : null;
    signal.recital = segment.multi && !reduced;
    signal.local = local;
    signal.gather = 0;
    switch(act) {
      case 'rift': {
        const flight = 8 + 2.65 * Math.sin(signal.travel * .39);
        const exit = signal.recital ? ease((2.1 - segment.left) / 1.28) : 0;
        t = flight + (17.4 - flight) * exit;
        break;
      }
      case 'collapse': {
        // Reserve up to two seconds of this segment to wind into the impact.
        const lead = Math.min(2, local + until);
        if (until <= lead && age > .6) {
          const start = local + until <= 2 ? 6 : ((local + until - lead) * 2 + 3) % 24;
          t = 6 + 8 * (1 - until / lead) + (Math.min(start,10) - 6)*ease(until / lead);
        }
        else t = age < 4 ? 14 + age * 2.5 : (local * 2 + 3) % 24;
        break;
      }
      case 'glass': t = glassTime(signal, at, offset); break;
      case 'butterfly':
        if (until < 1.45 && age > 2.8) {
          const start = (Math.max(0,local + until - 1.45)*2.6 + 1) % 24;
          t = start + (12-start) * ease(1 - until / 1.45);
          signal.gather = reduced ? 0 : ease(1 - until / .88);
        } else if (age < 4) {
          t = 12 + 4 * Math.min(1,age / 1.25) + 8 * ease((age - 1.25)/2.75);
          if (signal.recital && segment.left < 2) t = Math.min(t,19.6 + ease(1-segment.left/1.7));
          signal.gather = reduced ? 0 : 1 - ease(age / .95);
        } else t = (local * 2.6 + 1) % 24;
        break;
      case 'mirror': t = signal.travel % 24; break;
      default:
        t = 10 + 4 * Math.sin(position * .31);
        if (signal.recital) {
          t = 2 + (t-2) * ease(local/.92);
          if (segment.bridge?.from === 'flower') t += (20-t)*ease(1-segment.left/.72);
        }
    }
    track.value = position;
    track.style.setProperty('--t', position / song.duration * 100 + '%');
    clock.textContent = timeText(position) + ' / ' + timeText(song.duration);
    const action = actions[act];
    mark.textContent = nearby() < 0 ? action : '撤标';
    mark.title = '在当前拍标记「' + action + '」，靠近已有星标时可撤销';
    return signal;
  }
  function nearby() {
    let chosen = -1, distance = .45;
    score.accents.forEach((at,i) => {
      const delta = Math.abs(at - position);
      if (delta <= distance) { chosen = i; distance = delta; }
    });
    return chosen;
  }
  function showMarks() {
    cues.replaceChildren();
    for (const at of score.accents) {
      const star = document.createElement('button');
      star.style.left = at / song.duration * 100 + '%';
      star.title = star.ariaLabel = actions[arrangement.current(at).act] + ' · ' + timeText(at);
      star.textContent = '✦';
      star.onclick = () => seek(at, false);
      cues.append(star);
    }
    $('#clearCues').disabled = !score.accents.length;
    dirty = true;
  }
  mark.onclick = () => {
    const index = nearby();
    if (index < 0 && score.accents.length >= 2048) { notifyShow('已达到星标数量上限'); return; }
    arrangement.remember();
    if (index >= 0) score.accents.splice(index, 1);
    else {
      score.accents.push(position);
      score.accents.sort((a, b) => a - b);
    }
    showMarks();
  };
  $('#clearCues').onclick = () => { arrangement.remember(); score.accents.length = 0; showMarks(); };
  function mode(active) {
    document.body.classList.toggle('reciting', active);
    wave.toggleAttribute('hidden', !active);
    panel.hidden = mark.hidden = $('#nowPlaying').hidden = !active;
    $('#speed').hidden = active;
    $('#music').setAttribute('aria-pressed', String(active));
    track.max = active ? song.duration : 24;
    track.ariaLabel = active ? '音乐进度' : '花期进度';
    $('#replay').textContent = active ? '重奏' : '重绽';
    dirty = true;
  }
  function leave() {
    cancel();
    if (!song) return;
    stop();
    arrangement.close();
    song = score = null;
    rhythm = null;
    trigger = -Infinity;
    cues.replaceChildren();
    $('#songName').textContent = '';
    wave.firstElementChild.removeAttribute('d');
    mode(false);
    setStage(previous.act);
    t = previous.time;
    play(previous.playing);
  }
  function cancel() {
    generation++;
    $('#concert').disabled = $('#demo').disabled = $('#choose').disabled = false;
    status.textContent = hint;
    if (dialog.open) dialog.close();
  }
  function open() {
    $('#effects').value = BloomAudio.enabled ? BloomAudio.volume * 100 : 0;
    label($('#effects'));
    status.textContent = song ? '点 ✦ 回到星标，按「撤标」取消。换歌或退出前可在「编排」里导出。' : hint;
    dialog.showModal();
  }
  function unlock() {
    if (!ctx) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      ctx = new Audio();
      gain = ctx.createGain();
      gain.gain.value = Number($('#volume').value) / 100;
      gain.connect(ctx.destination);
    }
    return ctx.resume();
  }
  async function load(local, all = false) {
    const id = ++generation;
    $('#concert').disabled = $('#demo').disabled = $('#choose').disabled = true;
    status.textContent = local ? '正在本机分析节拍…' : '正在合成《花渡》…';
    try {
      if (local && local.size > 64 * 1024 * 1024) {
        status.textContent = '文件超过 64 MB，请选一段较短的音乐。';
        return;
      }
      await unlock();
      await new Promise(resolve => setTimeout(resolve, 35));
      if (id !== generation) return;
      const buffer = local ? await ctx.decodeAudioData(await local.arrayBuffer()) : flowerNocturne(ctx);
      if (id !== generation) return;
      const analysis = flowerScore(buffer);
      if (!local) analysis.accents.splice(0, analysis.accents.length, 16, 24);
      if (!song) previous = { time:t, playing, act:currentAct };
      stop();
      song = buffer;
      score = analysis;
      $('#songName').textContent = '♫　' + (local ? local.name : '花渡 · 原创试听');
      wave.firstElementChild.setAttribute('d', score.wave.map((x, i) =>
        'M' + (i * 4 + 2) + ' ' + (19 - x * 17) + 'v' + (2 + x * 34)).join(''));
      if (glass) clockwork.resetMotion();
      mode(true);
      arrangement.reset(song.duration, score, !local, all);
      cancel();
      seek(0, !document.hidden);
      canvas.focus();
    } catch {
      if (id === generation)
        status.textContent = ctx ? '无法播放这首曲子，请试试 MP3 或 WAV。' : '当前浏览器无法启用 Web Audio。';
    } finally {
      if (id === generation) $('#concert').disabled = $('#demo').disabled = $('#choose').disabled = false;
    }
  }
  function label(input) {
    input.nextElementSibling.textContent = input.id === 'offset' ? input.value + ' ms' :
      Number(input.value) ? input.value + '%' : '关';
  }
  $('#volume').oninput = e => {
    label(e.target);
    if (gain) gain.gain.setTargetAtTime(Number(e.target.value) / 100, ctx.currentTime, .025);
  };
  $('#effects').oninput = e => {
    const vol = Number(e.target.value) / 100;
    if (vol > 0) BloomAudio.setVolume(vol);
    if (Boolean(vol) !== BloomAudio.enabled) toggleSound();
    label(e.target);
  };
  $('#offset').oninput = e => { label(e.target); dirty = true; };
  $('#music').onclick = $('#songName').onclick = open;
  $('#concert').onclick = () => load(null,true);
  $('#record').onclick = () => {
    if (Number($('#volume').value) === 0) {
      $('#planStatus').textContent = '音乐音量为零，请先点曲名调高音量。';
      return;
    }
    seek(0,false);
    if (!recorder.start(ctx,gain)) return;
    $('#arranger').close();
    play(true);
    canvas.focus();
    notifyShow('正从头录制画面与音乐，结束自动下载。暂停或离开标签页会提前保存。');
  };
  $('#demo').onclick = () => load(null);
  $('#choose').onclick = () => {
    // Start the context on the actual tap, before the native picker takes focus.
    try { unlock().catch(() => {}); }
    catch { status.textContent = '当前浏览器无法启用 Web Audio。'; return; }
    file.click();
  };
  file.onchange = () => {
    const selected = file.files[0];
    file.value = '';
    if (selected) load(selected);
  };
  $('#dismiss').onclick = $('#returnSong').onclick = dialog.oncancel = cancel;
  $('#exitSong').onclick = leave;
  dialog.onclick = e => {
    const rect = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX < rect.left || e.clientX > rect.right ||
        e.clientY < rect.top || e.clientY > rect.bottom)) cancel();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && song) play(false);
  });
  window.addEventListener('pagehide', () => { if (song) play(false); });
  function insert(act) {
    if (source) position = Math.min(song.duration, Math.max(0, ctx.currentTime - start));
    arrangement.insert(act);
  }
  function accent() {
    trigger = position + (glass ? clockwork.freezeSeconds : 0);
    dirty = true;
  }
  return { get active() { return !!song; }, open, leave, run, seek, tick, insert, accent,
    capture:recorder.capture, get recording() { return recorder.active; } };

}
