'use strict';
/* ===== Efeitos sonoros sintetizados (WebAudio, sem arquivos) ===== */
const SFX = (function(){
  let ctx = null, muted = false, vol = .5;
  try { muted = localStorage.getItem('geo_mute')==='1'; } catch(e){}
  const ac = () => { if (!ctx){ try { ctx = new (window.AudioContext||window.webkitAudioContext)(); } catch(e){ return null; } } if (ctx.state==='suspended') ctx.resume(); return ctx; };
  function tone(f, t0, d, type, v, f2){
    const c = ac(); if (!c) return; const o = c.createOscillator(), g = c.createGain(); o.type = type||'sine'; o.frequency.setValueAtTime(f, c.currentTime+t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, c.currentTime+t0+d);
    g.gain.setValueAtTime(0.0001, c.currentTime+t0); g.gain.exponentialRampToValueAtTime((v||.3)*vol, c.currentTime+t0+.012); g.gain.exponentialRampToValueAtTime(.0001, c.currentTime+t0+d);
    o.connect(g); g.connect(c.destination); o.start(c.currentTime+t0); o.stop(c.currentTime+t0+d+.05);
  }
  function noise(t0, d, v, hz, type){
    const c = ac(); if (!c) return; const n = Math.floor(c.sampleRate*d), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0);
    for (let i=0;i<n;i++) x[i] = (Math.random()*2-1)*(1-i/n);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = type||'lowpass'; f.frequency.value = hz||800;
    g.gain.value = (v||.3)*vol; s.connect(f); f.connect(g); g.connect(c.destination); s.start(c.currentTime+t0);
  }
  const S = {
    click(){ tone(620, 0, .05, 'square', .06); },
    turn(){ tone(330, 0, .09, 'triangle', .18); tone(440, .08, .12, 'triangle', .18); },
    build(){ tone(520, 0, .08, 'triangle', .22); tone(780, .08, .16, 'triangle', .22); },
    battle(){ noise(0, .35, .45, 700); tone(90, 0, .3, 'sawtooth', .25, 40); },
    capture(){ [392,494,587,784].forEach((f,i) => tone(f, i*.11, .22, 'square', .14)); noise(0, .2, .25, 900); },
    missile(){ tone(900, 0, .5, 'sawtooth', .16, 140); noise(.35, .4, .4, 500); },
    nuke(){ noise(0, 2.2, .7, 300); tone(60, 0, 2, 'sine', .5, 25); tone(120, .05, 1.2, 'sawtooth', .25, 30); },
    war(){ tone(196, 0, .4, 'sawtooth', .2); tone(147, .35, .6, 'sawtooth', .2); },
    betray(){ tone(220, 0, .18, 'square', .2); tone(165, .18, .18, 'square', .2); tone(110, .36, .4, 'square', .22); },
    peace(){ [523,659,784].forEach((f,i) => tone(f, i*.13, .35, 'sine', .2)); },
    alert(){ tone(740, 0, .12, 'square', .14); tone(740, .18, .12, 'square', .14); },
    win(){ [523,659,784,1046,784,1046].forEach((f,i) => tone(f, i*.14, .3, 'triangle', .25)); },
    lose(){ [392,330,262,196].forEach((f,i) => tone(f, i*.22, .4, 'sawtooth', .18)); },
    coin(){ tone(1200, 0, .07, 'square', .12); tone(1800, .07, .16, 'square', .12); }
  };
  return {
    play(n){ if (muted || !S[n]) return; try { S[n](); } catch(e){} },
    get muted(){ return muted; },
    toggle(){ muted = !muted; try { localStorage.setItem('geo_mute', muted?'1':'0'); } catch(e){} if (!muted) S.click(); return muted; }
  };
})();
