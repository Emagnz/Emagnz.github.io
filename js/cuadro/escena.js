// Pared con el cuadro de empleado del mes. Una unidad de la escena equivale a 100 píxeles de la página:
// así el cuadro, los azulejos y la repisa caen justo donde el diseño les reserva lugar.
import * as THREE from 'three';
import { crearModelo } from '../taza/modelo.js';

export const ANCHO = 3.6, ALTO = 4.7; // medidas exteriores del marco
export const DISTANCIA = 21;
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

export function azar(semilla) {
  let s = semilla;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
export function lienzo(ancho, alto, pintar) {
  const c = document.createElement('canvas');
  c.width = ancho; c.height = alto;
  pintar(c.getContext('2d'), ancho, alto);
  return c;
}
export function textura(canvas, color = true) {
  const t = new THREE.CanvasTexture(canvas);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Lámina: título, foto y nombre.
function lamina(foto, fecha) {
  return lienzo(1280, 1744, (g, w, h) => {
    g.fillStyle = '#eeeade';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2e241d';
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    const texto = (t, y, tam, aire) => { g.font = `400 ${tam}px "Bebas Neue"`; g.letterSpacing = `${aire}px`; g.fillText(t, w / 2 + aire / 2, y); };
    texto('EMPLEADO DEL MES', 208, 164, 9);
    const x = 232, y = 280, a = w - x * 2, b = 1120;
    g.fillStyle = '#5f7058';
    g.fillRect(x - 13, y - 13, a + 26, b + 26);
    const fondo = g.createRadialGradient(w / 2 + 60, y + b * 0.38, 60, w / 2, y + b / 2, b * 0.72);
    fondo.addColorStop(0, '#ecdfc9');
    fondo.addColorStop(1, '#c4ab88');
    g.save();
    g.beginPath(); g.rect(x, y, a, b); g.clip();
    g.fillStyle = fondo;
    g.fillRect(x, y, a, b);
    const lado = a * 1.16;
    g.drawImage(foto, w / 2 - lado / 2 + 8, y + b / 2 - lado / 2 + 6, lado, lado);
    g.restore();
    g.fillStyle = '#2e241d';
    texto('EMANUEL GONZALEZ', 1542, 118, 5);
    if (!fecha) return;
    g.fillStyle = '#5a493c';
    const hoy = new Date();
    texto(`${MESES[hoy.getMonth()]} ${hoy.getFullYear()}`.toUpperCase(), 1636, 68, 6);
  });
}

// Marco: perfil recto con cantos apenas matados, cortado a inglete.
const PERFIL = [[0, 0], [0, 0.17], [0.006, 0.186], [0.02, 0.192], [0.2, 0.192], [0.214, 0.186], [0.22, 0.17], [0.22, 0.06]];
export function geometriaMarco(ANCHO, ALTO, perfil = PERFIL) {
  const pos = [], uv = [];
  const esquina = (u, z, k) => {
    const x = ANCHO / 2 - u, y = ALTO / 2 - u;
    return [[-x, y, z], [x, y, z], [x, -y, z], [-x, -y, z]][k % 4];
  };
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i < perfil.length - 1; i++) {
      const [u0, z0] = perfil[i], [u1, z1] = perfil[i + 1];
      const a = esquina(u0, z0, k), b = esquina(u0, z0, k + 1), c = esquina(u1, z1, k), d = esquina(u1, z1, k + 1);
      pos.push(...a, ...c, ...b, ...b, ...c, ...d);
      const largo = k % 2 ? ALTO : ANCHO, v0 = (u0 + z0) * 1.6 + k * 0.23, v1 = (u1 + z1) * 1.6 + k * 0.23;
      uv.push(0, v0, 0, v1, largo * 0.25, v0, largo * 0.25, v0, 0, v1, largo * 0.25, v1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export function veta(base, clara, oscura, semilla) {
  const r = azar(semilla);
  return lienzo(1024, 512, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const y = r() * h, fase = r() * 6.3, amp = 2 + r() * 6;
      g.strokeStyle = r() < 0.5 ? clara : oscura;
      g.globalAlpha = 0.05 + r() * 0.16;
      g.lineWidth = 0.6 + r() * 2.4;
      g.beginPath();
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin((x / w) * 6.283 + fase) * amp);
      g.stroke();
    }
  });
}

// Pared de bloques pintada: juntas hundidas y grano de rodillo.
const BLOQUE = [2.6, 1.3];
function relievePared() {
  const r = azar(77);
  return lienzo(1024, 1024, (g, w, h) => {
    g.fillStyle = '#c0c0c0';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) {
      g.fillStyle = r() < 0.5 ? '#fff' : '#555';
      g.globalAlpha = 0.03 + r() * 0.07;
      const t = 1 + r() * 4;
      g.beginPath(); g.arc(r() * w, r() * h, t, 0, 6.3); g.fill();
    }
    g.globalAlpha = 1;
    g.filter = 'blur(2.5px)';
    g.strokeStyle = '#4a4a4a';
    g.lineWidth = 9;
    const junta = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    for (const y of [0, h / 2, h]) junta(-20, y, w + 20, y);
    for (const x of [0, w]) junta(x, 0, x, h / 2);
    junta(w / 2, h / 2, w / 2, h);
  });
}

