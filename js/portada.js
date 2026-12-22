// Portada: la taza entra deslizándose, frena con inercia y se retira acompañando el scroll.
// Todo sale de resortes: se puede interrumpir en cualquier momento sin saltos.
// Sin WebGL, con ahorro de datos o con movimiento reducido queda la imagen fija.
const contenedor = document.getElementById('taza');
const imagen = contenedor.querySelector('img');
const quieto = matchMedia('(prefers-reduced-motion: reduce)');

const limitar = (x, a, b) => Math.min(b, Math.max(a, x));
const suave = (x) => x * x * (3 - 2 * x);

function animar(taza) {
  const e = { altura: 0, giroX: 0, giroZ: 0, corrida: 0, liquidoX: 0, liquidoY: 0, onda: 0, tiempo: 0 };
  const resorte = (valor = 0) => ({ valor, vel: 0 });
  // x se mide en anchos del contenedor.
  let recorrido = 1.6, ancho = 1, lado = 0;
  const x = resorte(), altura = resorte(), giro = resorte(), corrida = resorte(), liqX = resorte(), liqY = resorte();
  let activo = false, antes = 0, visible = true, enMesa = false;

  const paso = (r, destino, rigidez, freno, dt) => {
    r.vel += ((destino - r.valor) * rigidez - r.vel * freno) * dt;
    r.valor += r.vel * dt;
  };
  const destinoX = () => {
    const alto = contenedor.offsetTop + contenedor.offsetHeight;
    return suave(limitar((scrollY / alto - 0.12) / 0.72, 0, 1)) * recorrido;
  };

  function medir() {
    ancho = contenedor.clientWidth;
    const caja = contenedor.getBoundingClientRect();
    recorrido = (document.documentElement.clientWidth - caja.left) / ancho + 0.05;
    const nuevo = Math.round(ancho * Math.min(devicePixelRatio, 2));
    if (nuevo && nuevo !== lado) { lado = nuevo; taza.medir(lado); }
    despertar();
  }

  function cuadro(ahora) {
    const total = Math.min(Math.max(ahora - antes, 0) / 1000, 0.05);
    antes = ahora;
    const destino = destinoX(), pasos = Math.max(1, Math.ceil(total / 0.004)), dt = total / pasos;
    for (let i = 0; i < pasos; i++) {
      const velAntes = x.vel;
      paso(x, destino, 17, 6.9, dt);
      const acel = (x.vel - velAntes) / (dt || 1);
      // Viaja levantada y se apoya al llegar.
      const lejos = suave(limitar(Math.abs(x.valor) / 0.55, 0, 1));
      paso(altura, lejos * 0.42, 95, 15, dt);
      paso(giro, limitar(-acel * 0.022 - x.vel * 0.035, -0.2, 0.2) * Math.min(1, altura.valor * 5 + 0.08), 90, 13, dt);
      // La taza patina apenas sobre el plato y el líquido se mece más tiempo que ella.
      paso(corrida, limitar(-acel * 0.006, -0.05, 0.05), 160, 14, dt);
      paso(liqX, limitar(-acel * 0.018, -0.12, 0.12), 58, 1.9, dt);
      paso(liqY, liqX.valor * 0.28, 44, 1.7, dt);
      if (!enMesa && altura.valor < 0.03 && lejos < 0.05) { enMesa = true; e.onda = 1; }
      if (altura.valor > 0.12) enMesa = false;
      e.onda *= Math.exp(-dt * 1.5);
      e.tiempo += dt;
    }
    e.altura = Math.max(0, altura.valor);
    e.giroZ = giro.valor;
    e.giroX = giro.valor * 0.25;
    e.corrida = corrida.valor;
    e.liquidoX = limitar(liqX.valor, -0.055, 0.055);
    e.liquidoY = limitar(liqY.valor, -0.055, 0.055);

    const energia = Math.abs(x.vel) + Math.abs(destino - x.valor) + Math.abs(altura.vel) + Math.abs(giro.vel)
      + Math.abs(liqX.vel) + Math.abs(liqY.vel) + Math.abs(liqX.valor) + e.onda * 0.2;
    if (energia < 0.004) {
      Object.assign(e, { onda: 0, liquidoX: 0, liquidoY: 0, corrida: 0, giroZ: 0, giroX: 0 });
      x.valor = destino;
      activo = false;
    }
    taza.lienzo.style.transform = `translate3d(${(x.valor * ancho).toFixed(2)}px,0,0)`;
    if (x.valor < recorrido || !activo) taza.dibujar(e);
    if (activo && visible) requestAnimationFrame(cuadro); else activo = false;
  }
  function despertar() {
    if (activo || !visible) return;
    activo = true;
    antes = performance.now();
    requestAnimationFrame(cuadro);
  }

  medir();
  x.valor = recorrido;
  altura.valor = 0.42;
  new ResizeObserver(medir).observe(contenedor);
  new IntersectionObserver(([i]) => { visible = i.isIntersecting; if (visible) despertar(); }, { rootMargin: '25%' }).observe(contenedor);
  addEventListener('scroll', despertar, { passive: true });
}

async function iniciar() {
  if (quieto.matches || navigator.connection?.saveData) return contenedor.classList.add('fija');
  // Si la escena tarda, la imagen aparece igual y ya no se reemplaza.
  let tarde = false;
  const plazo = setTimeout(() => { tarde = true; contenedor.classList.add('fija'); }, 6000);
  try {
    const lienzo = document.createElement('canvas');
    const { crearTaza } = await import('./taza/escena.js');
    const taza = await crearTaza(lienzo);
    if (tarde) return;
    clearTimeout(plazo);
    imagen.remove();
    contenedor.append(lienzo);
    animar(taza);
  } catch (error) {
    clearTimeout(plazo);
    contenedor.classList.add('fija');
    console.info('Portada sin escena 3D:', error.message);
  }
}
iniciar();
