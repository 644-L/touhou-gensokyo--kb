'use strict';

// Capture just the composited stage and the song bus. No screen or mic access.
function makeShowRecorder() {
  const finish = $('#finishVideo'), record = $('#record');
  const type = window.MediaRecorder && HTMLCanvasElement.prototype.captureStream &&
    ['video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(x => MediaRecorder.isTypeSupported(x));
  if (!type) {
    record.disabled = true;
    record.textContent = '不支持录制';
  }
  let recording = null;
  function end() {
    if (!recording) return;
    const {recorder,stream,gain,bus} = recording;
    recording = null;
    if (recorder.state !== 'inactive') recorder.stop();
    gain.disconnect(bus);
    stream.getTracks().forEach(track => track.stop());
    finish.hidden = true;
    document.body.classList.remove('recording');
  }
  function start(ctx,gain) {
    const screen = document.createElement('canvas');
    const ratio = Math.min(1, 1600 / Math.max(canvas.width,canvas.height));
    screen.width = Math.max(2,2*Math.round(canvas.width*ratio/2));
    screen.height = Math.max(2,2*Math.round(canvas.height*ratio/2));
    const output = screen.getContext('2d',{alpha:false});
    let stream, bus;
    try {
      stream = screen.captureStream(30);
      bus = ctx.createMediaStreamDestination();
      stream.addTrack(bus.stream.getAudioTracks()[0]);
      gain.connect(bus);
      const recorder = new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:5000000});
      const chunks = [];
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = () => {
        if (!chunks.length) { notifyShow('没有录到画面，请重新录制'); return; }
        const ext = type.includes('mp4') ? 'mp4' : 'webm';
        downloadShow(new Blob(chunks,{type:recorder.mimeType}), '随乐演武.'+ext);
      };
      recorder.onerror = () => { end(); notifyShow('录制中断，请检查浏览器支持'); };
      recorder.start(1000);
      recording = {stream,recorder,gain,bus,output};
      document.body.classList.add('recording');
      finish.hidden = false;
      return true;
    } catch {
      if (bus) gain.disconnect(bus);
      stream?.getTracks().forEach(track => track.stop());
      $('#planStatus').textContent = '浏览器无法启动录制，仍可导出编排。';
      return false;
    }
  }
  function capture() {
    if (!recording) return;
    const c = recording.output, {width:w,height:h} = c.canvas;
    const source = mirror ? $('#mirrors') : glass ? $('#glass') : canvas;
    const scale = Math.min(w/source.width,h/source.height);
    const width = scale*source.width, height = scale*source.height;
    c.fillStyle = '#050619';
    c.fillRect(0,0,w,h);
    if (source === canvas && !collapse) {
      const glow = c.createRadialGradient(w/2,h*.47,0,w/2,h*.47,Math.min(w,h)*.78);
      glow.addColorStop(0,rift?'#181238':butterfly?'#28123a':['#420f20','#3c1438','#0e2d4a','#46210c'][paletteIdx]);
      glow.addColorStop(1,'#070611');
      c.fillStyle = glow;
      c.fillRect(0,0,w,h);
    }
    c.drawImage(source,(w-width)/2,(h-height)/2,width,height);
    const bridge = $('#passage');
    if (!bridge.hidden) c.drawImage(bridge,(w-width)/2,(h-height)/2,width,height);
  }
  finish.onclick = () => play(false);
  return {start,end,capture,get active(){return !!recording;}};
}
