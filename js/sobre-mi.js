// Sobre mí: la pared en 3D reemplaza a la versión fija (imagen y CSS) cuando está lista.
// El cuadro se comporta como un péndulo: llega torcido, se acomoda y se mueve si lo rozan.
const seccion = document.getElementById('sobre-mi');
const marco = seccion.querySelector('.cuadro');
const zocalo = seccion.querySelector('.zocalo');
const quieto = matchMedia('(prefers-reduced-motion: reduce)');
const esmaltes = [...document.querySelectorAll('.pedido__taza')].map((t) => t.dataset.tono.split(' ').map(Number));

// js/proyectos.js la usa para que las tazas salgan de la repisa.
let avisar;
export const repisa = new Promise((r) => { avisar = r; });
const alMedir = [];

function animar(pared) {
  let giro = quieto.matches ? 0 : -0.1, vel = 0, antes = 0, activo = false, visible = false, llego = false;

  const estado = () => ({ giro, vuelo: Math.min(Math.abs(vel) * 0.03, 0.03) });
  function cuadro(ahora) {
    const total = Math.min(Math.max(ahora - antes, 0) / 1000, 0.05);
    antes = ahora;
    const pasos = Math.max(1, Math.ceil(total / 0.004)), dt = total / pasos;
    for (let i = 0; i < pasos; i++) {
      vel += (-Math.sin(giro) * 34 - vel * 1.7) * dt;
      giro += vel * dt;
    }
    if (Math.abs(giro) + Math.abs(vel) * 0.2 < 0.0004) { giro = vel = 0; activo = false; }
    pared.dibujar(estado());
    if (activo && visible) requestAnimationFrame(cuadro); else activo = false;
  }
  function despertar() {
    if (activo || !visible || !llego) return;
    activo = true;
    antes = performance.now();
    requestAnimationFrame(cuadro);
  }
  function empujar(fuerza) {
    if (quieto.matches) return;
    vel = Math.max(-1.1, Math.min(1.1, vel + fuerza));
    despertar();
  }

  let medida = '';
  function medir() {
    const s = seccion.getBoundingClientRect(), c = marco.getBoundingClientRect(), z = zocalo.getBoundingClientRect();
    const nueva = [s.width, s.height, c.left, c.width, c.top - s.top, z.top - s.top].map(Math.round).join();
    if (nueva === medida || !s.width) return;
    medida = nueva;
    const margen = seccion.querySelector('.sobre__texto').getBoundingClientRect().left - s.left;
    const angosto = s.width < 850, derecha = parseFloat(getComputedStyle(seccion).paddingRight);
    const paso = angosto ? Math.min(150, (s.width - 28 - derecha) / esmaltes.length) : Math.min(168, (s.width - margen - derecha) / esmaltes.length);
    const tamano = Math.min(0.4, (paso * 0.94) / 330);
    pared.medir({
      ancho: s.width, alto: s.height, zocalo: z.top - s.top,
      cuadro: { x: c.left - s.left, y: c.top - s.top, ancho: c.width, alto: c.height },
      tazasEn: esmaltes.map((_, i) => s.width - derecha - paso * (esmaltes.length - i - 0.5)), tamano,
    });
    alto = s.height;
    for (const f of alMedir) f();
    pared.dibujar(estado());
  }
  let alto = 0;
  medir();
  new ResizeObserver(medir).observe(seccion);

  avisar({
    seccion,
    puestos: () => pared.puestos().map((p) => ({ x: p.x * alto, y: p.y * alto, escala: p.escala })),
    soloSombra: pared.soloSombra,
    dibujar: () => { if (!activo) pared.dibujar(estado()); },
    alMedir: (f) => alMedir.push(f),
  });

  new IntersectionObserver(([i]) => { visible = i.isIntersecting; despertar(); }).observe(seccion);
  new IntersectionObserver(([i], o) => {
    if (!i.isIntersecting) return;
    llego = true;
    o.disconnect();
    despertar();
  }, { threshold: 0.45 }).observe(marco);

  // Empuja según dónde y hacia dónde pasa el puntero: lejos del clavo mueve más.
  marco.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const c = marco.getBoundingClientRect();
    empujar(e.movementX * 0.0032 * Math.max(0, (e.clientY - c.top) / c.height));
  });
  marco.addEventListener('click', (e) => {
    const c = marco.getBoundingClientRect();
    empujar(e.clientX < c.left + c.width / 2 ? 0.55 : -0.55);
  });
}

async function iniciar() {
  try {
    const lienzo = document.createElement('canvas');
    lienzo.className = 'pared';
    lienzo.setAttribute('aria-hidden', 'true');
    const { crearPared } = await import('./cuadro/escena.js');
    const pared = await crearPared(lienzo, { esmaltes });
    animar(pared);
    seccion.prepend(lienzo);
    lienzo.getBoundingClientRect();
    seccion.classList.add('viva');
  } catch (error) {
    console.info('Sobre mí sin escena 3D:', error.message);
  }
}
if (!navigator.connection?.saveData) {
  new IntersectionObserver(([i], o) => {
    if (i.isIntersecting) { o.disconnect(); iniciar(); }
  }, { rootMargin: '100%' }).observe(seccion);
}
