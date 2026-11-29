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
  /* ---------- música de fundo (gerada ao vivo, sem arquivos): pads + arpejo; fica tensa durante guerras ---------- */
  let mOn = true, mood = 0, mNode = null, mTimer = null, mNext = 0, mBar = 0;
  try { mOn = localStorage.getItem('geo_music') !== '0'; } catch(e){}
  const NOTE = n => 440*Math.pow(2, (n-69)/12);
  const PROG = [ [[57,60,64],[53,57,60],[48,52,55],[55,59,62]],            // calmo: Lá menor – Fá – Dó – Sol
                 [[50,53,57],[46,50,53],[43,46,50],[45,49,52]] ];          // tenso: Ré menor – Si♭ – Sol menor – Lá
  function musicBus(c){
    if (mNode) return mNode;
    const out = c.createGain(); out.gain.value = .0001; out.gain.setTargetAtTime(.5, c.currentTime, 2);
    const dl = c.createDelay(1.5), fb = c.createGain(), lp = c.createBiquadFilter(); dl.delayTime.value = .46; fb.gain.value = .38; lp.type = 'lowpass'; lp.frequency.value = 1800;
    dl.connect(lp); lp.connect(fb); fb.connect(dl); const wet = c.createGain(); wet.gain.value = .45; lp.connect(wet); wet.connect(out); out.connect(c.destination);
    return mNode = {out, dl};
  }
  function mTone(c, bus, f, t, d, type, v, lpf, wet){
    const o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter(); o.type = type; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = lpf;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(1.2, d*.35)); g.gain.linearRampToValueAtTime(.0001, t + d);
    o.connect(fl); fl.connect(g); g.connect(bus.out); if (wet) g.connect(bus.dl); o.start(t); o.stop(t + d + .1);
  }
  function mDrum(c, bus, t, f, v){
    const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f*.5, t + .25);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + .35); o.connect(g); g.connect(bus.out); o.start(t); o.stop(t + .4);
  }
  function mBarPlay(c, t){
    const bus = musicBus(c), beat = mood ? .75 : .9, bar = beat*4, ch = PROG[mood][mBar % 4];
    ch.forEach((n, i) => { mTone(c, bus, NOTE(n), t, bar*1.15, 'triangle', .05, 900, true); mTone(c, bus, NOTE(n+12)*1.002, t + .05*i, bar*1.1, 'sine', .03, 1500, true); });
    mTone(c, bus, NOTE(ch[0]-24), t, bar*.95, 'sine', .12, 300, false);
    const arp = [0,1,2,1,2,1,2,1];
    arp.forEach((k, i) => { if (!mood && (mBar + i) % 3 === 2) return; mTone(c, bus, NOTE(ch[k] + 12 + (i % 4 === 3 ? 12 : 0)), t + i*beat/2, beat*1.6, 'triangle', mood ? .035 : .028, 2200, true); });
    if (mood){ mDrum(c, bus, t, 70, .35); mDrum(c, bus, t + beat*2, 70, .3); mDrum(c, bus, t + beat*3.5, 90, .18); }
    mBar++; return bar;
  }
  function mSched(){
    const c = ctx; if (!c || !mOn || muted) return;
    while (mNext < c.currentTime + 1.6){ if (mNext < c.currentTime) mNext = c.currentTime + .1; mNext += mBarPlay(c, mNext); }
  }
  function musicStart(){
    if (!mOn || muted || mTimer) return; const c = ac(); if (!c) return;
    const b = musicBus(c); b.out.gain.cancelScheduledValues(c.currentTime); b.out.gain.setTargetAtTime(.5, c.currentTime, 1.5);
    mNext = c.currentTime + .2; mSched(); mTimer = setInterval(mSched, 400);
  }
  function musicStop(){
    if (mTimer){ clearInterval(mTimer); mTimer = null; }
    if (ctx && mNode){ mNode.out.gain.cancelScheduledValues(ctx.currentTime); mNode.out.gain.setTargetAtTime(.0001, ctx.currentTime, .6); }
  }
  /* navegadores só liberam áudio após um gesto do usuário */
  const unlock = () => { musicStart(); };
  try { ['pointerdown','keydown'].forEach(ev => document.addEventListener(ev, unlock, {once:true})); } catch(e){}
  return {
    play(n){ if (muted || !S[n]) return; try { S[n](); } catch(e){} },
    drone(on){ try { drone(on); } catch(e){} },
    mood(war){ const m = war ? 1 : 0; if (m !== mood){ mood = m; } },
    get music(){ return mOn; },
    toggleMusic(){ mOn = !mOn; try { localStorage.setItem('geo_music', mOn ? '1' : '0'); } catch(e){} if (mOn) musicStart(); else musicStop(); return mOn; },
    get muted(){ return muted; },
    toggle(){ muted = !muted; try { localStorage.setItem('geo_mute', muted?'1':'0'); } catch(e){} if (muted){ drone(false); musicStop(); } else { S.click(); musicStart(); } return muted; }
  };
})();
