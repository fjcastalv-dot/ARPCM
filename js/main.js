const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* ---------- Menú móvil ---------- */
const burger = $('.burger'), menu = $('#menu');
const abrir = v => { burger.setAttribute('aria-expanded', v); menu.classList.toggle('open', v); };
burger.onclick = () => abrir(!menu.classList.contains('open'));
menu.addEventListener('click', e => { if (e.target.closest('a')) abrir(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) { abrir(false); burger.focus(); } });

/* La cápsula se oculta al bajar y reaparece al subir, al acercar el mouse a la orilla de arriba o al usar el teclado */
const capsula = $('.top');
let previo = scrollY;
const ocultar = v => capsula.classList.toggle('oculta', v && !menu.classList.contains('open') && !capsula.matches(':hover') && !$(':focus-visible', capsula));
const alDesplazar = () => {
  const y = Math.max(0, Math.min(scrollY, document.documentElement.scrollHeight - innerHeight));   // ignora el rebote de iOS
  capsula.classList.toggle('baja', y > 80);
  if (y < 120) ocultar(false);
  else if (Math.abs(y - previo) < 6) return;      // movimientos mínimos no la hacen parpadear
  else ocultar(y > previo);
  previo = y;
};
addEventListener('scroll', alDesplazar, { passive: true }); alDesplazar();
addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && e.clientY < 70) ocultar(false); }, { passive: true });
capsula.addEventListener('focusin', () => ocultar(false));

/* ---------- El trazo ----------
   Se calcula a partir de la posición real de las secciones, así que se adapta a cualquier pantalla. */
const main = $('#main'), svg = $('#trazo'), path = svg && $('path', svg);
const NS = 'http://www.w3.org/2000/svg';
let largo = 0, mapa = [], nodos = [], actual = 0;

