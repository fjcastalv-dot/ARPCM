const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* ---------- Menú móvil ---------- */
const burger = $('.burger'), menu = $('#menu');
const abrir = v => { burger.setAttribute('aria-expanded', v); menu.classList.toggle('open', v); };
burger.onclick = () => abrir(!menu.classList.contains('open'));
menu.addEventListener('click', e => e.target.closest('a') && abrir(false));
addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) { abrir(false); burger.focus(); } });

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
  const foto = caja($('.hero-img')), b = caja($('[data-fin]'));  // el trazo termina en [data-fin]
  let d, x = R;

  if (movil) {
    puntos.push([R, foto.y - 40]);
    d = `M ${R} ${foto.y - 40}`;
  } else {
    const x0 = foto.x - Math.min(74, W * .051), y1 = foto.b + Math.min(90, W * .0625);
    puntos.push([x0, foto.y + 50]);
    d = `M ${x0} ${foto.y + 50} V ${y1 - r} Q ${x0} ${y1} ${x0 + r} ${y1} H ${R - r} Q ${R} ${y1} ${R} ${y1 + r}`;
  }
  const secs = $$('.s');
  secs.forEach((s, i) => {
    const c = caja(s), y = i ? c.y : c.y + (movil ? 60 : 90), fin = i === secs.length - 1;
    const nx = fin ? (movil ? L : b.x - 100 * Math.min(1, W / 1440)) : (x === R ? L : R);
    const k = nx > x ? 1 : -1;
    d += ` V ${y - r} Q ${x} ${y} ${x + k * r} ${y} H ${nx - k * r} Q ${nx} ${y} ${nx} ${y + r}`;
    if (fin) {
      const yb = b.y + b.h / 2, q = Math.min(r, 70, Math.abs(b.x + 20 - nx));
      d += ` V ${yb - q} Q ${nx} ${yb} ${nx + q} ${yb} H ${b.x + 30}`;
    } else {
      const a = $('[data-nodo]', s), q = a && caja(a);   // un solo nodo por sección
      puntos.push([nx, q ? q.y + q.h / 2 : y + c.h * (movil ? .5 : .47)]);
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
  nodos = puntos.map(([px, py]) => {
    const g = document.createElementNS(NS, 'g');
    [['n1', ancho * .9], ['n2', ancho * .47]].forEach(([c, rad]) => { const o = document.createElementNS(NS, 'circle'); o.setAttribute('class', c); o.setAttribute('cx', px); o.setAttribute('cy', py); o.setAttribute('r', rad); g.append(o); });
    svg.append(g);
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

/* ---------- Expresidentes: cuerda de fotos ----------
   La foto en turno recupera su color; las demás quedan en sepia. */
const cuerda = $('.cuerda');
if (cuerda) {
  const fotos = $$('li', cuerda), [ant, sig] = $$('.flechas button');
  let tira = null;
  const turno = () => {
    const max = cuerda.scrollWidth - cuerda.clientWidth, p = max > 0 ? cuerda.scrollLeft / max : 0;
    const n = Math.round(p * (fotos.length - 1));
    fotos.forEach((f, i) => f.classList.toggle('on', i === n));
    ant.disabled = p < .005; sig.disabled = p > .995;
  };
  const mover = k => cuerda.scrollBy({ left: k * fotos[0].offsetWidth * Math.max(1, Math.floor(cuerda.clientWidth / fotos[0].offsetWidth) - 1), behavior: quieto ? 'auto' : 'smooth' });
  ant.onclick = () => mover(-1); sig.onclick = () => mover(1);
  cuerda.addEventListener('scroll', turno, { passive: true }); addEventListener('resize', turno);
  cuerda.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') tira = { x: e.clientX, s: cuerda.scrollLeft }; });
  addEventListener('pointermove', e => { if (tira) { cuerda.classList.add('drag'); cuerda.scrollLeft = tira.s - (e.clientX - tira.x); } });
  addEventListener('pointerup', () => { tira = null; cuerda.classList.remove('drag'); });
  turno();
}

/* ---------- Bucle de animación ---------- */
let antes = performance.now();
function cuadro(t) {
  const real = Math.max(0, (t - antes) / 1000), dt = Math.min(.05, real); antes = t;
  if (svg) avanzar(real);
  if (fan) girar(dt);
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
