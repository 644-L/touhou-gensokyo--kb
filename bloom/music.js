'use strict';

function makeMusic() {
  const dialog = $('#recital'), status = $('#musicStatus'), hint = status.textContent;
  const file = $('#songFile'), panel = $('#songOptions'), mark = $('#mark');
  const clock = $('#songClock'), wave = $('#waveform'), cues = $('#cues');
  let ctx, gain, source, song, score, previous, start = 0, position = 0, generation = 0;
  const timeText = seconds => [Math.floor(seconds / 60), Math.floor(seconds % 60)]
    .map(n => String(n).padStart(2, '0')).join(':');

  function stop() {
    if (!source) return;
    position = Math.min(song.duration, Math.max(0, ctx.currentTime - start));
    source.stop();
    source.disconnect();
    source = null;
  }
  function run(on) {
    if (!on) { stop(); return; }
    if (source) return;
    if (position >= song.duration - .001) position = 0;
    ctx.resume().catch(() => { if (song) play(false); });
    source = ctx.createBufferSource();
    source.buffer = song;
    source.connect(gain);
    start = ctx.currentTime - position;
    source.start(0, position);
  }
  function seek(seconds, resume) {
    stop();
    position = Math.min(song.duration, Math.max(0, seconds));
    play(resume);
    dirty = true;
  }
  function tick() {
    if (source) {
      position = Math.min(song.duration, Math.max(0, ctx.currentTime - start));
      if (position >= song.duration) play(false);
    }
    // Stay in the flower's open phase. The track, not the 24s loop, is the clock.
    t = 10 + 4 * Math.sin(position * .31);
    track.value = position;
    track.style.setProperty('--t', position / song.duration * 100 + '%');
    clock.textContent = timeText(position) + ' / ' + timeText(song.duration);
    mark.textContent = nearby() < 0 ? '点花' : '撤花';
    return score.sample(position, Number($('#offset').value) / 1000);
  }
  function nearby() {
    return score.accents.findIndex(x => Math.abs(x - position) <= .45);
  }
  function showMarks() {
    cues.replaceChildren();
    for (const at of score.accents) {
      const star = document.createElement('button');
      star.style.left = at / song.duration * 100 + '%';
      star.ariaLabel = '跳到花标 ' + timeText(at);
      star.textContent = '✦';
      star.onclick = () => seek(at, false);
      cues.append(star);
    }
    $('#clearCues').disabled = !score.accents.length;
    dirty = true;
  }
  mark.onclick = () => {
    if (source) position = Math.min(song.duration, Math.max(0, ctx.currentTime - start));
    const index = nearby();
    if (index >= 0) score.accents.splice(index, 1);
    else {
      score.accents.push(position);
      score.accents.sort((a, b) => a - b);
    }
    showMarks();
  };
  $('#clearCues').onclick = () => { score.accents.length = 0; showMarks(); };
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
    song = score = null;
    cues.replaceChildren();
    $('#songName').textContent = '';
    wave.firstElementChild.removeAttribute('d');
    mode(false);
    t = previous.time;
    play(previous.playing);
  }
  function cancel() {
    generation++;
    $('#demo').disabled = $('#choose').disabled = false;
    status.textContent = hint;
    if (dialog.open) dialog.close();
  }
  function open() {
    $('#effects').value = BloomAudio.enabled ? BloomAudio.volume * 100 : 0;
    label($('#effects'));
    status.textContent = song ? '点 ✦ 回到花标，再点「撤花」取消。退出随乐将清空本次花标。' : hint;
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
  async function load(local) {
    const id = ++generation;
    $('#demo').disabled = $('#choose').disabled = true;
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
      if (!song) previous = { time:t, playing };
      stop();
      song = buffer;
      score = analysis;
      $('#songName').textContent = '♫　' + (local ? local.name : '花渡 · 原创试听');
      wave.firstElementChild.setAttribute('d', score.wave.map((x, i) =>
        'M' + (i * 4 + 2) + ' ' + (19 - x * 17) + 'v' + (2 + x * 34)).join(''));
      mode(true);
      showMarks();
      cancel();
      seek(0, !document.hidden);
      canvas.focus();
    } catch {
      if (id === generation)
        status.textContent = ctx ? '无法播放这首曲子，请试试 MP3 或 WAV。' : '当前浏览器无法启用 Web Audio。';
    } finally {
      if (id === generation) $('#demo').disabled = $('#choose').disabled = false;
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
  return { get active() { return !!song; }, open, leave, run, seek, tick };
}