function trazar() {
  const M = main.getBoundingClientRect(), W = M.width;
  const caja = el => { const b = el.getBoundingClientRect(); return { x: b.left - M.left, y: b.top - M.top, w: b.width, h: b.height, r: b.right - M.left, b: b.bottom - M.top }; };
  const movil = W <= 900;
  const ancho = Math.min(40, Math.max(14, W * .028));
  const cx = Math.max(0, (W - 1440) / 2), m = movil ? 20 : Math.min(84, W * .059);
  const L = cx + m, R = W - cx - m, r = movil ? 28 : Math.min(100, W * .07);
  const puntos = [];                       // [x, y] de cada nodo
  const portada = $('.hero.foto'), foto = caja($('.hero-img') || portada), b = caja($('[data-fin]'));  // el trazo termina en [data-fin]
  const P = movil ? R : W - m;             // en la portada va pegado a la orilla de la foto, no al centro
  let d, x = portada ? P : R, tope = -1e9;               // tope: altura desde la que ya puede empezar la siguiente curva

  if (portada) {                           // baja por la orilla derecha de la foto
    const y0 = foto.y + foto.h * (portada.matches('.interna') ? .48 : .6);
    puntos.push([P, y0]);
    d = `M ${P} ${portada.matches('.interna') ? foto.y - 60 : y0}`;
  } else if (movil) {
    puntos.push([R, foto.y - 40]);
    d = `M ${R} ${foto.y - 40}`;
  } else {
    const x0 = foto.x - Math.min(74, W * .051), y1 = foto.b + Math.min(90, W * .0625);
    puntos.push([x0, foto.y + 50]);
    d = `M ${x0} ${foto.y + 50} V ${y1 - r} Q ${x0} ${y1} ${x0 + r} ${y1} H ${R - r} Q ${R} ${y1} ${R} ${y1 + r}`;
  }
  const secs = $$('.s');
  secs.forEach((s, i) => {
    const c = caja(s), toma = $('.toma', s), fin = i === secs.length - 1;
    const ruta = $$('.ruta .cara', s);     // sección cuyas fotos van sobre el propio trazo, fila por fila
    if (ruta.length) {
      const filas = [], z = caja($('.ruta', s));
      ruta.forEach(f => { const q = caja(f), yc = q.y + q.h / 2, u = filas.at(-1); if (!u || Math.abs(u - yc) > 40) filas.push(yc); if (s.dataset.ruta) puntos.push([q.x + q.w / 2, yc, f.closest('li')]); });
      filas.forEach((yc, j) => {
        const k = j % 2 ? -1 : 1, X = movil ? (k > 0 ? R : L) : k > 0 ? z.r - z.w * .03 : z.x + z.w * .03, q = Math.min(r, j ? (yc - filas[j - 1]) / 2 : r, ((filas[j + 1] ?? c.b) - yc) / 2);
        d += ` V ${yc - q} Q ${x} ${yc} ${x + k * q} ${yc} H ${X - k * q} Q ${X} ${yc} ${X} ${yc + q}`; x = X; tope = yc + q;
      });
      return;
    }
    let y = i || toma ? c.y : c.y + (movil ? 60 : 90), nx = s.matches('.left') ? L : R;
    if (fin) nx = movil ? L : b.x - 100 * Math.min(1, W / 1440);
    if (toma) {                            // Mitades: el trazo es la costura entre la foto y el texto
      const f = caja(toma);
      if (movil) { y = f.b; nx = x === R ? L : R; s.dataset.lado = nx === L ? 'i' : 'd'; }
      else nx = f.x < 1 ? f.r : f.x;
    }
    const k = nx > x ? 1 : -1, r2 = Math.min(r, Math.abs(nx - x) / 2);
    const g = Math.min(r2, y - tope);
    if (r2 > 1) d += ` V ${y - g} Q ${x} ${y} ${x + k * g} ${y} H ${nx - k * r2} Q ${nx} ${y} ${nx} ${y + r2}`;
    if (fin) {
      const yb = b.y + b.h / 2, q = Math.min(r, 70, Math.abs(b.x + 20 - nx));
      d += ` V ${yb - q} Q ${nx} ${yb} ${nx + q} ${yb} H ${b.x + 30}`;
    } else {
      const a = $('[data-nodo]', s), q = a && caja(a);   // un solo nodo por sección
      puntos.push([nx, q ? q.y + q.h / 2 : toma ? (y + c.b) / 2 : y + c.h * (movil ? .5 : .47)]);
    }
    x = nx;
  });

  svg.setAttribute('viewBox', `0 0 ${W} ${M.height}`);
  path.setAttribute('d', d);
  largo = path.getTotalLength();
  path.style.strokeDasharray = largo + 1;

  // Relación avance ↔ altura, suavizada para que los tramos horizontales también avancen con el scroll
  const paso = 30, n = Math.ceil(largo / paso), pts = [];
  for (let i = 0; i <= n; i++) pts.push(path.getPointAtLength(Math.min(largo, i * paso)));
  const ys = pts.map(p => p.y);
  const v = Math.round(W / paso / 2);
  mapa = ys.map((_, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - v); j <= Math.min(n, i + v); j++) { s += ys[j]; c++; } return [i * paso, s / c]; });

  $$('g', svg).forEach(g => g.remove());
  nodos = puntos.map(([px, py, el]) => {
    const g = el || document.createElementNS(NS, 'g');
    if (!el) {
      [['n1', ancho * .9], ['n2', ancho * .47]].forEach(([c, rad]) => { const o = document.createElementNS(NS, 'circle'); o.setAttribute('class', c); o.setAttribute('cx', px); o.setAttribute('cy', py); o.setAttribute('r', rad); g.append(o); });
      svg.append(g);
    }
    let mejor = 0, dist = 1e9;
    pts.forEach((p, i) => { const e = Math.hypot(p.x - px, p.y - py); if (e < dist) { dist = e; mejor = i * paso; } });
    return { g, l: mejor };
  });
  pintar();
}
function meta() {
  if (quieto) return largo;
  const top = -main.getBoundingClientRect().top;
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) return largo;
  const y = top + innerHeight * .72;
  let a = 0, b = mapa.length - 1;
  while (a < b) { const c = (a + b) >> 1; mapa[c][1] < y ? a = c + 1 : b = c; }
  return Math.min(largo, mapa[a]?.[0] ?? 0);
}
function pintar() {
  path.style.strokeDashoffset = Math.max(0, largo - actual);
  nodos.forEach(n => { const on = actual >= n.l - 10; n.g.classList.toggle('on', on); });
}

function avanzar(real) {
  const falta = meta() - actual;
  if (Math.abs(falta) > .5) { actual = quieto ? largo : actual + falta * (1 - Math.exp(-real * 5)); pintar(); }
}

