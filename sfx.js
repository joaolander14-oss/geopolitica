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
  /* ---- paleta "central de comando": graves, ondas ásperas, ruído e estática ---- */
  const drum = (t0, v) => { noise(t0, .12, (v||.4), 220); tone(85, t0, .14, 'sine', (v||.4)*.7, 45); };
  const S = {
    click(){ noise(0, .035, .35, 1100, 'bandpass'); tone(150, 0, .05, 'square', .1, 90); },
    turn(){ tone(220, 0, .07, 'square', .16); tone(220, .17, .07, 'square', .16); tone(165, .34, .16, 'square', .18); noise(.34, .1, .12, 1600, 'bandpass'); },
    build(){ noise(0, .22, .6, 260); tone(72, 0, .2, 'sine', .5, 38); tone(110, .02, .1, 'sawtooth', .1, 60); },
    battle(){ noise(0, .35, .45, 700); tone(90, 0, .3, 'sawtooth', .25, 40); },
    capture(){ for (let i = 0; i < 8; i++) drum(i*.06, .12 + i*.04); [392,392,588,784].forEach((f,i) => tone(f, .55 + [0,.2,.38,.6][i], i === 3 ? .5 : .16, 'sawtooth', .16)); noise(.5, .2, .12, 900); },
    missile(){ tone(900, 0, .5, 'sawtooth', .16, 140); noise(.35, .4, .4, 500); },
    nuke(){ noise(0, 2.2, .7, 300); tone(60, 0, 2, 'sine', .5, 25); tone(120, .05, 1.2, 'sawtooth', .25, 30); },
    war(){ tone(196, 0, .4, 'sawtooth', .2); tone(147, .35, .6, 'sawtooth', .2); },
    betray(){ tone(220, 0, .18, 'square', .2); tone(165, .18, .18, 'square', .2); tone(110, .36, .4, 'square', .22); },
    peace(){ [523,659,784].forEach((f,i) => tone(f, i*.13, .35, 'sine', .2)); },
    alert(){ tone(520, 0, .45, 'sawtooth', .13, 900); tone(900, .45, .45, 'sawtooth', .13, 520); },
    win(){ drum(0, .35); [[196,0,.14],[196,.17,.1],[262,.3,.2],[196,.55,.14],[262,.72,.16],[330,.95,.5]].forEach(([f,t,d]) => tone(f, t, d, 'sawtooth', .2)); drum(.95, .4); },
    lose(){ noise(0, 1.8, .45, 2200, 'bandpass'); noise(.5, 1.2, .3, 3400, 'bandpass'); tone(110, 0, 1.4, 'sawtooth', .12, 38); },
    coin(){ tone(520, 0, .28, 'sine', .15); tone(548, 0, .28, 'sine', .15); tone(1040, 0, .08, 'triangle', .1); },
    radio(){ noise(0, .14, .3, 1800, 'bandpass'); noise(.2, .22, .26, 2500, 'bandpass'); tone(1150, .44, .06, 'square', .05); noise(.52, .12, .18, 1500, 'bandpass'); },
    siren(){ for (let i = 0; i < 2; i++){ tone(380, i*1.5, .75, 'sawtooth', .16, 760); tone(760, i*1.5 + .75, .75, 'sawtooth', .16, 380); } },
    morse(){ let t = 0; [1,3,1,1,3,3,1].forEach(d => { tone(880, t, d*.07, 'square', .08); t += d*.07 + .07; }); },
    march(){ for (let i = 0; i < 10; i++){ drum(i*.17, i%4 === 0 ? .5 : .3); } }
  };
  /* zumbido grave de fundo durante guerra ativa */
  let amb = null;
  function drone(on){
    const c = ctx || (on ? ac() : null); if (!c) return;
    if (on && !muted && !amb){
      const o1 = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
      o1.type = 'sawtooth'; o1.frequency.value = 55; o2.type = 'sawtooth'; o2.frequency.value = 55.9; f.type = 'lowpass'; f.frequency.value = 140;
      g.gain.setValueAtTime(.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(.035*vol, c.currentTime + 2);
      l.frequency.value = .12; lg.gain.value = .012*vol; l.connect(lg); lg.connect(g.gain);
      o1.connect(f); o2.connect(f); f.connect(g); g.connect(c.destination); o1.start(); o2.start(); l.start(); amb = {o1, o2, l, g};
    } else if ((!on || muted) && amb){
      const a = amb; amb = null; try { a.g.gain.cancelScheduledValues(c.currentTime); a.g.gain.setTargetAtTime(.0001, c.currentTime, .4); setTimeout(() => { try { a.o1.stop(); a.o2.stop(); a.l.stop(); } catch(e){} }, 1800); } catch(e){}
    }
  }
  return {
    play(n){ if (muted || !S[n]) return; try { S[n](); } catch(e){} },
    drone(on){ try { drone(on); } catch(e){} },
    get muted(){ return muted; },
    toggle(){ muted = !muted; try { localStorage.setItem('geo_mute', muted?'1':'0'); } catch(e){} if (muted) drone(false); else S.click(); return muted; }
  };
})();
