// Geometría y materiales de la taza. Unidad: radio de la boca ≈ 1.
import * as THREE from 'three';

export const ANGULO_ASA = -0.5;
export const NIVEL_LIQUIDO = 1.075;
const RADIO_LIQUIDO = 0.957;

function perfilCuerpo() {
  const exterior = new THREE.CatmullRomCurve3([
    [0.558, 0.165], [0.60, 0.195], [0.70, 0.30], [0.81, 0.45], [0.905, 0.61], [0.97, 0.81], [1.008, 0.98], [1.024, 1.12],
  ].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getPoints(150);
  // Marcas de torno, apenas perceptibles.
  exterior.forEach((p) => { p.x += 0.0011 * Math.sin(p.y * 47 + 2 * Math.sin(p.y * 9)) * (0.4 + 0.6 * Math.sin(p.y * 5 + 1)); });

  const base = [[0, 0.03], [0.46, 0.03], [0.475, 0.004], [0.49, 0], [0.525, 0], [0.54, 0.006], [0.545, 0.02], [0.552, 0.15]];
  const labio = [];
  for (let i = 1; i <= 16; i++) {
    const a = (i / 16) * Math.PI;
    labio.push([0.994 + 0.030 * Math.cos(a), 1.135 + 0.034 * Math.sin(a)]);
  }
  const interior = [[0.960, 1.08], [0.935, 0.95], [0.86, 0.7], [0.66, 0.38], [0.42, 0.19], [0, 0.16]];
  return [...base.map((p) => new THREE.Vector2(...p)), ...exterior.map((p) => new THREE.Vector2(p.x, p.y)),
    ...labio.map((p) => new THREE.Vector2(...p)), ...interior.map((p) => new THREE.Vector2(...p))];
}

// Plato: pie, ala levantada, borde redondeado y hueco central para la taza.
export const ALTO_PLATO = 0.075;
function perfilPlato() {
  const abajo = [[0, 0.03], [0.72, 0.03], [0.74, 0], [0.80, 0], [0.83, 0.04]];
  const ala = new THREE.CatmullRomCurve3([[0.83, 0.04], [1.15, 0.085], [1.45, 0.165], [1.625, 0.235]]
    .map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(40).map((p) => [p.x, p.y]);
  const borde = [];
  for (let i = 1; i < 12; i++) {
    const a = -Math.PI / 2 + (i / 12) * Math.PI;
    borde.push([1.628 + 0.022 * Math.cos(a), 0.258 + 0.023 * Math.sin(a)]);
  }
  const arriba = new THREE.CatmullRomCurve3([[1.615, 0.278], [1.44, 0.208], [1.15, 0.128], [0.86, 0.092], [0.74, 0.088], [0.69, 0.077], [0.60, ALTO_PLATO], [0, ALTO_PLATO]]
    .map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getPoints(120).map((p) => [Math.max(p.x, 0), p.y]);
  return [...abajo, ...ala.slice(1), ...borde, ...arriba].map((p) => new THREE.Vector2(...p));
}

function geometriaAsa() {
  const curva = new THREE.CatmullRomCurve3([
    [0.955, 0.965], [1.10, 0.985], [1.30, 0.965], [1.435, 0.83], [1.42, 0.66], [1.27, 0.50], [1.02, 0.43], [0.775, 0.425],
  ].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  const pasos = 140, lados = 48, pos = [], idx = [];
  const z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i <= pasos; i++) {
    const t = i / pasos;
    const c = curva.getPointAt(t);
    const n = new THREE.Vector3().crossVectors(z, curva.getTangentAt(t)).normalize();
    // Se ensancha donde el asa se funde con el cuerpo.
    const union = Math.exp(-(((t - 0.04) / 0.085) ** 2)) + Math.exp(-(((t - 0.955) / 0.085) ** 2));
    const grosor = 0.055 * (1 + 0.6 * union), ancho = 0.118 * (1 + 0.32 * union);
    for (let j = 0; j < lados; j++) {
      const a = (j / lados) * Math.PI * 2;
      const u = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.82 * grosor;
      const v = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.82 * ancho;
      pos.push(c.x + n.x * u, c.y + n.y * u, v);
      if (i < pasos) {
        const a0 = i * lados + j, a1 = i * lados + ((j + 1) % lados);
        idx.push(a0, a1, a0 + lados, a1, a1 + lados, a0 + lados);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.rotateY(ANGULO_ASA);
  return g;
}

function geometriaLiquido() {
  const anillos = 90, lados = 180, pos = [], uv = [], idx = [];
  for (let i = 0; i <= anillos; i++) {
    const r = i / anillos;
    const y = NIVEL_LIQUIDO + 0.022 * Math.exp((r - 1) * 26); // menisco
    for (let j = 0; j <= lados; j++) {
      const a = (j / lados) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
      pos.push(x * RADIO_LIQUIDO, y, z * RADIO_LIQUIDO);
      uv.push(x * 0.5 + 0.5, -z * 0.5 + 0.5);
      if (i < anillos && j < lados) {
        const k = i * (lados + 1) + j;
        idx.push(k, k + 1, k + lados + 1, k + 1, k + lados + 2, k + lados + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Esmalte salvia: variación de tono, pecas de hierro, labio donde el esmalte se afina y base sin esmaltar.
function materialCeramica(plato = false) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#8b9d80', roughness: 0.3, ior: 1.5, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPieza;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPieza = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec3 vPieza;
        float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
        float n3(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        float pecas(vec3 p, float densidad) {
          vec3 c = floor(p), f = fract(p);
          float k = step(h3(c + 5.0), densidad);
          vec3 o = 0.3 + 0.4 * vec3(h3(c + 1.0), h3(c + 2.0), h3(c + 3.0));
          float r = mix(0.10, 0.28, h3(c + 9.0));
          return k * smoothstep(r, r * 0.45, length(f - o));
        }
        float crudo;`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        float tono = n3(vPieza * 3.1 + 5.0) * 0.6 + n3(vPieza * 9.0) * 0.3 + n3(vPieza * 34.0) * 0.1;
        diffuseColor.rgb *= 0.93 + 0.14 * tono;
        float peca = max(pecas(vPieza * 24.0, 0.05), pecas(vPieza * 44.0 + 8.0, 0.09) * 0.7);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.052, 0.030), peca * 0.6);
        ${plato
          ? 'float labio = smoothstep(1.630, 1.650, length(vPieza.xz) + (n3(vPieza * 16.0) - 0.5) * 0.018);'
          : 'float labio = smoothstep(1.155, 1.172, vPieza.y + (n3(vPieza * 16.0) - 0.5) * 0.018);'}
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.36, 0.24), labio * 0.55);
        crudo = 1.0 - smoothstep(${plato ? '0.012, 0.022' : '0.138, 0.150'}, vPieza.y + (n3(vPieza * 11.0) - 0.5) * 0.010);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.36, 0.23) * (0.85 + 0.3 * n3(vPieza * 60.0)), crudo);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor + 0.10 * tono, 0.92, crudo);');
  };
  m.customProgramCacheKey = () => (plato ? 'plato' : 'taza');
  return m;
}

export function crearModelo(espuma) {
  const taza = new THREE.Group();
  const ceramica = materialCeramica();

  const cuerpo = new THREE.Mesh(new THREE.LatheGeometry(perfilCuerpo(), 220), ceramica);
  const asa = new THREE.Mesh(geometriaAsa(), ceramica);

  const liquido = new THREE.Mesh(geometriaLiquido(), new THREE.MeshPhysicalMaterial({
    map: espuma,
    roughness: 0.34,
    ior: 1.36,
    side: THREE.DoubleSide,
  }));
  cuerpo.name = 'cuerpo';
  asa.name = 'asa';
  liquido.name = 'liquido';

  const pieza = new THREE.Group();
  pieza.name = 'pieza';
  pieza.position.y = ALTO_PLATO;
  pieza.add(cuerpo, asa, liquido);
  const plato = new THREE.Mesh(new THREE.LatheGeometry(perfilPlato(), 260), materialCeramica(true));
  plato.name = 'plato';
  taza.add(plato, pieza);
  taza.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return taza;
}