// Azulejo biselado: caja con la cara de adelante más chica.
function geometriaAzulejo(a, b, z) {
  const c = 0.022, x = a / 2, y = b / 2;
  const f = [[-x + c, -y + c, z], [x - c, -y + c, z], [x - c, y - c, z], [-x + c, y - c, z]], t = [[-x, -y, 0], [x, -y, 0], [x, y, 0], [-x, y, 0]];
  const m = [[-x + c * 0.3, -y + c * 0.3, z * 0.8], [x - c * 0.3, -y + c * 0.3, z * 0.8], [x - c * 0.3, y - c * 0.3, z * 0.8], [-x + c * 0.3, y - c * 0.3, z * 0.8]];
  const pos = [];
  const cara = (p, q, s, u) => pos.push(...p, ...q, ...s, ...p, ...s, ...u);
  cara(...f);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; cara(m[i], m[j], f[j], f[i]); cara(t[i], t[j], m[j], m[i]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// Lo que se refleja en el vidrio, los azulejos y las tazas: un salón cálido con un ventanal.
export function ambiente(renderer) {
  const salon = new THREE.Scene();
  const luz = (color, fuerza, w, h, p) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(fuerza), side: THREE.DoubleSide }));
    m.position.set(...p);
    m.lookAt(0, 0, 0);
    salon.add(m);
  };
  salon.add(new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.MeshBasicMaterial({ color: '#b5aca0', side: THREE.BackSide })));
  for (const x of [0, 1]) for (const y of [0, 1]) luz('#fff3df', 9, 3.4, 3.6, [-13 + x * 3.8, 3.4 + y * 4, 10 + x * 2.6]);
  for (const x of [0, 1]) luz('#fff8ec', 1.15, 1.5, 3.2, [-4.6 + x * 1.75, 3.1, 19]); // brillo en el vidrio
  luz('#fff6e8', 2.2, 24, 5, [0, 16, 6]);
  luz('#5a4433', 1, 40, 14, [0, -13, 12]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const mapa = pmrem.fromScene(salon, 0.015).texture;
  pmrem.dispose();
  return mapa;
}

// Luz de la ventana sobre la pared: cuatro paños con el borde difuso.
export function panos() {
  return lienzo(512, 512, (g, w, h) => {
    g.fillStyle = '#89837a';
    g.fillRect(0, 0, w, h);
    g.filter = 'blur(7px)';
    g.fillStyle = '#fff';
    for (const x of [0, 1]) for (const y of [0, 1]) g.fillRect(120 + x * 138, 96 + y * 162, 126, 150);
  });
}