/* ---------- Abanico de ponentes ---------- */
const fan = $('.fan'), cartas = $$('.fan li'), pausa = $('.fan .pause');
const SEP = 12.5, TOTAL = SEP * cartas.length;
let giro = 0, vel = 0, detenido = quieto, arriba = null, arrastre = null, visible = false, destino = null, arrastrado = false;
const medirFan = () => {
  const w = cartas[0].offsetWidth;
  fan.style.setProperty('--r', Math.max(w * 3.6, innerWidth * .74) + 'px');
};
const angulo = i => ((i * SEP + giro + TOTAL / 2) % TOTAL + TOTAL) % TOTAL - TOTAL / 2;
function colocar() {
  cartas.forEach((c, i) => { const a = angulo(i); c.style.transform = `rotate(${a}deg)`; c.style.zIndex = Math.round(a + TOTAL); });
}
function levantar(c) { if (c === arriba) return; arriba?.classList.remove('up'); arriba = c; c?.classList.add('up'); }
function girar(dt) {
  if (!visible) return;
  if (destino !== null) giro += (destino - giro) * (quieto ? 1 : 1 - Math.exp(-dt * 6));
  else if (!arrastre) { const obj = detenido || arriba ? 0 : -3.2; vel += (obj - vel) * (1 - Math.exp(-dt * 4)); giro += vel * dt; }
  colocar();
}
if (fan) {
  pausa.classList.toggle('off', detenido);
  pausa.onclick = () => { detenido = !detenido; pausa.classList.toggle('off', detenido); pausa.setAttribute('aria-label', detenido ? 'Reanudar el abanico' : 'Pausar el abanico'); };
  cartas.forEach((c, i) => {
    c.addEventListener('pointerenter', e => e.pointerType === 'mouse' && !arrastre && levantar(c));
    c.addEventListener('focusin', () => { if ($('button', c).matches(':focus-visible')) { levantar(c); destino = giro - angulo(i); } });
    // En la página del Encuentro, cada carta lleva a la semblanza del ponente
    c.addEventListener('click', e => { const id = $('button', c).dataset.ir, d = id && document.getElementById(id); if (d && !arrastrado) { d.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'center' }); d.classList.add('vista'); setTimeout(() => d.classList.remove('vista'), 2600); } });
    c.addEventListener('focusout', () => { levantar(null); destino = null; });
  });
  fan.addEventListener('pointerleave', () => { if (!arrastre) levantar(null); });
  fan.addEventListener('pointerdown', e => { if (!e.target.closest('.pause')) arrastre = { x: e.clientX, g: giro, mov: 0, c: e.target.closest('li') }; });
  addEventListener('pointermove', e => {
    if (!arrastre) return;
    const dx = e.clientX - arrastre.x; arrastre.mov = Math.max(arrastre.mov, Math.abs(dx));
    if (arrastre.mov > 6) { fan.classList.add('drag'); levantar(null); const antes = giro; giro = arrastre.g + dx * .06; vel = (giro - antes) * 60; }
  });
  const soltar = e => {
    if (!arrastre) return;
    if (e.type === 'pointerup' && arrastre.mov <= 6 && e.pointerType !== 'mouse') levantar(arriba === arrastre.c ? null : arrastre.c);
    arrastrado = arrastre.mov > 6; arrastre = null; fan.classList.remove('drag');
  };
  addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(fan);
}

/* ---------- Cintas de logos: se duplica la lista para que el giro no tenga corte ---------- */
$$('.cinta ul').forEach(ul => {
  if (quieto) return;
  [...ul.children].forEach(li => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); $('img', c).alt = ''; ul.append(c); });
  const ritmo = () => ul.style.setProperty('--t', ul.scrollWidth / 2 / 55 + 's');   // 55 px por segundo
  ritmo(); addEventListener('resize', ritmo);
});
$$('[data-cintas]').forEach(b => {
  if (quieto) return b.remove();
  b.onclick = () => { const q = b.closest('section').classList.toggle('quieta'); b.classList.toggle('off', q); b.setAttribute('aria-label', q ? 'Reanudar los logos' : 'Pausar los logos'); };
});

