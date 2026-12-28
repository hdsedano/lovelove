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
  let fraseNumero = 0, semillaComposicion = 0;

  function siguiente() {
    if (!bolsa.length) {
      bolsa = MENSAJES.map((_, i) => i).sort(() => Math.random() - .5);
      if (bolsa[bolsa.length - 1] === ultimo) bolsa.unshift(bolsa.pop());
    }
    ultimo = bolsa.pop();
    fraseNumero = ultimo + 1;
    return MENSAJES[ultimo];
  }

  function nuevaSemilla() {
    if (window.crypto && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0] >>> 0;
    }
    return (Math.random() * 0x100000000) >>> 0;
  }

  /* FNV-1a over phrase number + composition seed → 4 lowercase hex chars */
  function huellaSerial(numero, semilla) {
    let h = 2166136261;
    const s = numero + ':' + (semilla >>> 0).toString(16);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).padStart(8, '0').slice(-4);
  }

  function selloEditorial() {
    const n = fraseNumero || (ultimo + 1);
    if (n < 1) return '';
    return 'no. ' + String(n).padStart(2, '0') + ' · ' + huellaSerial(n, semillaComposicion);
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
    semillaComposicion = nuevaSemilla();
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
    estadoTimer = setTimeout(() => { paseEstado.textContent = ''; }, 2800);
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

  function granoEn(ctx, x, y, w, h) {
    const img = ctx.getImageData(x, y, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - .5) * 14;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, x, y);
  }

  function cargarImagen(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('svg'));
      img.src = url;
    });
  }

  function hornearGrupo(live, dest) {
    const cs = getComputedStyle(live);
    if (cs.transform && cs.transform !== 'none') {
      const bb = live.getBBox();
      const origin = cs.transformOrigin.split(' ');
      const ox = bb.x + parseFloat(origin[0]);
      const oy = bb.y + parseFloat(origin[1] || origin[0]);
      dest.setAttribute('transform', `translate(${ox} ${oy}) ${cs.transform} translate(${-ox} ${-oy})`);
    }
    if (cs.opacity && cs.opacity !== '1') dest.setAttribute('opacity', cs.opacity);
    dest.removeAttribute('class');
    dest.style.cssText = cs.mixBlendMode && cs.mixBlendMode !== 'normal' ? `mix-blend-mode:${cs.mixBlendMode}` : '';
  }

  function svgHorneado() {
    const clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', NS);
    const liveGroups = svg.querySelectorAll('.f, .b');
    const cloneGroups = clone.querySelectorAll('.f, .b');
    liveGroups.forEach((node, i) => hornearGrupo(node, cloneGroups[i]));
    clone.querySelectorAll('[class]').forEach(node => node.removeAttribute('class'));
    return clone;
  }

  async function rasterizarComposicion(W, H) {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const fondo = (paletaActual && paletaActual.fondo) || getComputedStyle(portada).backgroundColor || '#F5F2EB';
    ctx.fillStyle = fondo;
    ctx.fillRect(0, 0, W, H);

    const vb = (svg.getAttribute('viewBox') || '').split(/\s+/).map(Number);
    const srcW = vb[2] || portada.getBoundingClientRect().width;
    const srcH = vb[3] || portada.getBoundingClientRect().height;
    if (!srcW || !srcH || !svg.childNodes.length) return canvas;

    const clone = svgHorneado();
    const escala = Math.max(W / srcW, H / srcH);
    const outW = Math.ceil(srcW * escala);
    const outH = Math.ceil(srcH * escala);
    clone.setAttribute('viewBox', `0 0 ${srcW} ${srcH}`);
    clone.setAttribute('width', String(outW));
    clone.setAttribute('height', String(outH));
    const xml = new XMLSerializer().serializeToString(clone);
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
    try {
      const img = await cargarImagen(url);
      ctx.drawImage(img, (W - outW) / 2, (H - outH) / 2, outW, outH);
    } finally {
      URL.revokeObjectURL(url);
    }
    return canvas;
  }

  function rectRedondeado(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function dibujarMarca(ctx, cx, base, marca) {
    ctx.font = `400 ${marca}px "Libre Bodoni", Georgia, serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const left = 'lovelove', right = 'ink';
    const lw = ctx.measureText(left).width;
    const rw = ctx.measureText(right).width;
    const dot = marca * .2;
    const gap = marca * .12;
    const total = lw + gap + dot + gap + rw;
    const x0 = cx - total / 2;
    ctx.fillStyle = '#141414';
    ctx.fillText(left, x0, base);
    ctx.fillStyle = '#C82323';
    ctx.beginPath();
    ctx.arc(x0 + lw + gap + dot / 2, base - marca * .12, dot / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#141414';
    ctx.fillText(right, x0 + lw + gap + dot + gap, base);
  }

  function dibujarSello(ctx, x, y0, cardW, cardH, texto) {
    if (!texto) return;
    ctx.save();
    ctx.font = '400 15px "Libre Bodoni", Georgia, serif';
    ctx.fillStyle = 'rgba(20, 20, 20, 0.34)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(texto, x + cardW - 34, y0 + cardH - 26);
    ctx.restore();
  }

  async function dibujarPostal() {
    const texto = mensajeActual || msg.textContent || '';
    const W = 1080, H = 1350;
    const fondo = await rasterizarComposicion(W, H);
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(fondo, 0, 0);

    try {
      await document.fonts.load('400 92px "Instrument Serif"');
      await document.fonts.load('400 40px "Libre Bodoni"');
      await document.fonts.load('400 15px "Libre Bodoni"');
    } catch (e) {}

    const cardW = 860;
    const padX = 72;
    const padTop = 78;
    const padBottom = 118;
    const maxW = cardW - padX * 2;
    const maxBlockH = 980 - padTop - padBottom - 28;
    const largo = texto.trim().length;
    let size = largo <= 28 ? 90 : largo <= 52 ? 86 : 84;
    let lineas = [];
    let lineH = Math.round(size * 1.12);
    do {
      ctx.font = `400 ${size}px "Instrument Serif", Georgia, serif`;
      lineas = envolver(ctx, texto, maxW);
      lineH = Math.round(size * 1.12);
      const cabe = lineas.length <= 8 && lineas.every(l => ctx.measureText(l).width <= maxW) && lineas.length * lineH <= maxBlockH;
      if (cabe) break;
      size -= 2;
    } while (size > 48);
    const cardH = Math.min(980, Math.max(620, padTop + lineas.length * lineH + padBottom + 36));
    const sombra = 16;
    const marco = 28;
    const hoja = document.createElement('canvas');
    hoja.width = cardW + marco * 2;
    hoja.height = cardH + marco * 2;
    const c2 = hoja.getContext('2d');
    const x = marco, y0 = marco;

    c2.fillStyle = '#141414';
    rectRedondeado(c2, x + sombra, y0 + sombra, cardW, cardH, 10);
    c2.fill();
    c2.fillStyle = '#F5F2EB';
    rectRedondeado(c2, x, y0, cardW, cardH, 10);
    c2.fill();
    c2.save();
    rectRedondeado(c2, x + 3, y0 + 3, cardW - 6, cardH - 6, 8);
    c2.clip();
    granoEn(c2, x, y0, cardW, cardH);
    c2.restore();
    c2.lineWidth = 5;
    c2.strokeStyle = '#141414';
    rectRedondeado(c2, x, y0, cardW, cardH, 10);
    c2.stroke();

    c2.fillStyle = '#141414';
    c2.textAlign = 'center';
    c2.textBaseline = 'middle';
    c2.font = `400 ${size}px "Instrument Serif", Georgia, serif`;
    const blockH = lineas.length * lineH;
    let y = y0 + padTop + (cardH - padTop - padBottom - blockH) / 2 + lineH / 2;
    for (const linea of lineas) {
      c2.fillText(linea, hoja.width / 2, y);
      y += lineH;
    }
    dibujarMarca(c2, hoja.width / 2, y0 + cardH - 52, 38);
    dibujarSello(c2, x, y0, cardW, cardH, selloEditorial());

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-1.1 * Math.PI / 180);
    ctx.drawImage(hoja, -hoja.width / 2, -hoja.height / 2);
    ctx.restore();

    return await new Promise((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('postcard')), 'image/png');
    });
  }

  function descargar(blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lovelove.ink.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function copiarImagen(blob) {
    if (!navigator.clipboard || !window.ClipboardItem || !navigator.clipboard.write) return false;
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': Promise.resolve(blob) })]);
    return true;
  }

  async function pasarPostal() {
    if (!pasar) return;
    pasar.disabled = true;
    try {
      const blob = await dibujarPostal();
      const file = new File([blob], 'lovelove.ink.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] }) && navigator.share) {
        try {
          await navigator.share({ files: [file] });
          confirmar('Shared');
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      try {
        if (await copiarImagen(blob)) {
          confirmar('Copied — paste anywhere');
          return;
        }
      } catch (err) {}
      descargar(blob);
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
