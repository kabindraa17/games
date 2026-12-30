// Everything the level-based games have in common: title screen, level select,
// HUD, pause and result panels, canvas sizing, input and the frame loop.
//
// A game passes a config and gets back a shell. The game object implements:
//   start(index)            load a level
//   update(dt)              advance (not called while paused)
//   render(ctx, time)       draw in logical units (cfg.width x cfg.height)
//   pointer(type, p)        type: down | move | up | cancel, p: { x, y, touch }
//   key(event, down)        optional; return true when the key was used
import { Progress } from './progress.js';
import { Sound } from './sound.js';

const icon = body => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
const ICONS = {
  levels: icon('<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>'),
  restart: icon('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
  pause: icon('<path d="M8 5v14M16 5v14"/>'),
  soundOn: icon('<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>'),
  soundOff: icon('<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/>'),
  lock: icon('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>')
};

const stars = n => [0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}">★</i>`).join('');

export function createShell(cfg) {
  const total = cfg.levels.length;
  const progress = new Progress(cfg.storageKey, total);
  const sound = new Sound();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tools = cfg.tools || [];

  const app = document.getElementById('app');
  app.innerHTML = `
    <section class="home" id="home" aria-labelledby="title">
      <a class="back-link" href="../"><span aria-hidden="true">←</span> Games</a>
      <div class="intro">
        <div class="art" aria-hidden="true">${cfg.art}</div>
        <div>
          <h1 id="title">${cfg.title}</h1>
          <p class="tagline">${cfg.tagline}</p>
          <button class="btn primary" id="continue" type="button"></button>
        </div>
      </div>
      <div class="levels-head">
        <h2>Levels</h2>
        <p id="star-total"></p>
      </div>
      <ol class="levels" id="levels"></ol>
      <h2>How to play</h2>
      <ul class="how">${cfg.how.map(line => `<li>${line}</li>`).join('')}</ul>
    </section>

    <section class="play" id="play" hidden aria-label="${cfg.title}">
      <header class="hud">
        <button class="icon-btn" id="to-levels" type="button" aria-label="Back to levels" title="Levels">${ICONS.levels}</button>
        <div class="hud-title"><b id="hud-level"></b><span id="hud-name"></span></div>
        <div class="hud-stat" id="hud-stat"></div>
        ${cfg.realtime ? `<button class="icon-btn" id="pause" type="button" aria-label="Pause" title="Pause (P)">${ICONS.pause}</button>` : ''}
        <button class="icon-btn" id="restart" type="button" aria-label="Restart level" title="Restart (R)">${ICONS.restart}</button>
        <button class="icon-btn" id="mute" type="button" title="Sound (M)"></button>
      </header>
      <div class="canvas-wrap" id="wrap">
        <canvas id="canvas" tabindex="0" aria-label="${cfg.title} playfield"></canvas>
      </div>
      <footer class="play-foot">
        <p id="tip" aria-live="polite"></p>
        ${tools.length ? `<div class="tools">${tools.map((t, i) =>
          `<button class="btn small" data-tool="${i}" type="button">${t.label}</button>`).join('')}</div>` : ''}
      </footer>
      <div class="panel-wrap" id="panel-wrap" hidden>
        <div class="panel" role="dialog" aria-modal="true" aria-labelledby="panel-title">
          <div class="stars big" id="panel-stars" aria-hidden="true"></div>
          <h2 id="panel-title"></h2>
          <p id="panel-text"></p>
          <div class="cards" id="panel-cards" hidden></div>
          <div class="panel-actions" id="panel-actions"></div>
        </div>
      </div>
    </section>`;

  const $ = id => document.getElementById(id);
  const canvas = $('canvas');
  const ctx = canvas.getContext('2d');
  let game = null;
  let level = 0;
  let playing = false;
  let paused = false;
  let panelOpen = false;
  let choosing = null; // callback while a choice is on screen
  let scale = 1;
  let last = 0;

  // ---- Canvas -------------------------------------------------------------
  const resize = () => {
    const box = $('wrap').getBoundingClientRect();
    if (!box.width || !box.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    scale = Math.min(box.width / cfg.width, box.height / cfg.height);
    canvas.style.width = `${cfg.width * scale}px`;
    canvas.style.height = `${cfg.height * scale}px`;
    canvas.width = Math.round(cfg.width * scale * dpr);
    canvas.height = Math.round(cfg.height * scale * dpr);
    ctx.setTransform(canvas.width / cfg.width, 0, 0, canvas.height / cfg.height, 0, 0);
  };
  new ResizeObserver(resize).observe($('wrap'));

  const frame = now => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (playing) {
      if (!paused) game.update(dt);
      if (playing) game.render(ctx, now / 1000);
    }
    requestAnimationFrame(frame);
  };

  // ---- Screens ------------------------------------------------------------
  const drawHome = () => {
    const next = progress.nextIndex;
    const allDone = progress.doneCount === total;
    $('continue').textContent = allDone ? 'Play again' : progress.doneCount ? `Continue: level ${next + 1}` : 'Play';
    $('star-total').innerHTML = `<b>${progress.starTotal}</b> of ${total * 3} stars`;
    $('levels').innerHTML = cfg.levels.map((l, i) => {
      const open = progress.isOpen(i);
      const done = progress.isDone(i);
      const label = `Level ${i + 1}, ${l.name}${done ? `, finished with ${progress.starsFor(i)} of 3 stars` : open ? '' : ', locked'}`;
      return `<li><button type="button" data-level="${i}" class="${done ? 'done' : ''}${i === next && !allDone ? ' next' : ''}" aria-label="${label}" title="${l.name}" ${open ? '' : 'disabled'}>
        <b>${open ? i + 1 : ICONS.lock}</b>
        <span class="stars">${stars(done ? progress.starsFor(i) : 0)}</span>
      </button></li>`;
    }).join('');
  };

  const closePanel = () => {
    panelOpen = false;
    choosing = null;
    $('panel-wrap').hidden = true;
    $('panel-cards').hidden = true;
  };

  const goHome = () => {
    playing = false;
    paused = false;
    closePanel();
    $('play').hidden = true;
    $('home').hidden = false;
    document.body.classList.remove('in-play');
    drawHome();
    $('continue').focus({ preventScroll: true });
  };

  const start = i => {
    sound.unlock();
    level = i;
    paused = false;
    closePanel();
    $('home').hidden = true;
    $('play').hidden = false;
    document.body.classList.add('in-play');
    $('hud-level').textContent = `Level ${i + 1}`;
    $('hud-name').textContent = cfg.levels[i].name;
    shell.tip(cfg.levels[i].tip || '');
    resize();
    game.start(i);
    playing = true;
    canvas.focus({ preventScroll: true });
  };

  const openPanel = ({ title, text, starCount = null, actions }) => {
    panelOpen = true;
    choosing = null;
    $('panel-cards').hidden = true;
    $('panel-title').textContent = title;
    $('panel-text').textContent = text;
    $('panel-stars').hidden = starCount === null;
    $('panel-stars').innerHTML = starCount === null ? '' : stars(starCount);
    $('panel-actions').replaceChildren(...actions.map(([label, run], i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `btn${i === 0 ? ' primary' : ''}`;
      b.textContent = label;
      b.addEventListener('click', run);
      return b;
    }));
    $('panel-wrap').hidden = false;
    $('panel-actions').firstChild?.focus({ preventScroll: true });
  };

  const resume = () => {
    paused = false;
    closePanel();
    canvas.focus({ preventScroll: true });
  };

  const pause = () => {
    if (!playing || paused || panelOpen) return;
    paused = true;
    openPanel({
      title: 'Paused',
      text: cfg.levels[level].name,
      actions: [['Resume', resume], ['Restart level', () => start(level)], ['Levels', goHome]]
    });
  };

  const drawMute = () => {
    $('mute').innerHTML = sound.muted ? ICONS.soundOff : ICONS.soundOn;
    $('mute').setAttribute('aria-label', sound.muted ? 'Turn sound on' : 'Turn sound off');
  };
  const toggleMute = () => { sound.unlock(); sound.toggle(); drawMute(); };

  const shell = {
    ctx, sound, progress, reduced,
    get level() { return level; },
    stat(html) { $('hud-stat').innerHTML = html; },
    tip(text) { if ($('tip').textContent !== text) $('tip').textContent = text; },
    win({ stars: count, text }) {
      const hadBefore = progress.isDone(level);
      const improved = progress.record(level, count);
      sound.win(count);
      const lastLevel = level === total - 1;
      const finishedAll = progress.doneCount === total;
      openPanel({
        title: lastLevel ? (finishedAll ? 'You finished every level' : 'Last level cleared') : 'Level cleared',
        text: hadBefore && improved ? `${text} New best.` : text,
        starCount: count,
        actions: [
          lastLevel ? ['See all levels', goHome] : ['Next level', () => start(level + 1)],
          ['Play again', () => start(level)],
          ...(lastLevel ? [] : [['Levels', goHome]])
        ]
      });
    },
    // Stop the game and offer cards: [{ name, text, icon, tag }]. Calls done(index).
    choose({ title, text, options, done }) {
      openPanel({ title, text, actions: [] });
      paused = true;
      choosing = i => { resume(); done(i); };
      $('panel-cards').hidden = false;
      $('panel-cards').replaceChildren(...options.map((o, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'card';
        b.innerHTML = `${o.icon}<span><b>${o.name}</b>${o.tag ? `<em>${o.tag}</em>` : ''}<small>${o.text}</small></span><kbd>${i + 1}</kbd>`;
        b.addEventListener('click', () => choosing?.(i));
        return b;
      }));
      $('panel-cards').firstChild.focus({ preventScroll: true });
    },
    lose({ title, text }) {
      sound.lose();
      openPanel({ title, text, actions: [['Try again', () => start(level)], ['Levels', goHome]] });
    }
  };

  // ---- Input --------------------------------------------------------------
  const toPoint = e => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale, touch: e.pointerType !== 'mouse' };
  };
  const active = () => playing && !paused && !panelOpen;

  // The whole play area takes input, so a drag can start or end off the canvas.
  const wrap = $('wrap');
  wrap.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    sound.unlock();
    if (!active()) return;
    wrap.setPointerCapture(e.pointerId);
    game.pointer('down', toPoint(e));
  });
  wrap.addEventListener('pointermove', e => active() && game.pointer('move', toPoint(e)));
  wrap.addEventListener('pointerup', e => active() && game.pointer('up', toPoint(e)));
  wrap.addEventListener('pointercancel', e => playing && game.pointer('cancel', toPoint(e)));

  addEventListener('keydown', e => {
    if (!playing || e.metaKey || e.ctrlKey || e.altKey) return;
    sound.unlock();
    const k = e.key.toLowerCase();
    if (k === 'm') return toggleMute();
    if (k === 'r' && !e.repeat) return start(level);
    if (choosing) {
      const n = Number(k) - 1;
      if (n >= 0 && n < $('panel-cards').children.length) choosing(n);
      if (k === 'escape') goHome();
      return;
    }
    if (cfg.realtime && (k === 'p' || k === 'escape') && !e.repeat) {
      if (paused) resume(); else pause();
      return;
    }
    if (k === 'escape') return goHome();
    if (!active()) return;
    const tool = tools.find(t => t.key === k);
    if (tool) { tool.run(); return; }
    // Leave Space and Enter alone when a HUD button has focus.
    if ((k === ' ' || k === 'enter') && e.target.closest?.('button')) return;
    if (game.key?.(e, true)) e.preventDefault();
  });
  addEventListener('keyup', e => { if (playing) game.key?.(e, false); });

  $('levels').addEventListener('click', e => {
    const b = e.target.closest('button[data-level]');
    if (b) start(Number(b.dataset.level));
  });
  $('continue').addEventListener('click', () => start(progress.nextIndex));
  $('to-levels').addEventListener('click', goHome);
  $('restart').addEventListener('click', () => start(level));
  $('mute').addEventListener('click', toggleMute);
  $('pause')?.addEventListener('click', pause);
  app.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => {
    if (active()) tools[Number(b.dataset.tool)].run();
    canvas.focus({ preventScroll: true });
  }));
  if (cfg.realtime) {
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    addEventListener('blur', pause);
  }

  shell.run = g => {
    game = g;
    drawMute();
    drawHome();
    requestAnimationFrame(t => { last = t; frame(t); });
  };
  return shell;
}
