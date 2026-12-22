// Proyectos: las tazas esperan en la repisa de «Sobre mí» y, con el scroll, bajan girando hasta su tarjeta.
// Una sola escena 3D dibuja las cuatro y copia cada una en su propio lienzo.
// Con movimiento reducido, ahorro de datos o sin WebGL quedan las imágenes fijas.
import { repisa } from './sobre-mi.js';

const quieto = matchMedia('(prefers-reduced-motion: reduce)');
const limitar = (x, a, b) => Math.min(b, Math.max(a, x));
const tramo = (x, a, b) => { const t = limitar((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const COSTADO = -1.195; // cuánto se recuesta para verse como en la repisa
const UNIDADES = 4.443; // unidades del modelo que entran en el lado del lienzo

const resorte = () => ({ v: 0, vel: 0 });
const paso = (r, destino, rigidez, freno, dt) => { r.vel += ((destino - r.v) * rigidez - r.vel * freno) * dt; r.v += r.vel * dt; };

async function preparar() {
  const { crearTaza } = await import('./taza/escena.js');
  const escena = await crearTaza(document.createElement('canvas'));
  const tazas = await Promise.all([...document.querySelectorAll('.pedido__taza')].map(async (el) => ({
    el,
    tono: el.dataset.tono.split(' ').map(Number),
    espuma: await escena.cargarEspuma(el.dataset.espuma),
    lienzo: document.createElement('canvas'),
    avance: resorte(), liqX: resorte(), liqY: resorte(), giro: resorte(), salto: resorte(),
    onda: 0, tiempo: 0, llego: false, sombraEn: -1,
  })));
  const lugar = await repisa;

  let lado = 0, inicio = 0, fin = 1, activo = false, antes = 0;

  function medir() {
    const s = lugar.seccion.getBoundingClientRect(), arriba = s.top + scrollY, abajo = s.bottom + scrollY;
    const puestos = lugar.puestos();
    inicio = Math.max(abajo - innerHeight * 0.95, arriba + 24);
    fin = Math.max(Math.min(abajo - innerHeight * 0.12, abajo - 40), inicio + innerHeight * 0.45);
    tazas.forEach((t, i) => {
      t.el.style.transform = '';
      const c = t.el.getBoundingClientRect(), p = puestos[i];
      t.ancho = c.width;
      t.dx = s.left + p.x - (c.left + c.width / 2);
      t.dy = s.top + p.y - (c.top + c.height / 2);
      t.chica = (p.escala * UNIDADES) / c.width;
      t.y = c.top + scrollY + c.height / 2;
    });
    const nuevo = Math.round(tazas[0].ancho * Math.min(devicePixelRatio, 2));
    if (nuevo !== lado) {
      lado = nuevo;
      escena.medir(lado);
      for (const t of tazas) t.lienzo.width = t.lienzo.height = lado;
    }
    for (const t of tazas) { t.sucia = true; t.sombraEn = -1; }
    despertar();
  }

  // Salen primero las que van más abajo, así no se cruzan.
  const destino = (i) => {
    const largo = fin - inicio, espera = (tazas.length - 1 - i) * 0.12;
    return limitar(((scrollY - inicio) / largo - espera) / 0.62, 0, 1);
  };

  function dibujar(t) {
    const a = t.avance.v, viaje = tramo(a, 0, 1), aire = Math.sin(Math.PI * limitar(a, 0, 1));
    const s = t.chica + (1 - t.chica) * viaje + aire * 0.08;
    // Primero se despega de la repisa y después cae hacia su tarjeta.
    const x = t.dx * (1 - tramo(a, 0.08, 0.95)), y = t.dy * (1 - a) - aire * 26 * (1 - a);
    t.el.style.transform = a > 0.9995 && a < 1.0005 ? '' : `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${s.toFixed(4)})`;
    const enPantalla = Math.abs(t.y + y - scrollY - innerHeight / 2) < innerHeight / 2 + t.ancho * 0.6;
    if (!enPantalla) { t.sucia = true; return; }
    t.sucia = false;
    escena.vestir(t.espuma, t.tono);
    escena.dibujar({
      altura: Math.max(0, t.salto.v) + aire * 0.35, giroX: 0, giroZ: t.giro.v, corrida: -t.giro.v * 0.3,
      liquidoX: limitar(t.liqX.v, -0.06, 0.06), liquidoY: limitar(t.liqY.v, -0.06, 0.06), onda: t.onda, tiempo: t.tiempo,
      tumbado: COSTADO * (1 - tramo(a, 0.05, 0.85)), vuelta: Math.PI * 2 * (1 - tramo(a, 0.05, 1)), sombra: tramo(a, 0.6, 1),
    });
    const g = t.lienzo.getContext('2d');
    g.clearRect(0, 0, lado, lado);
    g.drawImage(escena.lienzo, 0, 0);
  }

  function cuadro(ahora) {
    const total = Math.min(Math.max(ahora - antes, 0) / 1000, 0.05);
    antes = ahora;
    const pasos = Math.max(1, Math.ceil(total / 0.004)), dt = total / pasos;
    let sigue = false, sombras = false;
    tazas.forEach((t, i) => {
      const meta = destino(i), velAntes = t.avance.vel;
      for (let k = 0; k < pasos; k++) {
        paso(t.avance, meta, 60, 14, dt);
        paso(t.liqX, 0, 58, 1.9, dt);
        paso(t.liqY, 0, 52, 1.9, dt);
        paso(t.giro, 0, 90, 9, dt);
        paso(t.salto, 0, 120, 13, dt);
        t.onda *= Math.exp(-dt * 1.5);
        t.tiempo += dt;
      }
      t.liqY.vel = limitar(t.liqY.vel + (t.avance.vel - velAntes) * 0.16, -0.6, 0.6);
      if (!t.llego && t.avance.v > 0.985) { t.llego = true; t.onda = 0.8; t.liqX.vel += t.dx > 0 ? -0.3 : 0.3; }
      if (t.avance.v < 0.9) t.llego = false;
      const energia = Math.abs(meta - t.avance.v) * 4 + Math.abs(t.avance.vel) + t.onda * 0.1
        + [t.liqX, t.liqY, t.giro, t.salto].reduce((e, r) => e + Math.abs(r.v) + Math.abs(r.vel) * 0.1, 0);
      if (energia < 0.003) {
        if (t.movida || t.sucia) {
          t.avance.v = meta; t.avance.vel = t.onda = 0;
          for (const r of [t.liqX, t.liqY, t.giro, t.salto]) r.v = r.vel = 0;
          dibujar(t);
        }
        t.movida = false;
      } else { t.movida = sigue = true; dibujar(t); }
      const sombra = limitar(Math.round(t.avance.v * 200) / 200, 0, 0.5);
      if (sombra !== t.sombraEn) { t.sombraEn = sombra; lugar.soloSombra(i, true, sombra); sombras = true; }
    });
    if (sombras) lugar.dibujar();
    if (sigue) requestAnimationFrame(cuadro); else activo = false;
  }
  function despertar() {
    if (activo) return;
    activo = true;
    antes = performance.now();
    requestAnimationFrame(cuadro);
  }

  const empujar = (t, dx, dy) => {
    t.liqX.vel = limitar(t.liqX.vel + dx * 0.55, -0.6, 0.6);
    t.liqY.vel = limitar(t.liqY.vel + dy * 0.55, -0.6, 0.6);
    t.giro.vel = limitar(t.giro.vel - dx * 0.5, -0.5, 0.5);
    despertar();
  };
  const tocar = (t, ev) => {
    if (t.avance.v < 0.95) return;
    const c = t.el.getBoundingClientRect();
    t.onda = 0.6;
    t.salto.vel = 1.1;
    empujar(t, limitar((c.left + c.width / 2 - ev.clientX) / c.width, -0.6, 0.6) || 0.3, limitar((c.top + c.height / 2 - ev.clientY) / c.height, -0.6, 0.6));
  };

  medir();
  tazas.forEach((t, i) => {
    t.avance.v = destino(i);
    t.llego = t.avance.v > 0.9;
    dibujar(t);
    t.el.append(t.lienzo);
    t.el.classList.add('viva');
    t.el.closest('.pedido').addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse') tocar(t, ev); });
    t.el.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse' && t.avance.v > 0.95) empujar(t, ev.movementX * 0.02, ev.movementY * 0.02); });
    t.el.addEventListener('click', (ev) => tocar(t, ev));
  });
  lugar.alMedir(medir);
  new ResizeObserver(medir).observe(document.querySelector('.pedidos'));
  addEventListener('resize', medir);
  addEventListener('scroll', despertar, { passive: true });
}

if (!quieto.matches && !navigator.connection?.saveData) {
  new IntersectionObserver(([i], o) => {
    if (!i.isIntersecting) return;
    o.disconnect();
    preparar().catch((error) => console.info('Proyectos sin transición 3D:', error.message));
  }, { rootMargin: '100%' }).observe(document.getElementById('sobre-mi'));
}
