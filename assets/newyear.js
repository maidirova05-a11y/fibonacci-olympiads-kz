// Новогоднее оформление. Скрипт сам проверяет дату и вне сезона ничего не делает.
// Подключён на всех страницах; после правки — node scripts/version-assets.mjs
(() => {
  'use strict';
  // ---------- Общая часть (одинаковая на сайтах Atlantia и Fibonacci) ----------
  // Сезон: 15 декабря – 14 января по времени Астаны (UTC+5), каждый год сам включается и выключается.
  const now = new Date(Date.now() + 5 * 3600e3);
  const [Y, M, D] = [now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()];
  const YEAR = M === 11 && D >= 15 ? Y + 1 : M === 0 && D <= 14 ? Y : 0;
  if (!YEAR) return;

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s) => document.querySelector(s);
  const el = (cls, html = '', tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
  const deco = (cls, html, tag) => { const e = el(cls, html, tag); e.setAttribute('aria-hidden', 'true'); return e; };

  // Гирлянда: повторяющийся фон, провод с лампочками и две группы свечения, мигающие по очереди
  function garland(wire, colors) {
    const W = 168, n = 6;
    const url = (b) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="22">${b}</svg>`)}")`;
    const each = (f) => Array.from({ length: n }, (_, i) => { const t = (i + .5) / n; return f(W * t, 2 + 20 * t * (1 - t), colors[i % colors.length], i); }).join('');
    const glow = (odd) => url(each((x, y, c, i) => (i % 2 === odd ? `<circle cx="${x}" cy="${y + 5}" r="7" fill="${c}" opacity=".28"/><ellipse cx="${x}" cy="${y + 5}" rx="2.8" ry="4" fill="${c}"/><circle cx="${x - 1}" cy="${y + 3.8}" r="1" fill="#fff" opacity=".9"/>` : '')));
    const base = url(`<path d="M0 2Q${W / 2} 12 ${W} 2" fill="none" stroke="${wire}" stroke-width="1.2"/>` + each((x, y, c) => `<path d="M${x - 1.6} ${y - .6}h3.2v2h-3.2z" fill="${wire}"/><ellipse cx="${x}" cy="${y + 5}" rx="2.7" ry="3.9" fill="${c}" opacity=".55"/>`));
    const g = deco('ny-garland', '<i></i><i></i><i></i>');
    [base, glow(0), glow(1)].forEach((u, i) => { g.children[i].style.backgroundImage = u; });
    return g;
  }

  // Canvas ёлки: 30 кадров в секунду, вне экрана и в фоновой вкладке не рисуется, при «меньше движения» и без видеоускорения — один
  // неподвижный кадр. setup вызывается заново при смене размера и после сброса видеокарты (браузер тогда забывает масштаб холста).
  function animate(canvas, setup) {
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, dpr = 1, raf = 0, last = 0, seen = true, draw = null;
    const paint = (t) => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(t); };
    const loop = (t) => { raf = requestAnimationFrame(loop); if (t - last < 29) return; last = t; paint(t); };
    const sync = () => {
      cancelAnimationFrame(raf);
      if (!draw) return;
      if (calm || !hasGpu()) paint(0); else if (seen && !document.hidden) raf = requestAnimationFrame(loop);
    };
    const build = () => {
      dpr = Math.min(devicePixelRatio || 1, 1.5);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      draw = w && h ? setup(ctx, w, h) : null;
      sync();
    };
    new ResizeObserver(build).observe(canvas);
    canvas.addEventListener('contextrestored', build);
    new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; sync(); }).observe(canvas);
    document.addEventListener('visibilitychange', sync);
  }

  /** Есть ли у браузера видеоускорение. Без него каждый кадр любого движения рисует процессор. */
  let gpu;
  function hasGpu() {
      if (gpu === undefined) {
          const gl = document.createElement('canvas').getContext('webgl', { failIfMajorPerformanceCaveat: true });
          const info = gl?.getExtension('WEBGL_debug_renderer_info');
      // Без видеокарты Chrome подставляет программную (SwiftShader, llvmpipe, Microsoft Basic Render)
      gpu = Boolean(gl) && !/swiftshader|llvmpipe|software|basic render/i.test(info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '');
          gl?.getExtension('WEBGL_lose_context')?.loseContext();
      }
      return gpu;
  }
  /** Длительность, задержка и шаги анимации, выровненные по общим тактам: все слои меняются в одном кадре, 30 раз в секунду, без видеоускорения — 12. */
  function ticks(ms, delay = 0) {
      const tick = 1000 / (hasGpu() ? 30 : 12), n = Math.max(1, Math.round(ms / tick));
      return { duration: n * tick, delay: Math.round(delay / tick) * tick, easing: `steps(${n})`, iterations: Infinity };
  }
  /**
   * Снегопад внутри box. Каждая снежинка — маленький отдельный слой с готовой траекторией: её двигает видеокарта,
   * страница не перерисовывается и скрипт в кадрах не участвует (холст во весь экран заметно тормозил).
   * Вне экрана — пауза, при «меньше движения» снежинки неподвижны.
   * soft — блоки с текстом: над ними снежинки размыты, чтобы не мешать читать.
   */
  function startSnow(box, { density = 13000, max = 30, color = '#fff', shapes = [], colors = ['#fff'], soft = [] } = {}) {
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const rnd = (a, b) => a + Math.random() * (b - a);
      let w = 0, h = 0, visible = true;
      let runs = [];
      const sync = () => runs.forEach((a) => (visible && !still ? a.play() : a.pause()));
      const build = () => {
          const [nw, nh] = [box.clientWidth, box.clientHeight];
          // Адресная строка телефона чуть меняет высоту при прокрутке: из-за неё снег заново не создаём
          if (!nw || !nh || (nw === w && Math.abs(nh - h) < 120))
              return;
          w = nw;
          h = nh;
          runs.forEach((a) => a.cancel());
          runs = [];
          const at = box.getBoundingClientRect();
          const zones = soft.flatMap((e) => (e ? [e.getBoundingClientRect()] : [])).map((b) => [b.left - at.left - 32, b.top - at.top - 24, b.right - at.left + 24, b.bottom - at.top + 24]);
          /** 0 — снежинка на открытом месте, 1 — целиком над текстом. */
          const under = (x, y) => zones.reduce((m, [l, t, e, b]) => Math.max(m, Math.min(1, Math.max(0, Math.min(x - l, e - x, y - t, b - y) / 24))), 0);
          const nodes = [];
          const drop = (x, v, sway, spin, looks) => {
              const phase = rnd(0, 7), turn = rnd(0, 360), waves = h / 260, steps = zones.length ? 32 : 14, time = (h + 40) / v * 1000, delay = -Math.random() * time;
              for (const { background, size, alpha } of looks) {
                  const e = document.createElement('i');
                  e.style.cssText = `position:absolute;left:0;top:0;width:${size}px;height:${size}px;margin:${-size / 2}px;border-radius:50%;background:${background}`;
                  nodes.push(e);
                  runs.push(e.animate(Array.from({ length: steps + 1 }, (_, i) => {
                      const t = i / steps, px = x + Math.sin(phase + t * waves * 3) * sway, py = -20 + t * (h + 40);
                      return { transform: `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) rotate(${(turn + spin * t * time / 1000).toFixed(1)}deg)`, opacity: alpha(under(px, py)) };
                  }), ticks(time, delay)));
              }
          };
          const n = Math.min(max, Math.round(w * h / density));
          for (let i = 0; i < n; i++) {
              const r = rnd(.9, 3.2) ** 1.05;
              drop(rnd(0, w), 10 + r * 11, r * 5, 0, [{ background: color, size: r * 2, alpha: (k) => (.35 + r / 6) * (1 - .7 * k) }]);
          }
          // Крупные узорные снежинки: медленно кружатся и покачиваются
          const m = shapes.length ? Math.max(9, Math.min(26, Math.round(w * h / 32000))) : 0;
          for (let i = 0; i < m; i++) {
              const r = rnd(6, 14), tint = colors[i % colors.length], { arm, n: arms } = shapes[i % shapes.length];
              const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -12 24 24"><g fill="none" stroke="${tint}" stroke-width="${(12 / r).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round">${Array.from({ length: arms }, (_, j) => `<path d="${arm}" transform="rotate(${j * 360 / arms})"/>`).join('')}</g></svg>`;
              const looks = [{ background: `url("data:image/svg+xml,${encodeURIComponent(svg)}") center/100% 100%`, size: r * 2.4, alpha: (k) => .9 * (1 - k) }];
              if (zones.length)
                  looks.push({ background: `radial-gradient(closest-side,${tint},${tint}00)`, size: r * 3, alpha: (k) => .5 * k });
              drop((i + Math.random()) * w / m, 14 + r * 2, 16, rnd(-23, 23), looks);
          }
          box.replaceChildren(...nodes);
          sync();
      };
      const ro = new ResizeObserver(build);
      ro.observe(box);
      const io = new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; sync(); });
      io.observe(box);
      return () => { ro.disconnect(); io.disconnect(); runs.forEach((a) => a.cancel()); box.replaceChildren(); };
  }
  // shapes: [луч, сколько раз повторить по кругу]
  function snow(host, color, density, shapes, colors) {
    const box = deco('ny-snow');
    host.append(box);
    startSnow(box, { color, density, colors, shapes: shapes.map(([arm, n]) => ({ arm, n })) });
  }

  // Поздравление на языке страницы и выключатель снега (выбор запоминается)
  const TEXT = {
    ru: [`С Новым ${YEAR} годом!`, 'Выключить снег', 'Включить снег'],
    kk: [`Жаңа ${YEAR} жыл құтты болсын!`, 'Қарды өшіру', 'Қарды қосу'],
    en: [`Happy New Year ${YEAR}!`, 'Turn the snow off', 'Turn the snow on'],
  };
  function greeting() {
    const g = el('ny-greet', '<strong></strong><button type="button"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9 3.5l3 3 3-3M9 20.5l3-3 3 3M3.2 10.6l4.1-1.1-1.1-4.1M20.8 13.4l-4.1 1.1 1.1 4.1M20.8 10.6l-4.1-1.1 1.1-4.1M3.2 13.4l4.1 1.1-1.1 4.1"/></svg></button>', 'p');
    const root = document.documentElement, b = g.lastChild;
    let on = true;
    try { on = localStorage.getItem('ny-snow') !== 'off'; } catch { /* приватный режим */ }
    const paint = () => {
      const t = TEXT[root.lang] || TEXT[{ kz: 'kk' }[root.lang]] || TEXT.ru;
      g.firstChild.textContent = t[0];
      b.title = t[on ? 1 : 2]; b.setAttribute('aria-label', b.title);
      root.classList.toggle('ny-nosnow', !on);
    };
    b.addEventListener('click', () => { on = !on; try { if (on) localStorage.removeItem('ny-snow'); else localStorage.setItem('ny-snow', 'off'); } catch { /* приватный режим */ } paint(); });
    new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ['lang'] });
    paint();
    return g;
  }

  // Светящаяся ёлка-конус: точки на поверхности конуса медленно вращаются. pts: [{ y: 0…1, a: угол, c: цвет, r: размер }]
  function lightTree(cls, pts, star) {
    const c = deco('ny-tree ' + cls, '', 'canvas');
    animate(c, (ctx, w, h) => {
      const top = h * .09, H = h * .87, R = w * .44;
      return (t) => {
        const p = pts.map((q) => { const a = q.a + t / 5200; return { q, x: w / 2 + Math.cos(a) * R * q.y, y: top + H * q.y + Math.sin(a) * R * q.y * .13, z: Math.sin(a) }; }).sort((a, b) => a.z - b.z);
        for (const { q, x, y, z } of p) {
          const s = (q.r || 1) * (h / 560) * (2.6 + z), tw = calm ? 1 : .78 + .22 * Math.sin(t / 420 + q.a * 9);
          ctx.fillStyle = q.c;
          if (q.glow) { ctx.globalAlpha = .16 * tw * (z + 1.4) / 2.4; ctx.beginPath(); ctx.arc(x, y, s * 3, 0, 7); ctx.fill(); }
          ctx.globalAlpha = (.3 + .7 * (z + 1) / 2) * tw;
          ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fill();
        }
        ctx.globalAlpha = 1; ctx.fillStyle = star; ctx.beginPath();
        for (let i = 0; i < 10; i++) { const r = h * (i % 2 ? .018 : .045), a = i * Math.PI / 5 - Math.PI / 2; ctx.lineTo(w / 2 + Math.cos(a) * r, h * .06 + Math.sin(a) * r); }
        ctx.fill();
      };
    });
    return c;
  }

  const CSS = `
.ny-garland{position:absolute;z-index:-1;inset:0 0 auto;height:22px;overflow:hidden;pointer-events:none}
.ny-garland i{position:absolute;inset:0;background-repeat:repeat-x}
.ny-garland i:nth-child(3){opacity:.15}
.ny-snow{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.ny-nosnow .ny-snow{display:none}
.ny-tree{position:absolute;pointer-events:none}
.ny-greet{display:flex;align-items:center;justify-content:center;gap:4px;margin:0;line-height:1.3}
.ny-greet strong{font-weight:600}
.ny-greet button{display:grid;place-items:center;flex:none;width:40px;height:40px;padding:0;border:0;border-radius:12px;background:none;color:inherit;cursor:pointer}
.ny-greet button svg{width:20px;height:20px}
.ny-nosnow .ny-greet button{opacity:.55}
.ny-b .ny-garland i:nth-child(3){opacity:1}
.ny-b .ny-garland i:nth-child(2),.ny-b .ny-l1,html:not(.ny-b) .ny-l2{opacity:.15}
@media print{.ny-garland,.ny-snow,.ny-tree,.ny-greet,.ny-deco{display:none!important}}`;
  const style = (own) => document.head.append(el('', CSS + own, 'style'));
  // Огни мигают редким переключением класса, а не CSS-анимацией: та перерисовывала бы страницу 60 раз в секунду
  if (!calm) setInterval(() => { if (!document.hidden) document.documentElement.classList.toggle('ny-b'); }, 1800);
  // ---------- /Общая часть ----------

  // Fibonacci: шары с числами ряда висят на нитях той же длины, ёлка собрана по золотому углу, год разложен на числа Фибоначчи
  style(`
.ny-balls{position:absolute;left:max(12px,calc(50% - 650px));top:76px;height:400px;width:auto;pointer-events:none;overflow:visible}
.ny-balls text{font:700 1px var(--slab,'Roboto Slab',serif);fill:#fff;text-anchor:middle;dominant-baseline:central}
.ny-tree.phi{right:max(20px,calc(50% - 650px));top:104px;width:280px;height:min(500px,60svh)}
.hero>.ny-snow{z-index:0}
.ny-greet{flex-wrap:wrap;margin-top:22px;color:var(--red);font-size:18px}
.ny-greet .sum{flex-basis:100%;text-align:center;font-size:14px;color:var(--ink-3,#444);font-variant-numeric:tabular-nums}
@media (max-width:1180px){.ny-balls{height:min(280px,30svh);left:4px}.ny-tree.phi{display:none}}
@media (max-height:700px){.ny-greet{margin-top:8px}.ny-greet .sum{display:none}}
@media (max-width:760px){.ny-balls{height:150px;top:66px}}`);

  const header = $('header.top, #hdr');
  if (header) header.append(garland('#8b8378', ['#E1001B', '#E0A526', '#1F7A55']));

  const hero = $('.hero');
  if (hero) {
    // Длина нити = число ряда × 40, поэтому каждая следующая — сумма двух предыдущих
    const F = [1, 2, 3, 5, 8], col = [['#ffcf66', '#c98a10'], ['#3fae82', '#125a3c'], ['#ff5a6e', '#b00015'], ['#ffcf66', '#c98a10'], ['#ff5a6e', '#b00015']], xs = [270, 40, 206, 122, 50];
    const defs = col.slice(0, 3).map(([a, b], i) => `<radialGradient id="ny-b${i}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`).join('');
    const balls = F.map((n, i) => {
      const x = xs[i], y = n * 40, r = 13 + i * 6;
      return `<svg class="ny-balls ny-ball ny-deco" aria-hidden="true" viewBox="0 0 300 400" style="transform-origin:${x / 3}% 0"><defs>${defs}</defs><path d="M${x} -90V${y}" stroke="#b9b0a4" stroke-width="1.2"/><rect x="${x - r * .22}" y="${y - r * .06}" width="${r * .44}" height="${r * .3}" rx="2" fill="#b98a2a"/><circle cx="${x}" cy="${y + r * 1.15}" r="${r}" fill="url(#ny-b${i % 3})"/><ellipse cx="${x - r * .36}" cy="${y + r * .72}" rx="${r * .24}" ry="${r * .15}" fill="#fff" opacity=".6" transform="rotate(-32 ${x - r * .36} ${y + r * .72})"/><text x="${x}" y="${y + r * 1.2}" style="font-size:${r * .95}px">${n}</text></svg>`;
    }).join('');
    const holder = deco('', balls); // каждый шар — отдельный слой: качает их видеокарта, без перерисовки
    const lock = hero.querySelector('.lockup');
    const swing = [...holder.childNodes];
    lock.before(...swing);
    if (!calm && hasGpu()) swing.forEach((b, i) => b.animate([-1.6, 1.6, -1.6].map((a) => ({ transform: `rotate(${a}deg)`, easing: 'ease-in-out' })), ticks(10000, -i * 1300)));

    // 377 точек (тоже число Фибоначчи), каждая повёрнута относительно предыдущей на золотой угол
    const G = Math.PI * (3 - Math.sqrt(5));
    const pts = Array.from({ length: 377 }, (_, i) => { const ball = i % 13 === 8; return { y: Math.sqrt((i + 1) / 377), a: i * G, c: ball ? (i % 2 ? '#E1001B' : '#E0A526') : '#1F7A55', r: ball ? 2.3 : 1.15 }; });
    lock.before(lightTree('phi', pts, '#E0A526'));
    // Снежинки-спирали: число лучей — из ряда Фибоначчи (5 и 8)
    snow(hero, '#A9C6D8', 16000, [['M0 0C4.4-1 5.6-6 2-9.2C.2-10.6-2-8.6-.4-7.4', 5], ['M0 0C2.6-2.4 2.8-6 .6-9.6', 8]], ['#7FAECB', '#E1001B', '#7FAECB', '#E0A526', '#7FAECB']);
    lock.before($('.hero > .ny-snow'));

    // Представление года суммой несоседних чисел Фибоначчи (теорема Цекендорфа)
    const fib = [1, 2]; while (fib[fib.length - 1] < YEAR) fib.push(fib[fib.length - 1] + fib[fib.length - 2]);
    let rest = YEAR; const parts = [];
    for (const f of fib.reverse()) if (f <= rest) { parts.push(f); rest -= f; }
    const g = greeting();
    g.append(el('sum', `${YEAR} = ${parts.join(' + ')}`, 'span'));
    lock.append(g);
  }
})();
