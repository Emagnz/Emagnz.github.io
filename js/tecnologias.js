// Tecnologías: dibuja el tablero y escribe los textos con tiza al llegar a la sección.
// Los textos están siempre en la página; sin JavaScript o con movimiento reducido se ven ya escritos.
const pizarra = document.querySelector('.pizarra');
const palabras = [...pizarra.querySelectorAll('.tiza')];
const barra = pizarra.querySelector('.pizarra__tiza');
const quieto = matchMedia('(prefers-reduced-motion: reduce)');

const marco = () => (pizarra.clientWidth < 500 ? 0.62 : 1);
// Al terminar, la tiza queda acostada en la bandeja.
const mover = (p, giro = 0) => `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) rotate(${giro}deg)`;
const enBandeja = () => mover({ x: pizarra.clientWidth * 0.12, y: pizarra.clientHeight - 11 - 30 * marco() }, 52);

let actual, turno = 0;
async function tablero() {
  const { clientWidth: ancho, clientHeight: alto } = pizarra;
  if (!ancho || actual === `${ancho}x${alto}`) return;
  actual = `${ancho}x${alto}`;
  const mio = ++turno;
  try {
    const { dibujarPizarra } = await import('./pizarra/escena.js');
    if (mio !== turno) return;
    const lienzo = await dibujarPizarra(ancho, alto, marco());
    lienzo.className = 'pizarra__lienzo';
    lienzo.setAttribute('aria-hidden', 'true');
    pizarra.querySelector('.pizarra__lienzo')?.remove();
    pizarra.prepend(lienzo);
    pizarra.classList.add('viva');
  } catch (error) {
    console.info('Pizarra sin escena 3D:', error.message);
  }
}

function escribir() {
  const caja = pizarra.getBoundingClientRect(), pasos = [];
  let t = 250;
  for (const p of palabras) {
    const r = p.getBoundingClientRect(), dura = 80 + p.textContent.length * 15;
    const x0 = r.left - caja.left, y = r.top - caja.top + r.height * 0.55, trazos = Math.max(2, Math.round(p.textContent.length / 1.5));
    p.classList.remove('sin-escribir');
    p.animate([{ clipPath: 'inset(-25% 102% -25% -4%)' }, { clipPath: 'inset(-25% -4% -25% -4%)' }], { duration: dura, delay: t, fill: 'backwards', easing: 'linear' });
    for (let i = 0; i <= trazos; i++) pasos.push({ t: t + (dura * i) / trazos, x: x0 + (r.width * i) / trazos, y: y + (i % 2 ? -1 : 1) * r.height * 0.2 });
    t += dura + 70;
  }
  const total = t + 450;
  barra.style.transform = enBandeja();
  barra.classList.add('visible');
  barra.animate([
    { transform: mover({ x: pasos[0].x - 40, y: pasos[0].y + 60 }), opacity: 0, offset: 0 },
    ...pasos.map((p) => ({ transform: mover(p), opacity: 1, offset: p.t / total })),
    { transform: enBandeja(), opacity: 1, offset: 1, easing: 'ease-in' },
  ], { duration: total });
}

new IntersectionObserver(([i], o) => {
  if (!i.isIntersecting) return;
  o.disconnect();
  if (navigator.connection?.saveData) return;
  // Armarlo lleva un instante: espera a que el scroll se detenga, salvo que ya esté por verse.
  let pausa;
  const armar = () => { clearTimeout(pausa); removeEventListener('scroll', aplazar); tablero(); };
  const aplazar = () => {
    if (pizarra.getBoundingClientRect().top < innerHeight * 1.05) return armar();
    clearTimeout(pausa);
    pausa = setTimeout(armar, 180);
  };
  addEventListener('scroll', aplazar, { passive: true });
  aplazar();
  let espera, primera = true;
  new ResizeObserver(() => { if (primera) { primera = false; return; } barra.style.transform = enBandeja(); clearTimeout(espera); espera = setTimeout(tablero, 180); }).observe(pizarra);
}, { rootMargin: '80%' }).observe(pizarra);

if (!quieto.matches && pizarra.getBoundingClientRect().top > innerHeight * 0.6) {
  for (const p of palabras) p.classList.add('sin-escribir');
  const altoVisible = Math.min(0.4, (innerHeight * 0.45) / pizarra.clientHeight);
  new IntersectionObserver(([i], o) => {
    if (!i.isIntersecting) return;
    o.disconnect();
    document.fonts.ready.then(escribir);
  }, { threshold: altoVisible }).observe(pizarra);
}
