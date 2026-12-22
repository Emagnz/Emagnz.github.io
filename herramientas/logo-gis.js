// Logo del grupo G.I.S trazado para la espuma: devuelve la distancia al borde de cada punto
// (roja, 0.5 = borde), que es lo que necesita el vertido de espuma.js.
import * as THREE from 'three';

export const ALCANCE = 0.25; // distancia máxima guardada, en radios de la taza
const N = 1024;

function pintar(g) {
  const u = N / 2;
  g.setTransform(u, 0, 0, u, u, u); // coordenadas de -1 a 1
  g.fillStyle = '#fff';
  const elipse = (x, y, a, b) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
  const borrar = (f) => { g.globalCompositeOperation = 'destination-out'; f(); g.globalCompositeOperation = 'source-over'; };
  const cuadro = (x, y, l = 0.062) => g.fillRect(x - l / 2, y - l / 2, l, l);

  elipse(0, 0, 0.86, 0.56);
  borrar(() => elipse(-0.055, 0.012, 0.735, 0.468));
  // Píxeles que se desprenden arriba a la derecha
  borrar(() => { for (const p of [[0.50, -0.37], [0.585, -0.30], [0.66, -0.375], [0.70, -0.235], [0.62, -0.20]]) cuadro(...p); });
  for (const p of [[0.60, -0.53], [0.69, -0.60], [0.775, -0.52]]) cuadro(...p);
  // Estrella
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2 + 0.12, r = i % 2 ? 0.03 : 0.108;
    g.lineTo(-0.535 + Math.cos(a) * r, -0.215 + Math.sin(a) * r);
  }
  g.fill();
  // Letras
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.font = `italic 700 ${0.47 * u}px "Times New Roman", Tinos, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.letterSpacing = `${0.012 * u}px`;
  g.lineWidth = 0.012 * u;
  g.strokeStyle = '#fff';
  g.lineJoin = 'round';
  g.fillText('G.I.S', u * 1.0, u * 1.19);
  g.strokeText('G.I.S', u * 1.0, u * 1.19);
}

// Distancia euclídea exacta (Felzenszwalb): primero por columnas, después por filas.
function distancias(dentro) {
  const f = new Float64Array(N), v = new Int32Array(N), z = new Float64Array(N + 1);
  const d = Float64Array.from(dentro, (x) => (x ? 0 : 1e9));
  const pasada = (inicio, salto) => {
    for (let q = 0; q < N; q++) f[q] = d[inicio + q * salto];
    let k = 0; v[0] = 0; z[0] = -1e12; z[1] = 1e12;
    for (let q = 1; q < N; q++) {
      let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = 1e12;
    }
    k = 0;
    for (let q = 0; q < N; q++) { while (z[k + 1] < q) k++; d[inicio + q * salto] = (q - v[k]) ** 2 + f[v[k]]; }
  };
  for (let x = 0; x < N; x++) pasada(x, N);
  for (let y = 0; y < N; y++) pasada(y * N, 1);
  return d.map(Math.sqrt);
}

export function logoGis() {
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  pintar(g);
  const px = g.getImageData(0, 0, N, N).data;
  const lleno = Uint8Array.from({ length: N * N }, (_, i) => +(px[i * 4 + 3] > 127));
  const afuera = distancias(lleno), adentro = distancias(lleno.map((x) => 1 - x));
  const datos = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, d = ((afuera[i] - adentro[i]) / N) * 2;
    datos[(N - 1 - y) * N + x] = 0.5 + Math.max(-0.5, Math.min(0.5, d / ALCANCE / 2));
  }
  const t = new THREE.DataTexture(datos, N, N, THREE.RedFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