/* ---------- Expresidentes: una persona a la vez, avanza solo ---------- */
const ventana = $('.ventana');
if (ventana) {
  const btns = $$('.tira button'), tira = $('.tira'), nombre = $('.nombre'), cols = $$('.anios i span'), pau = $('.flechas .pause');
  const sec = $('.prota'), MS = 2000;   // tiempo de cada persona, en milisegundos
  let n = -1, auto = !quieto, aVista = false, sobre = false, reloj = 0, ini = null;
  const ver = (i, dir = 1) => {
    i = (i + btns.length) % btns.length; if (i === n) return;
    const b = btns[i], primero = n < 0; n = i; reloj = 0;
    btns.forEach((x, k) => x.setAttribute('aria-pressed', k === i));
    const [per, ...otros] = b.dataset.p.split('/').map(s => s.trim());
    [...per.replace('-', '')].forEach((d, k) => { cols[k].style.transform = `translateY(${-d * 10}%)`; });
    // foto: la nueva se descubre encima de la anterior
    const f = $('.cara', b).cloneNode(true); if (f.dataset.grande) f.src = f.dataset.grande; ventana.classList.toggle('atras', dir < 0);
    const viejas = [...ventana.children];
    if (!primero && !quieto) f.classList.add('entra');
    ventana.append(f);
    const t = document.createElement('div');
    t.append(Object.assign(document.createElement('h3'), { className: 'may', textContent: b.dataset.n }));
    if (otros.length) t.append(Object.assign(document.createElement('b'), { textContent: '/ ' + otros.join(' / ') }));
    const antes = [...nombre.children]; if (!primero && !quieto) t.classList.add('entra');
    nombre.append(t); antes.forEach(e => { e.classList.add('sale'); setTimeout(() => e.remove(), quieto ? 0 : 240); });
    f.offsetWidth; f.classList.remove('entra'); t.classList.remove('entra');
    setTimeout(() => viejas.forEach(e => e.remove()), quieto ? 0 : 560);
    tira.scrollTo({ left: b.offsetLeft - tira.clientWidth / 2 + b.offsetWidth / 2, behavior: quieto || primero ? 'auto' : 'smooth' });
  };
  const poner = v => { auto = v; reloj = 0; pau.classList.toggle('off', !v); pau.setAttribute('aria-label', v ? 'Pausar' : 'Reanudar'); nombre.setAttribute('aria-live', v ? 'off' : 'polite'); };
  const ir = d => { poner(false); ver(n + d, d); };
  const [ant, sig] = $$('.flechas button');
  ant.onclick = () => ir(-1); sig.onclick = () => ir(1); pau.onclick = () => poner(!auto);
  btns.forEach((b, i) => b.onclick = () => { poner(false); ver(i, i < n ? -1 : 1); });
  sec.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); ir(d); } });
  const marco = $('.marco');
  marco.addEventListener('pointerenter', e => { sobre = e.pointerType === 'mouse'; }); marco.addEventListener('pointerleave', () => { sobre = false; });
  marco.addEventListener('pointerdown', e => { ini = e.clientX; });
  addEventListener('pointerup', e => { if (ini !== null && Math.abs(e.clientX - ini) > 40) ir(e.clientX < ini ? 1 : -1); ini = null; });
  new IntersectionObserver(([e]) => { aVista = e.isIntersecting; }, { threshold: .4 }).observe(sec);
  setInterval(() => { if (auto && aVista && !sobre && (reloj += 100) >= MS) ver(n + 1); }, 100);
  poner(auto); ver(0);
}

/* ---------- Bucle de animación ---------- */
let antes = performance.now();
/* ---------- Portada de Eventos ----------
   Una copia nítida del muro se ve solo dentro de la luz, que sigue al cursor; sin cursor, recorre sola las fotos. */
const muro = $('.muro'), sala = muro?.closest('.hero');
let luz = null, rumbo = null, ultimoMov = -1e9;
if (muro) {
  const c = muro.cloneNode(true); c.classList.add('luz'); muro.after(c);
  sala.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = sala.getBoundingClientRect(); rumbo = [e.clientX - r.left, e.clientY - r.top]; ultimoMov = performance.now(); }, { passive: true });
}
function iluminar(t, real) {
  const w = sala.clientWidth, h = sala.clientHeight; if (scrollY > h) return;
  if (t - ultimoMov > 3500) { if (quieto) return; rumbo = [w * (.5 + .4 * Math.cos(t * .00032)), h * (.5 + .36 * Math.sin(t * .00051))]; }
  const k = 1 - Math.exp(-real * 6);
  luz ??= [...rumbo]; luz[0] += (rumbo[0] - luz[0]) * k; luz[1] += (rumbo[1] - luz[1]) * k;
  sala.style.setProperty('--mx', luz[0] + 'px'); sala.style.setProperty('--my', luz[1] + 'px');
}

