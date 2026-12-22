// Contacto: el ticket sale de la ranura renglón por renglón y después cuelga con un leve vaivén.
// Con movimiento reducido aparece ya impreso y quieto.
const ticket = document.querySelector('.ticket');
const ranura = document.querySelector('.impresora');
const quieto = matchMedia('(prefers-reduced-motion: reduce)');
const limitar = (x, a, b) => Math.min(b, Math.max(a, x));

// Copiar el correo
const copiar = ticket.querySelector('.ticket__copiar');
if (navigator.clipboard) {
  const aviso = copiar.firstElementChild, correo = ticket.querySelector('.ticket__correo > a').textContent;
  let vuelta;
  copiar.hidden = false;
  copiar.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(correo);
      aviso.textContent = 'Copiado';
    } catch {
      aviso.textContent = 'No se pudo';
    }
    clearTimeout(vuelta);
    vuelta = setTimeout(() => { aviso.textContent = 'Copiar'; }, 2200);
  });
}

// Vaivén: el papel cuelga de la ranura y responde con resortes.
const x = { v: 0, vel: 0, meta: 0 }, z = { v: 0, vel: 0, meta: 0 };
let activo = false, antes = 0, impresion;
function cuadro(ahora) {
  const total = Math.min((ahora - antes) / 1000, 0.05), pasos = Math.max(1, Math.ceil(total / 0.004)), dt = total / pasos;
  antes = ahora;
  let energia = 0;
  for (const r of [x, z]) {
    for (let i = 0; i < pasos; i++) { r.vel += ((r.meta - r.v) * 55 - r.vel * 5) * dt; r.v += r.vel * dt; }
    energia += Math.abs(r.meta - r.v) + Math.abs(r.vel) * 0.1;
  }
  if (energia < 0.004) { x.v = x.meta; z.v = z.meta; x.vel = z.vel = 0; activo = false; } else requestAnimationFrame(cuadro);
  ticket.style.transform = x.v || z.v ? `rotateX(${x.v.toFixed(3)}deg) rotateZ(${z.v.toFixed(3)}deg)` : '';
}
function despertar() {
  if (activo) return;
  activo = true;
  antes = performance.now();
  requestAnimationFrame(cuadro);
}

function imprimir() {
  const alto = ticket.offsetHeight, base = ticket.getBoundingClientRect().top;
  // Cada parada deja un renglón más a la vista; la hoja sale de abajo hacia arriba.
  const paradas = [0, alto];
  for (const el of ticket.querySelectorAll('h2, p, .ticket__correo > *, li')) {
    const r = el.getBoundingClientRect(), renglones = Math.max(1, Math.round(r.height / 34));
    for (let i = 0; i < renglones; i++) paradas.push(alto - (r.top - base + (r.height * i) / renglones) + 8);
  }
  paradas.sort((a, b) => a - b);
  const cuadros = [];
  let t = 0;
  paradas.forEach((p, i) => {
    if (i) t += 40 + (p - paradas[i - 1]) * 1.1;
    const transform = `translateY(${(p - alto).toFixed(1)}px)`;
    cuadros.push({ t, transform, easing: 'linear' });
    t += 55;
    cuadros.push({ t, transform, easing: 'cubic-bezier(0.3, 0, 0.5, 1)' });
  });
  impresion = ticket.animate(cuadros.map(({ t: en, ...c }) => ({ ...c, offset: en / t })), { duration: t });
  ticket.style.transform = '';
  impresion.onfinish = () => { impresion = null; x.vel = -26; z.vel = 5; despertar(); };
}

if (!quieto.matches) {
  if (ranura.getBoundingClientRect().top > innerHeight * 0.75) {
    ticket.style.transform = 'translateY(-101%)';
    let listo = false;
    const empezar = () => {
      if (listo) return;
      listo = true;
      vista.disconnect();
      document.fonts.ready.then(imprimir);
    };
    const vista = new IntersectionObserver(([i]) => { if (i.isIntersecting || i.boundingClientRect.top < 0) empezar(); }, { rootMargin: '0px 0px -30%' });
    vista.observe(ranura);
    // Con teclado no se espera a la impresora.
    ticket.addEventListener('focusin', () => {
      if (!listo) { listo = true; vista.disconnect(); ticket.style.transform = ''; }
      impresion?.finish();
    });
  }
  ranura.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || impresion || ticket.style.transform.startsWith('translateY')) return;
    const c = ranura.getBoundingClientRect();
    z.meta = limitar((e.clientX - c.left) / c.width - 0.5, -0.5, 0.5) * -1.4;
    x.meta = limitar((e.clientY - c.top) / c.height, 0, 1) * -5;
    despertar();
  });
  ranura.addEventListener('pointerleave', () => { x.meta = z.meta = 0; if (!impresion && !ticket.style.transform.startsWith('translateY')) despertar(); });
}
