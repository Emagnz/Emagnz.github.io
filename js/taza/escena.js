// Taza en vivo, vista desde arriba. La luz difusa viene calculada en texturas (ver herramientas/);
// acá se suman los reflejos, que cambian con cada inclinación, y el vaivén del líquido.
import * as THREE from 'three';
import { crearModelo, NIVEL_LIQUIDO } from './modelo.js';
import { MEDIDAS } from './medidas.js';

const vertice = /* glsl */ `
  varying vec3 vPieza, vMundo, vNormalPieza, vNormalMundo;
  void main() {
    vPieza = position;
    vNormalPieza = normal;
    vNormalMundo = mat3(modelMatrix) * normal;
    vec4 m = modelMatrix * vec4(position, 1.0);
    vMundo = m.xyz;
    gl_Position = projectionMatrix * viewMatrix * m;
  }`;

const comun = /* glsl */ `
  varying vec3 vPieza, vMundo, vNormalPieza, vNormalMundo;
  uniform sampler2D luz;
  uniform float mitad;
  vec2 plano(vec3 p) { return vec2(p.x, -p.z) / (2.0 * mitad) + 0.5; }
  float caja(vec2 p, vec2 b, float s) {
    vec2 q = smoothstep(-b - s, -b + s, p) * (1.0 - smoothstep(b - s, b + s, p));
    return q.x * q.y;
  }
  // Estudio: una ventana de cuatro paños, un panel suave enfrente y el cielo.
  float estudio(vec3 R, float s) {
    vec3 W = normalize(vec3(0.30, 0.86, -0.42)), U = normalize(cross(vec3(0.0, 0.0, -1.0), W)), V = cross(W, U);
    float c = max(dot(R, W), 1e-3);
    vec2 p = vec2(dot(R, U), dot(R, V)) / c;
    float v = caja(p, vec2(0.17, 0.23), s) * step(0.01, dot(R, W));
    v *= 1.0 - 0.8 * smoothstep(0.016 + s, 0.0, min(abs(p.x), abs(p.y))) * smoothstep(0.09, 0.02, s);
    vec3 W2 = normalize(vec3(-0.75, 0.6, 0.45));
    return v * 9.0 + pow(max(dot(R, W2), 0.0), 9.0) * 1.6 + 0.5 * smoothstep(-0.1, 0.9, R.y);
  }
  float fresnel(float c) { return 0.045 + 0.955 * pow(1.0 - clamp(c, 0.0, 1.0), 5.0); }
  vec3 sumar(vec3 c, float e) { return 1.0 - (1.0 - c) * (1.0 - clamp(vec3(1.0, 0.975, 0.93) * e, 0.0, 1.0)); }
  float grano(vec2 p) { return (fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0; }
`;

const ceramica = /* glsl */ `
  ${comun}
  uniform sampler2D pared;
  uniform bool esPlato;
  uniform vec3 tono;
  uniform float costado;
  uniform vec3 centro;
  void main() {
    vec3 N = normalize(vNormalMundo), V = normalize(cameraPosition - vMundo);
    if (!gl_FrontFacing) N = -N;
    vec2 uv = plano(vPieza);
    vec3 color = texture2D(luz, uv).rgb;
    // De costado la pared exterior queda a plena luz: se conserva su modelado y se recupera el esmalte.
    vec3 afuera = texture2D(pared, uv).rgb;
    float luzPared = dot(afuera, vec3(0.3, 0.5, 0.2));
    float ladoVentana = 0.90 + 0.16 * dot(N, normalize(vec3(-0.8, 0.45, -0.2)));
    vec3 plena = vec3(0.625, 0.675, 0.545) * (0.42 + 0.58 * smoothstep(0.05, 0.42, luzPared)) * ladoVentana;
    afuera = mix(afuera, plena, costado);
    if (!esPlato) color = mix(afuera, color, smoothstep(-0.12, 0.06, vNormalPieza.y));
    color = min(color * tono, 1.0);
    vec3 R = reflect(-V, N);
    float libre = 1.0;
    if (esPlato) {
      // La taza tapa parte de lo que el plato refleja.
      for (int i = 1; i <= 4; i++) {
        float h = float(i) * 0.28;
        vec2 q = (vMundo + R * (h / max(R.y, 0.15)) - centro).xz;
        libre = min(libre, smoothstep(0.66 + 0.09 * float(i), 0.80 + 0.09 * float(i), length(q)));
      }
    }
    float e = estudio(R, 0.035) * 0.8 + estudio(R, 0.22) * 0.2;
    color = sumar(color, e * fresnel(dot(N, V)) * mix(0.34, 1.0, libre));
    gl_FragColor = vec4(color + grano(gl_FragCoord.xy), 1.0);
  }`;

const liquido = /* glsl */ `
  ${comun}
  uniform vec2 vaiven;
  uniform float onda, tiempo;
  void main() {
    vec2 p = vPieza.xz / mitad;
    float r = length(p), suelto = 1.0 - r * r;
    // El centro se corre más que la orilla: la espuma se estira y vuelve.
    vec2 corrido = p - vaiven * suelto * 0.55;
    float fase = r * 17.0 - tiempo * 11.0;
    vec2 radial = r > 0.001 ? p / r : vec2(0.0);
    corrido += radial * sin(fase) * onda * 0.012 * suelto;
    vec3 color = texture2D(luz, vec2(corrido.x, -corrido.y) * 0.5 + 0.5).rgb;
    vec3 N = normalize(vNormalMundo);
    N.xz += p * 0.26 + vaiven * 2.2 + radial * cos(fase) * onda * 0.10;
    N = normalize(N);
    vec3 V = normalize(cameraPosition - vMundo), R = reflect(-V, N);
    float e = estudio(R, 0.13);
    color = sumar(color, e * fresnel(dot(N, V)) * 0.62);
    gl_FragColor = vec4(color + grano(gl_FragCoord.xy), 1.0);
  }`;

