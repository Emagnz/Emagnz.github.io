// Tablero de la pizarra: marco de madera, pizarra borroneada, bandeja con tizas y luz de ventana.
// Se dibuja una sola vez por tamaño; el resultado queda como imagen y la escena se libera.
import * as THREE from 'three';
import { DISTANCIA, ambiente, azar, geometriaMarco, lienzo, panos, textura, veta } from '../cuadro/escena.js';

export const MARGEN = 70; // espacio alrededor para la sombra, en píxeles
const PERFIL = [[0, 0], [0, 0.13], [0.03, 0.18], [0.07, 0.2], [0.2, 0.17], [0.25, 0.165], [0.27, 0.13], [0.3, 0.12], [0.3, 0.02]];

// Pizarra usada: pasadas de borrador y polvo de tiza acumulado.
function borrones(w, h) {
  const r = azar(23), k = Math.min(1, 1600 / w);
  return lienzo(Math.round(w * k), Math.round(h * k), (g, a, b) => {
    g.fillStyle = '#2f3a33';
    g.fillRect(0, 0, a, b);
    g.filter = 'blur(9px)';
    g.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const x = r() * a, y = r() * b, l = 120 + r() * 320, ang = -0.35 + (r() - 0.5) * 0.7;
      g.strokeStyle = r() < 0.7 ? '#dfe3d6' : '#1c241f';
      g.globalAlpha = 0.02 + r() * 0.045;
      g.lineWidth = 26 + r() * 40;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + (Math.cos(ang) * l) / 2, y + (Math.sin(ang) * l) / 2 - 30, x + Math.cos(ang) * l, y + Math.sin(ang) * l);
      g.stroke();
    }
    g.filter = 'none';
    g.fillStyle = '#e9ebe0';
    for (let i = 0; i < 2600; i++) {
      g.globalAlpha = r() * 0.10;
      g.fillRect(r() * a, r() * b, 1 + r() * 1.5, 1 + r() * 1.5);
    }
  });
}

// k: grosor del marco (1 = 30 px)
export async function dibujarPizarra(ancho, alto, k) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  const W = (ancho + MARGEN * 2) / 100, H = (alto + MARGEN * 2) / 100, w = ancho / 100, h = alto / 100;
  renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setPixelRatio(Math.min(devicePixelRatio, W * H > 90 ? 1.5 : 2));
  renderer.setSize(W * 100, H * 100, false);

  const escena = new THREE.Scene();
  escena.environment = ambiente(renderer);
  escena.environmentIntensity = 0.6;
  const camara = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2 * Math.atan(H / 2 / DISTANCIA)), W / H, 1, 60);
  camara.position.z = DISTANCIA;

  const sol = new THREE.SpotLight('#fff6ea', 2.3, 0, 0.5, 0.4, 0);
  sol.map = textura(panos());
  sol.position.set(-10, 9, 16);
  sol.target.position.set(0, 0, 0);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.radius = 5;
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.02;
  sol.shadow.camera.near = 6;
  sol.shadow.camera.far = 40;
  escena.add(sol, sol.target);

  const poner = (geometria, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometria, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    escena.add(m);
    return m;
  };
  const fondo = poner(new THREE.PlaneGeometry(W * 1.2, H * 1.2), new THREE.ShadowMaterial({ color: '#49372b', opacity: 0.42 }));
  fondo.castShadow = false;
  const madera = textura(veta('#8a6243', '#c39a70', '#4e3322', 5));
  madera.wrapS = madera.wrapT = THREE.RepeatWrapping;
  const mMadera = new THREE.MeshStandardMaterial({ map: madera, roughness: 0.5, side: THREE.DoubleSide });
  poner(geometriaMarco(w, h, PERFIL.map(([a, z]) => [a * k, z])), mMadera, 0, 0, 0.04);
  poner(new THREE.PlaneGeometry(w - 0.5 * k, h - 0.5 * k), new THREE.MeshStandardMaterial({ map: textura(borrones(ancho, alto)), roughness: 0.93 }), 0, 0, 0.08).castShadow = false;

  // Bandeja con borrador y tizas
  const piso = -h / 2 + 0.3 * k;
  const bandeja = new THREE.MeshStandardMaterial({ map: madera, roughness: 0.5 });
  poner(new THREE.BoxGeometry(w - 0.6 * k, 0.07, 0.42), bandeja, 0, piso, 0.3);
  poner(new THREE.BoxGeometry(w - 0.6 * k, 0.12, 0.05), bandeja, 0, piso + 0.02, 0.5);
  const derecha = w / 2 - 0.55 - 0.3 * k, tiza = (color, x, largo) => {
    const t = poner(new THREE.CylinderGeometry(0.05, 0.058, largo, 20), new THREE.MeshStandardMaterial({ color, roughness: 0.95 }), x, piso + 0.09, 0.33);
    t.rotation.z = Math.PI / 2;
  };
  poner(new THREE.BoxGeometry(0.86, 0.13, 0.26), new THREE.MeshStandardMaterial({ color: '#d5cfc0', roughness: 1 }), derecha - 0.1, piso + 0.1, 0.3);
  poner(new THREE.BoxGeometry(0.88, 0.14, 0.28), mMadera, derecha - 0.1, piso + 0.235, 0.3);
  if (w > 5) {
    tiza('#b9c4ae', derecha - 1.05, 0.5);
    tiza('#cf9474', derecha - 1.72, 0.36);
  }

  renderer.render(escena, camara);
  const copia = document.createElement('canvas');
  copia.width = renderer.domElement.width;
  copia.height = renderer.domElement.height;
  copia.getContext('2d').drawImage(renderer.domElement, 0, 0);
  renderer.dispose();
  renderer.forceContextLoss();
  return copia;
}