// fecha: false se usa para exportar img/cuadro.webp, que no puede cambiar de mes.
export async function crearPared(canvas, { fecha = true, esmaltes = [] } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const foto = new Image();
  foto.src = new URL('../../img/taza.webp', import.meta.url).href;
  await Promise.all([foto.decode(), document.fonts.load('400 100px "Bebas Neue"')]);

  const escena = new THREE.Scene();
  escena.environment = ambiente(renderer);
  escena.environmentIntensity = 0.62;
  const camara = new THREE.PerspectiveCamera(20, 1, 1, 60);
  const sol = new THREE.SpotLight('#fff6ea', 1, 0, 0.42, 0.35, 0);
  sol.map = textura(panos());
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.radius = 5;
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.02;
  sol.shadow.camera.near = 8;
  sol.shadow.camera.far = 40;
  sol.intensity = 2.05;
  escena.add(sol, sol.target);

  // Pared
  const relieve = textura(relievePared(), false);
  relieve.wrapS = relieve.wrapT = THREE.RepeatWrapping;
  const mPared = new THREE.MeshStandardMaterial({ color: '#ede7dc', roughness: 0.78, bumpMap: relieve, bumpScale: 2.2 });
  const pared = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mPared);
  pared.receiveShadow = true;
  escena.add(pared);

  // Azulejos
  const AZ = [1.02, 0.5];
  const mAzulejo = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.13, clearcoat: 0.6, clearcoatRoughness: 0.05 });
  const gAzulejo = geometriaAzulejo(AZ[0] - 0.035, AZ[1] - 0.035, 0.07);
  const junta = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#d8cdb9', roughness: 0.95 }));
  junta.receiveShadow = true;
  escena.add(junta);
  let azulejos;

  // Repisa y zócalo
  const roble = textura(veta('#8a6243', '#c39a70', '#4e3322', 5));
  roble.wrapS = roble.wrapT = THREE.RepeatWrapping;
  const mRoble = new THREE.MeshStandardMaterial({ map: roble, roughness: 0.5 });
  const repisa = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mRoble);
  repisa.castShadow = repisa.receiveShadow = true;
  escena.add(repisa);

  // Tazas sobre la repisa
  const tazas = esmaltes.map((tono) => {
    const t = crearModelo(null);
    const color = new THREE.Color(...tono.map((v) => v ** 2.2));
    for (const n of ['cuerpo', 'asa', 'plato']) t.getObjectByName(n).material.color.multiply(color);
    t.getObjectByName('liquido').visible = false;
    escena.add(t);
    return t;
  });

  // Cuadro: cuelga de un clavo escondido detrás del travesaño de arriba.
  const colgado = new THREE.Group(), cuadro = new THREE.Group();
  colgado.add(cuadro);
  cuadro.position.y = -ALTO / 2 + 0.12;
  const negro = textura(veta('#231d19', '#4a3f36', '#0c0908', 9));
  negro.wrapS = negro.wrapT = THREE.RepeatWrapping;
  const marco = new THREE.Mesh(geometriaMarco(ANCHO, ALTO), new THREE.MeshStandardMaterial({ map: negro, roughness: 0.42, side: THREE.DoubleSide }));
  const papel = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO - 0.4, ALTO - 0.4), new THREE.MeshStandardMaterial({ map: textura(lamina(foto, fecha)), roughness: 0.85 }));
  papel.position.z = 0.085;
  const vidrio = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO - 0.42, ALTO - 0.42), new THREE.MeshStandardMaterial({ color: 0, roughness: 0.04, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 1.5 }));
  vidrio.position.z = 0.13;
  marco.castShadow = marco.receiveShadow = papel.receiveShadow = true;
  cuadro.add(marco, papel, vidrio);
  escena.add(colgado);

  return {
    lienzo: canvas,
    // Todo en píxeles, relativo al lienzo. zocalo: borde superior de los azulejos.
    medir({ ancho, alto, cuadro: c, zocalo, tazasEn, tamano = 0.4 }) {
      const escala = Math.min(devicePixelRatio, ancho * alto > 9e5 ? 1.5 : 2);
      renderer.setPixelRatio(escala);
      renderer.setSize(ancho, alto, false);
      const W = ancho / 100, H = alto / 100;
      const x = (px) => px / 100 - W / 2, y = (px) => H / 2 - px / 100;
      camara.aspect = W / H;
      camara.fov = THREE.MathUtils.radToDeg(2 * Math.atan(H / 2 / DISTANCIA));
      camara.position.set(0, 0, DISTANCIA);
      camara.updateProjectionMatrix();

      pared.scale.set(W + 1, H + 1, 1);
      relieve.repeat.set((W + 1) / (BLOQUE[0] * 1), (H + 1) / (BLOQUE[1] * 2));
      // Una junta coincide con el borde de los azulejos.
      relieve.offset.set(0.31, -((y(zocalo) + (H + 1) / 2) / (BLOQUE[1] * 2)) % 1);

      const borde = y(zocalo), altoZ = borde + H / 2;
      junta.scale.set(W + 1, altoZ + 0.5, 1);
      junta.position.set(0, borde - (altoZ + 0.5) / 2, 0.03);
      if (azulejos) { escena.remove(azulejos); azulejos.dispose(); }
      const filas = Math.ceil(altoZ / AZ[1]) + 1, columnas = Math.ceil(W / AZ[0]) + 3;
      azulejos = new THREE.InstancedMesh(gAzulejo, mAzulejo, filas * columnas);
      const o = new THREE.Object3D(), tono = new THREE.Color(), r = azar(311);
      for (let f = 0, i = 0; f < filas; f++) for (let k = 0; k < columnas; k++, i++) {
        o.position.set(-W / 2 + (k - 0.5 + (f % 2) * 0.5) * AZ[0], borde - 0.17 - (f + 0.5) * AZ[1], 0.03 + r() * 0.012);
        o.rotation.set((r() - 0.5) * 0.035, (r() - 0.5) * 0.035, 0);
        o.updateMatrix();
        azulejos.setMatrixAt(i, o.matrix);
        azulejos.setColorAt(i, tono.setHSL(0.262 + (r() - 0.5) * 0.02, 0.13 + r() * 0.05, 0.37 + (r() - 0.5) * 0.07));
      }
      azulejos.receiveShadow = true;
      escena.add(azulejos);

      repisa.scale.set(W + 2, 0.17, 0.95);
      repisa.position.set(0, borde - 0.085, 0.475);
      roble.repeat.set(W / 6, 0.4);
      tazas.forEach((t, i) => {
        t.visible = tazasEn[i] !== undefined;
        t.scale.setScalar(tamano);
        if (t.visible) t.position.set(x(tazasEn[i]), borde, 0.47);
      });

      const s = c.ancho / 100 / ANCHO;
      colgado.scale.setScalar(s);
      colgado.position.set(x(c.x + c.ancho / 2), y(c.y) - 0.12 * s, 0.02);
      const cy = y(c.y + c.alto / 2);
      sol.position.set(colgado.position.x - 9, cy + 9, 15);
      sol.target.position.set(colgado.position.x + 1.2 * s, cy - 0.3 * s, 0);
      sol.target.updateMatrixWorld();
    },
    // giro: ángulo del péndulo; vuelo: cuánto se despega de la pared
    dibujar({ giro = 0, vuelo = 0 } = {}) {
      colgado.rotation.set(-Math.abs(vuelo), giro * 0.25, giro, 'ZXY');
      renderer.render(escena, camara);
    },
    // Dónde se ve cada taza, en píxeles del lienzo, y cuántos píxeles mide su unidad.
    puestos() {
      camara.updateMatrixWorld();
      return tazas.map((t) => {
        const p = t.position.clone().setZ(0.47), escala = (t.scale.x * 100 * DISTANCIA) / (DISTANCIA - 0.47);
        p.project(camara);
        return { x: ((p.x + 1) / 2) * camara.aspect, y: (1 - p.y) / 2, escala };
      });
    },
    // En la transición a Proyectos la taza la dibuja js/proyectos.js: acá queda solo su sombra, que se va con ella.
    soloSombra(i, si, avance = 0) {
      const t = tazas[i];
      t.traverse((o) => { if (o.isMesh) { o.material.colorWrite = o.material.depthWrite = !si; o.receiveShadow = !si; } });
      t.getObjectByName('liquido').visible = false;
      t.visible = avance < 0.5;
      t.position.z = 0.47 + avance * 9;
    },
    // Para exportar la imagen fija: solo el cuadro, sin pared.
    soloCuadro(si) { for (const m of [pared, junta, azulejos, repisa, ...tazas]) m.visible = !si; },
  };
}
