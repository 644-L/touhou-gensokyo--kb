'use strict';

function downloadShow(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

let noticeTimer;
function notifyShow(message) {
  const notice = $('#notice');
  notice.textContent = message;
  notice.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.hidden = true; }, 2800);
}

function makeArrangement({seek, refresh, position}) {
  const dialog = $('#arranger'), list = $('#segments'), status = $('#planStatus');
  const acts = Array.from($('#acts').options, option => option.value);
  const names = Array.from($('#acts').options, option => option.textContent.split(' · ')[1]);
  const colors = ['#ff8775','#8c9fff','#ffbc6f','#78e4fe','#ffa1d7','#82f1d7'];
  const info = '编排只含分幕、星标和鼓点偏移。导入前请先选同一首歌。';
  let duration, cuts, accents, demo, snap, version = 0;
  const history = [];
  function current(at) {
    return cuts.findLast(cut => cut.at <= at);
  }
  // Keep both sides of a cut on the same audio clock. Very short segments
  // get proportionally shorter transitions so adjacent ones never overlap.
  function segment(at) {
    const cut = current(at), index = cuts.indexOf(cut);
    const prev = cuts[index-1], next = cuts[index+1];
    const end = next?.at ?? duration;
    const local = at - cut.at, left = end - at;
    const ramp = Math.min(.72, (end - cut.at) * .32);
    let bridge;
    if (prev && prev.act !== cut.act && local < ramp)
      bridge = {from:prev.act, to:cut.act, u:.5 + .5 * local / ramp};
    if (next && next.act !== cut.act && left < ramp)
      bridge = {from:cut.act, to:next.act, u:.5 - .5 * left / ramp};
    return {cut, end, local, left, bridge, multi:cuts.length > 1};
  }
  function snapshot() {
    return {version:1, duration, cuts:cuts.map(({at, act}) => ({at, act})),
      accents:accents.slice(), offset:Number($('#offset').value)};
  }
  function remember() {
    history.push(snapshot());
    if (history.length > 30) history.shift();
  }
  function update(redraw = true) {
    const bar = $('#cutBar');
    bar.replaceChildren();
    cuts.forEach(({at, act}, i) => {
      const segment = document.createElement('span');
      segment.style.background = colors[acts.indexOf(act)];
      segment.style.width = ((cuts[i + 1]?.at ?? duration) - at) / duration * 100 + '%';
      bar.append(segment);
    });
    $('#timeline').replaceChildren(...Array.from(bar.children, (band, i) => {
      const button = document.createElement('button');
      button.style.width = band.style.width;
      button.style.background = band.style.background;
      button.title = names[acts.indexOf(cuts[i].act)] + ' · ' + cuts[i].at.toFixed(2) + ' 秒';
      button.ariaLabel = button.title;
      button.textContent = names[acts.indexOf(cuts[i].act)].slice(0,2);
      button.onclick = () => jump(i);
      return button;
    }));
    refresh();
    if (dialog.open && redraw) edit();
  }
  function jump(index) {
    dialog.close();
    seek(cuts[index].at, false);
    canvas.focus();
  }
  function edit() {
    status.textContent = info;
    $('#undoEdit').disabled = !history.length;
    $('#autoArrange').disabled = duration < 1;
    list.replaceChildren();
    cuts.forEach((cut, i) => {
      const row = document.createElement('div');
      row.className = 'cut';
      row.style.borderColor = colors[acts.indexOf(cut.act)];
      row.classList.toggle('here', cut === current(position()));
      const go = document.createElement('button');
      go.textContent = '▶';
      go.ariaLabel = '跳到第 ' + (i + 1) + ' 段';
      go.onclick = () => jump(i);
      const time = document.createElement('input');
      time.type = 'number';
      time.step = .01;
      time.min = i ? (cuts[i-1].at + .1).toFixed(2) : 0;
      time.max = Math.floor(((cuts[i+1]?.at ?? duration) - .1) * 100 + 1e-6) / 100;
      time.value = cut.at.toFixed(2);
      time.disabled = !i;
      time.ariaLabel = '第 ' + (i+1) + ' 段起始秒数';
      time.onchange = () => {
        if (!time.value || !time.validity.valid) {
          time.value = cut.at.toFixed(2);
          status.textContent = '请填入 ' + time.min + ' 至 ' + time.max + ' 秒之间的时间。';
          return;
        }
        remember();
        cut.at = Number(time.value);
        time.value = cut.at.toFixed(2);
        if (i > 1) list.children[i-1].querySelector('input').max = (cut.at-.1).toFixed(2);
        if (i+1 < cuts.length) list.children[i+1].querySelector('input').min = (cut.at+.1).toFixed(2);
        $('#undoEdit').disabled = false;
        update(false);
      };
      const select = document.createElement('select');
      select.ariaLabel = '第 ' + (i+1) + ' 段幕名';
      names.forEach((name, j) => select.add(new Option(name, acts[j])));
      select.value = cut.act;
      select.onchange = () => { remember(); cut.act = select.value; update(); };
      const remove = document.createElement('button');
      remove.textContent = '×';
      remove.ariaLabel = '删除第 ' + (i+1) + ' 段';
      remove.disabled = !i;
      remove.onclick = () => { remember(); cuts.splice(i,1); update(); };
      row.append(go, time, select, remove);
      list.append(row);
    });
  }
  function insert(act) {
    const at = Math.floor(position() * 100) / 100;
    if (duration - at < .1) { notifyShow('请先把进度条拖到曲终之前'); dirty = true; return; }
    const near = cuts.find(c => Math.abs(c.at - at) < .09999);
    if (!near && cuts.length >= 256) { notifyShow('最多可编排 256 段'); dirty = true; return; }
    remember();
    if (near) { near.act = act; near.at = Math.min(near.at, at); }
    else cuts.push({at, act});
    cuts.sort((a,b) => a.at - b.at);
    update();
    notifyShow('已记下 ' + (near?.at ?? at).toFixed(2) + ' 秒 · ' + names[acts.indexOf(act)]);
  }
  function arrange() {
    const starts = [0,4,9,14,19,25];
    const highlights = [1,6,11,16,21,27,30];
    const scale = s => {
      const time = Math.round(s * duration / 32 * 100) / 100;
      return !s || demo || duration < 10 ? time : snap(time, Math.min(.9,duration/100));
    };
    cuts = acts.map((act,i) => ({act, at:scale(starts[i])}));
    const marks = highlights.map(scale);
    if (!demo) marks.push(...accents);
    accents.length = 0;
    for (const at of marks.sort((a,b) => a-b))
      if (accents.length < 2048 && (!accents.length || at - accents.at(-1) > .45)) accents.push(at);
    update();
  }
  function restore(plan) {
    cuts = plan.cuts.map(({act,at}) => ({act,at}));
    accents.splice(0, accents.length, ...plan.accents);
    $('#offset').value = plan.offset;
    $('#offset').dispatchEvent(new Event('input'));
    update();
  }
  $('#program').onclick = () => {
    play(false);
    edit();
    dialog.showModal();
    list.querySelector('.here')?.scrollIntoView({block:'nearest'});
  };
  $('#closeProgram').onclick = () => dialog.close();
  $('#autoArrange').onclick = () => { remember(); arrange(); };
  $('#undoEdit').onclick = () => { if (history.length) restore(history.pop()); };
  $('#previewProgram').onclick = () => { dialog.close(); seek(0,true); canvas.focus(); };
  $('#exportPlan').onclick = () => {
    downloadShow(new Blob([JSON.stringify(snapshot())], {type:'application/json'}), '随乐演武.json');
  };
  $('#importPlan').onclick = () => $('#planFile').click();
  $('#planFile').onchange = async e => {
    const file = e.target.files[0], id = version;
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 256 * 1024) throw Error();
      const data = JSON.parse(await file.text());
      if (version !== id || !dialog.open) return;
      const valid = x => Number.isFinite(x) && x >= 0 && x <= duration;
      if (data.version !== 1 || !Number.isFinite(data.duration) ||
          !Number.isInteger(data.offset) || Math.abs(data.offset) > 400 || data.offset % 10 ||
          !Array.isArray(data.cuts) || data.cuts.length > 256 || data.cuts[0]?.at !== 0 ||
          !Array.isArray(data.accents) || data.accents.length > 2048) throw Error();
      if (Math.abs(duration - data.duration) > .1) {
        status.textContent = '曲长不符，请先换回原曲。当前编排已保留。';
        return;
      }
      if (data.cuts.some(({at,act},i) => !acts.includes(act) || !valid(at) ||
          (i && (at - data.cuts[i-1].at < .09999 || at >= duration))) ||
          data.accents.some((at,i) => !valid(at) || (i && at <= data.accents[i-1]))) throw Error();
      remember();
      restore(data);
      status.textContent = '编排已载入，按「从头演出」试听。';
    } catch { status.textContent = '无法读取这份编排，当前编排已保留。'; }
  };
  function reset(seconds, analysis, original, all) {
    version++;
    history.length = 0;
    duration = seconds;
    accents = analysis.accents;
    snap = analysis.snap;
    demo = original;
    cuts = [{act:$('#acts').value,at:0}];
    if (all) arrange();
    else update();
  }
  function close() {
    version++;
    dialog.close();
    history.length = 0;
    cuts = accents = snap = null;
    list.replaceChildren();
    $('#cutBar').replaceChildren();
    $('#timeline').replaceChildren();
  }
  return { current, segment, insert, reset, close, remember };
}
