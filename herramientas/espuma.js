// Los dibujos de la espuma (</>, logo de G.I.S, auto y vasija), calculados como un líquido claro vertido sobre uno oscuro.
// Devuelve la textura de color.
import * as THREE from 'three';
import { logoGis, ALCANCE } from './logo-gis.js';

const fragmento = /* glsl */ `
  varying vec2 vUv;
  uniform int dibujo;
  uniform sampler2D logo;

  float hash(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 19.19)); }
  float ruido(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 6; i++) { s += a * ruido(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
    return s;
  }
  float unir(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
  }
  // Trazo vertido sobre una curva: x = distancia al borde.
  float trazo(vec2 p, vec2 a, vec2 c, vec2 b, float ancho, float inicio) {
    float d = 1e3;
    vec2 q0 = a;
    for (int i = 1; i <= 28; i++) {
      float t = float(i) / 28.0, s = 1.0 - t;
      vec2 q1 = s * s * a + 2.0 * s * t * c + t * t * b;
      vec2 ba = q1 - q0;
      float h = clamp(dot(p - q0, ba) / dot(ba, ba), 0.0, 1.0);
      float u = (float(i) - 1.0 + h) / 28.0;
      float w = ancho * mix(pow(max(1.0 - u, 0.0), 0.42), 0.38 + 0.62 * sin(3.1416 * u), inicio);
      d = min(d, length(p - q0 - ba * h) - w);
      q0 = q1;
    }
    return d;
  }
  float angulo(vec2 p) { // «<» con el vértice a la izquierda
    vec2 v = vec2(-0.70, 0.0);
    return unir(trazo(p, v, vec2(-0.515, 0.235), vec2(-0.285, 0.435), 0.066, 0.0),
                trazo(p, v, vec2(-0.515, -0.235), vec2(-0.285, -0.435), 0.066, 0.0), 0.03);
  }
  float caja(vec2 p, vec2 c, vec2 b, float r) {
    vec2 q = abs(p - c) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  float disco(vec2 p, vec2 c, float r) { return length(p - c) - r; }
  float auto_(vec2 p) {
    p.y -= 0.02;
    float d = caja(p, vec2(0.0, -0.09), vec2(0.64, 0.155), 0.11);
    float y = p.y - 0.02;
    float cabina = max(max((abs(p.x + 0.03) - 0.43 + 0.62 * y) * 0.85, p.y - 0.36), -p.y) - 0.02;
    d = unir(d, cabina, 0.06);
    float vidrio = max(max((abs(p.x + 0.03) - 0.335 + 0.62 * y) * 0.85, p.y - 0.285), 0.085 - p.y);
    vidrio = max(vidrio, 0.032 - abs(p.x + 0.03)) - 0.012;
    d = max(d, -vidrio);
    vec2 q = vec2(abs(p.x), p.y);
    d = max(d, -disco(q, vec2(0.35, -0.23), 0.185));
    return min(d, disco(q, vec2(0.35, -0.23), 0.135));
  }
  float vasija(vec2 p) {
    vec2 e = (p - vec2(0.0, -0.13)) / vec2(0.45, 0.40);
    float d = (length(e) - 1.0) * 0.40;
    d = unir(d, caja(p, vec2(0.0, 0.30), vec2(0.15, 0.22), 0.03), 0.20);
    d = unir(d, caja(p, vec2(0.0, 0.53), vec2(0.27, 0.045), 0.04), 0.07);
    d = unir(d, caja(p, vec2(0.0, -0.53), vec2(0.22, 0.045), 0.03), 0.08);
    float zig = abs(fract(p.x * 3.6 + 0.5) - 0.5) * 0.36 - 0.09;
    float guarda = (abs(p.y + 0.13 - zig) - 0.030) * 0.62;
    guarda = min(guarda, min(abs(p.y - 0.075) - 0.017, abs(p.y + 0.335) - 0.017));
    return max(d, -guarda);
  }
  float simbolo(vec2 p) {
    if (dibujo == 1) return (texture2D(logo, p * 0.5 + 0.5).r - 0.5) * ${(ALCANCE * 2).toFixed(3)};
    if (dibujo == 2) return auto_(p);
    if (dibujo == 3) return vasija(p);
    float barra = trazo(p, vec2(0.185, 0.56), vec2(0.015, 0.0), vec2(-0.185, -0.58), 0.062, 1.0);
    return min(min(angulo(p), angulo(vec2(-p.x, p.y))), barra);
  }
  vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    vec2 w = vec2(fbm(p * 1.7 + 4.0), fbm(p * 1.7 + 31.0)) - 0.5;
    float d = simbolo(p + w * 0.022);

    // Crema lisa: oscura al centro, dorada hacia la orilla, con vetas largas del vertido.
    vec2 giro = p + 1.1 * (vec2(fbm(p * 1.5 + 12.0), fbm(p * 1.5 + 47.0)) - 0.5);
    float vetas = fbm(vec2(length(giro) * 7.0, dot(giro, vec2(0.8, 0.6)) * 1.6) + 20.0);
    vec3 crema = mix(vec3(0.44, 0.275, 0.175), vec3(0.61, 0.425, 0.285), smoothstep(0.25, 1.0, r + w.y * 0.35));
    crema *= 0.93 + 0.14 * smoothstep(0.3, 0.7, vetas);
    // Líneas que el vertido empuja alrededor del dibujo.
    float onda = 0.5 + 0.5 * cos((d + w.x * 0.05) * 120.0);
    crema = mix(crema, vec3(0.74, 0.56, 0.40), pow(onda, 3.0) * smoothstep(0.13, 0.03, d) * smoothstep(0.012, 0.03, d) * 0.30);
    crema *= 1.0 - 0.22 * smoothstep(0.045, 0.0, d);
    crema = mix(crema, vec3(0.74, 0.57, 0.41), smoothstep(0.93, 0.975, r) * 0.6);
    crema *= 1.0 - 0.45 * smoothstep(0.975, 1.0, r);

    // Leche: marfil, con una veta fina que sigue el contorno.
    vec3 blanco = mix(vec3(0.945, 0.865, 0.745), vec3(0.985, 0.95, 0.89), smoothstep(0.0, -0.045, d));
    float hilo = smoothstep(0.0065, 0.0, abs(d + 0.034 + w.y * 0.02));
    blanco = mix(blanco, vec3(0.84, 0.66, 0.47), hilo * 0.35);
    vec3 color = mix(crema, blanco, smoothstep(0.0055, -0.0055, d));
    color *= 0.985 + 0.03 * ruido(p * 420.0); // microespuma
    gl_FragColor = vec4(lin(color), 1.0);
  }
`;

export const DIBUJOS = ['codigo', 'gis', 'auto', 'vasija'];

export function crearEspuma(renderer, lado = 3072, dibujo = 'codigo') {
  const material = new THREE.ShaderMaterial({
    uniforms: { dibujo: { value: DIBUJOS.indexOf(dibujo) }, logo: { value: dibujo === 'gis' ? logoGis() : null } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: fragmento,
    depthTest: false,
  });
  const plano = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  plano.frustumCulled = false;
  const destino = new THREE.WebGLRenderTarget(lado, lado, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  renderer.setRenderTarget(destino);
  renderer.render(plano, new THREE.Camera());
  renderer.setRenderTarget(null);
  return destino.texture;
}
