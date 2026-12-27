/* The composition and the message stay in the visitor's browser. Nothing from them is stored or sent. */
(function () {
  const MENSAJES = JSON.parse(document.getElementById('reveal-messages').textContent);
  /* Bold, flat, print-like palettes. fondo = background of the hero after the reveal. */
  const PALETAS = [
    { fondo: '#f1e6cf', mult: true, c: ['#ff4b2b', '#1f4fe0', '#ffc61a', '#0fa38a', '#ff8fb5', '#17151a'] },
    { fondo: '#ffd23f', mult: true, c: ['#2149e8', '#ff5a8a', '#ff4b2b', '#17151a', '#fff6e2', '#12a58c'] },
    { fondo: '#2b59ff', mult: false, c: ['#ffd23f', '#ff7ab0', '#fff4e0', '#ff5a36', '#16c79a', '#17151a'] },
    { fondo: '#ff6a48', mult: false, c: ['#fff1d6', '#17151a', '#2149e8', '#ffc61a', '#ff9ac1', '#0fa38a'] },
    { fondo: '#17314f', mult: false, c: ['#ffc61a', '#ff7aa8', '#e9efe6', '#ff6a48', '#27b59a', '#6f8cff'] },
    { fondo: '#f6c9d4', mult: true, c: ['#d6282d', '#1f4fe0', '#17151a', '#ffc61a', '#0f9d8a', '#fff8ea'] }
  ];
  const $ = id => document.getElementById(id);
  const portada = $('portada'), svg = $('composicion'), boton = $('boton'), otra = $('otra'), pasar = $('pasar'), msg = $('mensaje'), tarjeta = $('tarjeta'), paseEstado = $('pase-estado');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  const NS = 'http://www.w3.org/2000/svg';
  let bolsa = [], ultimo = -1, holdStart = 0, mensajeActual = '', paletaActual = null, estadoTimer = 0;

  function siguiente() {
    if (!bolsa.length) {
      bolsa = MENSAJES.map((_, i) => i).sort(() => Math.random() - .5);
      if (bolsa[bolsa.length - 1] === ultimo) bolsa.unshift(bolsa.pop());
    }
    ultimo = bolsa.pop();
    return MENSAJES[ultimo];
  }

  /* closed smooth blob (cut-paper feel) via Catmull-Rom -> cubic Bezier */
  function blob(cx, cy, r, irreg, n) {
    const pts = [];
    const off = rnd(0, 6.28);
    for (let i = 0; i < n; i++) {
      const a = off + i / n * 6.2832, k = r * (1 + rnd(-irreg, irreg));
      pts.push([cx + Math.cos(a) * k, cy + Math.sin(a) * k * rnd(.8, 1.2)]);
    }
    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return d + 'Z';
  }
  function el(tag, attrs) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  /* each maker returns an SVG element drawn around (x,y) with size s */
  const FORMAS = [
    (x, y, s, c) => el('circle', { cx: x, cy: y, r: s / 2, fill: c }),
    (x, y, s, c) => el('path', { d: `M${x - s / 2},${y}A${s / 2},${s / 2} 0 0 1 ${x + s / 2},${y}Z`, fill: c }),
    (x, y, s, c) => el('path', { d: `M${x - s / 2},${y + s / 2}V${y - s / 2}A${s} ${s} 0 0 1 ${x + s / 2},${y + s / 2}Z`, fill: c }),
    (x, y, s, c) => el('path', { d: `M${x - s / 2},${y + s / 2}V${y}A${s / 2},${s / 2} 0 0 1 ${x + s / 2},${y}V${y + s / 2}Z`, fill: c }),
    (x, y, s, c) => el('rect', { x: x - s / 2, y: y - s / 3, width: s, height: s * .66, rx: s * .08, fill: c }),
    (x, y, s, c) => el('path', { d: `M${x - s / 2},${y + s / 2}L${x},${y - s / 2}L${x + s / 2},${y + s / 2}Z`, fill: c }),
    (x, y, s, c) => el('path', { d: blob(x, y, s / 2, .28, 7), fill: c }),
    (x, y, s, c) => el('path', { d: blob(x, y, s / 2, .34, 8), fill: c }),
    (x, y, s, c) => el('circle', { cx: x, cy: y, r: s / 2 - s * .07, fill: 'none', stroke: c, 'stroke-width': s * .14 }),
    (x, y, s, c) => {
      let d = `M${x - s / 2},${y}`;
      const w = s / 4;
      for (let i = 0; i < 4; i++) {
        d += `q${w / 2},${-s * .22} ${w},0`;
        d += `q${w / 2},${s * .22} ${w},0`;
        i++;
      }
      return el('path', { d: d, fill: 'none', stroke: c, 'stroke-width': s * .11, 'stroke-linecap': 'round' });
    },
    (x, y, s, c) => {
      const g = el('g', {});
      for (let i = 0; i < 4; i++) g.appendChild(el('rect', { x: x - s / 2, y: y - s / 2 + i * s * .27, width: s, height: s * .14, rx: s * .07, fill: c }));
      return g;
    },
    (x, y, s, c) => {
      const g = el('g', {});
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) g.appendChild(el('circle', { cx: x - s / 3 + i * s / 3, cy: y - s / 3 + j * s / 3, r: s * .075, fill: c }));
      return g;
    }
  ];

  function componer(fuerza) {
    const r = portada.getBoundingClientRect(), W = r.width, H = r.height, m = Math.min(W, H);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.replaceChildren();
    const P = pick(PALETAS);
    const cols = P.c.slice().sort(() => Math.random() - .5);
    portada.style.backgroundColor = P.fondo;
    svg.classList.toggle('multiplica', P.mult);
    const strong = cols.find(c => c !== '#fff4e0' && c !== '#fff1d6' && c !== '#fff6e2' && c !== '#fff8ea' && c !== '#e9efe6' && c !== '#17151a') || cols[0];
    paletaActual = { fondo: P.fondo, acento: strong, colores: cols };
    document.documentElement.style.setProperty('--acento', strong);
    const n = Math.round((W < 700 ? 12 : 17) + fuerza * 7);
    const formasBase = FORMAS.slice().sort(() => Math.random() - .5);
    for (let i = 0; i < n; i++) {
      const grande = i < 4;
      const s = grande ? rnd(.5, .95) * m : rnd(.16, .46) * m;
      const x = rnd(-.02, 1.02) * W, y = rnd(-.02, 1.02) * H;
      const c = grande && cols[i % cols.length] === '#17151a' ? cols[(i + 1) % cols.length] : cols[i % cols.length];
      const shape = formasBase[i % FORMAS.length](x, y, s, c);
      const b = el('g', { class: 'b' });
      b.style.setProperty('--t', rnd(5, 9).toFixed(1) + 's');
      b.style.setProperty('--dx', rnd(-14, 14).toFixed(0) + 'px');
      b.style.setProperty('--dy', rnd(-14, 14).toFixed(0) + 'px');
      b.appendChild(shape);
      const f = el('g', { class: 'f' });
      f.style.setProperty('--d', (i * 55 + Math.random() * 60).toFixed(0) + 'ms');
      f.style.setProperty('--r0', rnd(-90, 90).toFixed(0) + 'deg');
      f.style.setProperty('--r1', rnd(-25, 25).toFixed(0) + 'deg');
      f.appendChild(b);
      svg.appendChild(f);
    }
  }

  function decir(texto, inmediato) {
    mensajeActual = texto;
    msg.classList.add('sale');
    setTimeout(() => { msg.textContent = texto; msg.classList.remove('sale'); }, inmediato || reduce.matches ? 0 : 300);
  }
  function revelar(fuerza, primera) {
    componer(fuerza);
    portada.classList.add('abierta');
    decir(siguiente(), primera);
    if (primera) {
      tarjeta.style.animation = 'none';
      void tarjeta.offsetWidth;
      tarjeta.style.animation = '';
      setTimeout(() => tarjeta.focus({ preventScroll: true }), 50);
    }
    if (navigator.vibrate) try { navigator.vibrate(15); } catch (e) {}
  }

  const cargar = () => { holdStart = performance.now(); if (!reduce.matches) boton.classList.add('cargando'); };
  const soltar = () => boton.classList.remove('cargando');
  boton.addEventListener('pointerdown', cargar);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(e => boton.addEventListener(e, soltar));
  boton.addEventListener('click', () => { const d = holdStart ? performance.now() - holdStart : 500; holdStart = 0; revelar(Math.min(d / 1500, 1), true); });
  otra.addEventListener('click', () => revelar(.5, false));
  if (pasar) pasar.addEventListener('click', () => pasarPostal());
  boton.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') holdStart = 0; });
  window.addEventListener('resize', () => {
    if (portada.classList.contains('abierta')) {
      const r = portada.getBoundingClientRect();
      svg.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
    }
  });

  function confirmar(texto) {
    if (!paseEstado) return;
    paseEstado.textContent = texto;
    clearTimeout(estadoTimer);
    estadoTimer = setTimeout(() => { paseEstado.textContent = ''; }, 2400);
  }

  function envolver(ctx, texto, max) {
    const palabras = texto.split(/\s+/);
    const lineas = [];
    let linea = '';
    for (const palabra of palabras) {
      const prueba = linea ? linea + ' ' + palabra : palabra;
      if (ctx.measureText(prueba).width <= max) linea = prueba;
      else {
        if (linea) lineas.push(linea);
        linea = palabra;
      }
    }
    if (linea) lineas.push(linea);
    return lineas;
  }

  function grano(ctx, w, h) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - .5) * 18;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
  }

  function hexAlpha(hex, a) {
    const n = hex.replace('#', '');
    const r = parseInt(n.slice(0, 2), 16), g = parseInt(n.slice(2, 4), 16), b = parseInt(n.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${a})`;
  }

  async function dibujarPostal() {
    const texto = mensajeActual || msg.textContent || '';
    const W = 1800, H = 1200;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#F5F2EB';
    ctx.fillRect(0, 0, W, H);
    grano(ctx, W, H);

    const acento = (paletaActual && paletaActual.acento) || '#C82323';
    ctx.fillStyle = hexAlpha(acento, .16);
    ctx.beginPath();
    ctx.arc(W * .86, H * .18, 210, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hexAlpha(acento, .1);
    ctx.beginPath();
    ctx.ellipse(W * .14, H * .82, 180, 120, -.4, 0, Math.PI * 2);
    ctx.fill();

    try {
      await document.fonts.load('400 78px "Instrument Serif"');
      await document.fonts.load('400 46px "Libre Bodoni"');
    } catch (e) {}

    ctx.fillStyle = '#141414';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let size = 78;
    let lineas = [];
    do {
      ctx.font = `400 ${size}px "Instrument Serif", Georgia, serif`;
      lineas = envolver(ctx, texto, W * .72);
      if (lineas.length <= 6 && lineas.every(l => ctx.measureText(l).width <= W * .72)) break;
      size -= 2;
    } while (size > 40);
    const lineH = Math.round(size * 1.18);
    const blockH = lineas.length * lineH;
    let y = (H - blockH) / 2 - 18;
    for (const linea of lineas) {
      ctx.fillText(linea, W / 2, y);
      y += lineH;
    }

    const marca = 46;
    ctx.font = `400 ${marca}px "Libre Bodoni", Georgia, serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const left = 'lovelove', right = 'ink';
    const lw = ctx.measureText(left).width;
    const rw = ctx.measureText(right).width;
    const dot = marca * .18;
    const gap = marca * .12;
    const total = lw + gap + dot + gap + rw;
    const x0 = (W - total) / 2;
    const base = H - 92;
    ctx.fillStyle = '#141414';
    ctx.fillText(left, x0, base);
    ctx.fillStyle = '#C82323';
    ctx.beginPath();
    ctx.arc(x0 + lw + gap + dot / 2, base - marca * .12, dot / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#141414';
    ctx.fillText(right, x0 + lw + gap + dot + gap, base);

    return await new Promise((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('postcard')), 'image/png');
    });
  }

  async function pasarPostal() {
    if (!pasar) return;
    pasar.disabled = true;
    try {
      const blob = await dibujarPostal();
      const file = new File([blob], 'lovelove.ink.png', { type: 'image/png' });
      const payload = { files: [file], title: 'lovelove.ink', text: mensajeActual };
      if (navigator.canShare && navigator.canShare(payload) && navigator.share) {
        try {
          await navigator.share(payload);
          confirmar('Shared');
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'lovelove.ink.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      confirmar('Saved');
    } catch (err) {
      confirmar('Try again');
    } finally {
      pasar.disabled = false;
    }
  }

  const s = new IntersectionObserver(e => {
    e.forEach(r => {
      if (r.isIntersecting) {
        r.target.classList.add('visible');
        s.unobserve(r.target);
      }
    });
  }, { threshold: .12 });
  document.querySelectorAll('p.cuerpo, .cita, .pregunta, .transicion, .resonar').forEach(e => s.observe(e));

  const form = document.getElementById('carta');
  const gracias = $('gracias');
  const formError = $('form-error');
  if (form && gracias) {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = form.querySelector('button[type="submit"]');
      if (button) button.disabled = true;
      formError?.classList.remove('on');
      try {
        const response = await fetch(form.action, {
          method: 'POST',
          body: new FormData(form),
          headers: { Accept: 'application/json' }
        });
        if (!response.ok) throw new Error('form');
        form.reset();
        gracias.classList.add('on');
      } catch (err) {
        gracias.classList.remove('on');
        formError?.classList.add('on');
      } finally {
        if (button) button.disabled = false;
      }
    });
  }
})();