// La sombra se separa y se difumina cuando la taza está en el aire.
const mesa = /* glsl */ `
  ${comun}
  uniform float altura, fuerza;
  void main() {
    vec2 uv = plano(vPieza);
    float s = 0.0, radio = 0.002 + altura * 0.075;
    for (int i = 0; i < 24; i++) {
      float a = float(i) * 2.399963, r = sqrt((float(i) + 0.5) / 24.0) * radio;
      s += textureLod(luz, uv + vec2(cos(a), sin(a)) * r, altura * 5.0).r;
    }
    s /= 24.0;
    s *= s;
    s = s * smoothstep(0.02, 0.30, s) * smoothstep(0.42, 0.27, length(uv - 0.5)) * (1.0 - 0.45 * min(altura, 1.0)) * fuerza;
    gl_FragColor = vec4(vec3(0.20, 0.115, 0.06) * s, s);
  }`;

const tope = (a) => 0.05 * Math.tanh(a / 0.05);

async function textura(renderer, nombre) {
  const t = await new THREE.TextureLoader().loadAsync(new URL(`../../img/${nombre}.webp`, import.meta.url).href);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}

// espuma: textura del dibujo; tono: multiplica el color del esmalte.
export async function crearTaza(canvas, { espuma: dibujo = 'luz-liquido', tono: esmalte = [1, 1, 1] } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
  renderer.setClearColor(0x000000, 0);
  const [plato, taza, pared, espuma, sombra] = await Promise.all(
    ['luz-plato', 'luz-taza', 'luz-pared', dibujo, 'luz-mesa'].map((n) => textura(renderer, n)));

  const material = (fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({
    vertexShader: vertice, fragmentShader, side: THREE.DoubleSide,
    uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), ...extra,
  });
  const centro = new THREE.Vector3(), tono = new THREE.Vector3(...esmalte);
  const mTaza = material(ceramica, { luz: taza, pared, mitad: MEDIDAS.taza, esPlato: false, centro, tono, costado: 0 });
  const mPlato = material(ceramica, { luz: plato, pared, mitad: MEDIDAS.plato, esPlato: true, centro, tono, costado: 0 });
  const mLiquido = material(liquido, { luz: espuma, mitad: MEDIDAS.liquido, vaiven: new THREE.Vector2(), onda: 0, tiempo: 0 });
  const mMesa = material(mesa, { luz: sombra, mitad: MEDIDAS.mesa, altura: 0, fuerza: 1 }, { depthWrite: false, depthTest: false, blending: THREE.NoBlending });

  const escena = new THREE.Scene();
  const modelo = crearModelo(null);
  const pieza = modelo.getObjectByName('pieza');
  modelo.getObjectByName('cuerpo').material = modelo.getObjectByName('asa').material = mTaza;
  modelo.getObjectByName('plato').material = mPlato;
  const nivel = modelo.getObjectByName('liquido');
  nivel.material = mLiquido;
  nivel.geometry.translate(0, -NIVEL_LIQUIDO, 0); // gira sobre su propia superficie
  nivel.position.y = NIVEL_LIQUIDO;
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(MEDIDAS.mesa * 2, MEDIDAS.mesa * 2).rotateX(-Math.PI / 2), mMesa);
  piso.renderOrder = -1;
  escena.add(piso, modelo);

  const camara = new THREE.PerspectiveCamera(20, 1, 1, 30);
  const inclinacion = 0.21; // apenas hacia quien mira: deja ver la pared y el asa
  camara.position.set(-0.06, 0.2 + 12.6 * Math.cos(inclinacion), 0.06 + 12.6 * Math.sin(inclinacion));
  camara.lookAt(-0.06, 0.2, 0.06);

  return {
    lienzo: canvas,
    medir(lado) { renderer.setSize(lado, lado, false); },
    cargarEspuma: (nombre) => textura(renderer, nombre),
    vestir(dibujada, color) {
      mLiquido.uniforms.luz.value = dibujada;
      tono.set(...color);
    },
    // e: estado del movimiento (ver js/portada.js y js/proyectos.js).
    // tumbado: 0 = vista desde arriba, negativo = de costado; vuelta: giro sobre su eje; sombra: 0 a 1.
    dibujar(e) {
      modelo.position.set(0, e.altura, 0);
      modelo.rotation.set(e.giroX + (e.tumbado ?? 0), e.vuelta ?? 0, e.giroZ);
      mTaza.uniforms.costado.value = Math.min(1, Math.abs(e.tumbado ?? 0) / 0.8);
      mMesa.uniforms.fuerza.value = e.sombra ?? 1;
      pieza.position.x = e.corrida;
      // El líquido busca quedar horizontal, sin pasar el labio de la taza.
      nivel.rotation.set(tope(e.liquidoY - e.giroX), 0, tope(-e.liquidoX - e.giroZ));
      centro.set(e.corrida, 0, 0);
      piso.position.set(-e.altura * 0.62, 0, e.altura * 0.42);
      mMesa.uniforms.altura.value = e.altura;
      mLiquido.uniforms.vaiven.value.set(e.liquidoX, e.liquidoY);
      mLiquido.uniforms.onda.value = e.onda;
      mLiquido.uniforms.tiempo.value = e.tiempo;
      renderer.render(escena, camara);
    },
  };
}