function cuadro(t) {
  const real = Math.max(0, (t - antes) / 1000), dt = Math.min(.05, real); antes = t;
  if (svg) avanzar(real);
  if (fan) girar(dt);
  if (muro) iluminar(t, real);
  requestAnimationFrame(cuadro);
}
let espera;
const medir = () => { if (fan) medirFan(); if (svg) trazar(); };
new ResizeObserver(() => { clearTimeout(espera); espera = setTimeout(medir, 80); }).observe(main);
medir(); if (fan) colocar();
document.fonts?.ready.then(medir);
requestAnimationFrame(cuadro);

/* ---------- Formulario ----------
   Abre WhatsApp con el mensaje y los datos ya escritos; la persona solo pulsa enviar. */
const WHATSAPP = 'https://wa.me/5219987586060';
$('#form')?.addEventListener('submit', e => {
  e.preventDefault();
  const d = new FormData(e.target), v = k => d.get(k).trim();
  const texto = [
    '¡Hola! Me interesa afiliarme a la ARPCM. 😊',
    'Les comparto mis datos:',
    '',
    `Nombre completo: ${v('nombre')}`,
    `Celular: ${v('celular')}`,
    `Correo electrónico: ${v('correo')}`,
    `Empresa a la que representa: ${v('empresa')}`,
    '',
    '¡Quedo al pendiente, gracias!'
  ].join('\n');
  const url = `${WHATSAPP}?text=${encodeURIComponent(texto)}`;
  window.open(url, '_blank', 'noopener');
  const a = Object.assign(document.createElement('a'), { href: url, target: '_blank', rel: 'noopener', textContent: 'Abrir WhatsApp' });
  a.style.textDecoration = 'underline';
  $('[role=status]').replaceChildren('Tu mensaje está listo en WhatsApp, solo falta enviarlo. ¿No se abrió? ', a);
});

/* ---------- Mesa de recuerdos: las fotos caen sobre la mesa al llegar a ellas ---------- */
if (!quieto) {
  const cae = new IntersectionObserver(es => es.filter(e => e.isIntersecting).forEach((e, i) => { cae.unobserve(e.target); setTimeout(() => e.target.classList.remove('cae'), i * 110); }), { threshold: .15 });
  $$('.recuerdos a').forEach(a => { a.classList.add('cae'); cae.observe(a); });
}

/* ---------- Visor de fotos ----------
   Amplía las fotos de la galería dentro de la página. Se cierra con la X, con Esc o tocando fuera. */
const fotos = $$('.recuerdos a');
if (fotos.length) {
  const visor = document.createElement('dialog'), ico = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  visor.className = 'visor'; visor.setAttribute('aria-label', 'Foto ampliada');
  visor.innerHTML = `<img alt=""><button type="button" class="ant" aria-label="Foto anterior">${ico('M15 4 7 12l8 8')}</button><button type="button" class="sig" aria-label="Foto siguiente">${ico('m9 4 8 8-8 8')}</button><button type="button" class="cerrar" aria-label="Cerrar">${ico('M5 5l14 14M19 5 5 19')}</button><p aria-live="polite"></p>`;
  document.body.append(visor);
  let n = 0, x0 = null;
  const ver = i => {
    n = (i + fotos.length) % fotos.length;
    const im = $('img', visor), nueva = im.cloneNode();
    nueva.src = fotos[n].href; nueva.alt = $('img', fotos[n]).alt; im.replaceWith(nueva);
    $('p', visor).textContent = `${n + 1} de ${fotos.length}`;
  };
  fotos.forEach((a, i) => a.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); ver(i); visor.showModal(); $('.cerrar', visor).focus(); document.documentElement.style.overflow = 'hidden';
  }));
  visor.addEventListener('close', () => { document.documentElement.style.overflow = ''; fotos[n].focus({ preventScroll: true }); });
  visor.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b?.matches('.ant')) ver(n - 1); else if (b?.matches('.sig')) ver(n + 1); else if (b || e.target === visor) visor.close();
  });
  visor.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') ver(n - 1); if (e.key === 'ArrowRight') ver(n + 1); });
  visor.addEventListener('pointerdown', e => { x0 = e.pointerType === 'touch' ? e.clientX : null; });
  visor.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - x0; if (x0 !== null && Math.abs(dx) > 50) ver(n + (dx < 0 ? 1 : -1)); x0 = null; });
}
