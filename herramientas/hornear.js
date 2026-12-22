// Calcula la luz difusa de la taza y la guarda en texturas vistas desde arriba (y desde abajo,
// para la pared exterior). Suma cientos de pasadas con luces apenas distintas: ventana y cielo.
// Se corre una sola vez, al cambiar el modelo; el sitio solo usa las imágenes resultantes.
// Con dibujo: 'gis', 'auto' o 'vasija' calcula solo la espuma de ese proyecto.
import * as THREE from 'three';
import { crearEspuma } from './espuma.js';
import { crearModelo } from '../js/taza/modelo.js';
import { MEDIDAS, VENTANA } from '../js/taza/medidas.js';

const halton = (i, base) => {
  let f = 1, r = 0;
  while (i > 0) { f /= base; r += f * (i % base); i = Math.floor(i / base); }
  return r;
};

export async function hornear({ lado = 2048, muestras = 256, dibujo = 'codigo', guardar } = {}) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, preserveDrawingBuffer: true });
  renderer.getContext().getExtension('EXT_color_buffer_float');
  renderer.getContext().getExtension('EXT_float_blend');
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setSize(lado, lado, false);

  const escena = new THREE.Scene();
  const modelo = crearModelo(crearEspuma(renderer, 3072, dibujo));
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ color: '#000' }));
  piso.rotation.x = -Math.PI / 2;
  piso.receiveShadow = true;
  piso.name = 'piso';
  escena.add(modelo, piso);
  const mallas = [];
  escena.traverse((o) => { if (o.isMesh) { mallas.push(o); o.material = o.material.clone(); if (o.material.type === 'MeshPhysicalMaterial') { o.material.specularIntensity = 0; } } });
  // clone() no copia onBeforeCompile en todas las versiones: se toma del original.
  const original = {};
  crearModelo(null).traverse((o) => { if (o.isMesh) original[o.name] = o.material; });
  for (const m of mallas) if (original[m.name] && m.name !== 'liquido') {
    m.material.onBeforeCompile = original[m.name].onBeforeCompile;
    m.material.customProgramCacheKey = original[m.name].customProgramCacheKey;
  }

  const luz = new THREE.DirectionalLight('#fff', 1);
  luz.castShadow = true;
  luz.shadow.mapSize.set(2048, 2048);
  Object.assign(luz.shadow.camera, { left: -2.7, right: 2.7, top: 2.7, bottom: -2.7, near: 1, far: 16 });
  luz.shadow.bias = -0.0006;
  luz.shadow.normalBias = 0.012;
  luz.target.position.set(0, 0.4, 0);
  const rebote = new THREE.HemisphereLight('#fff3e2', '#e6d3b8', 0.55);
  escena.add(luz, luz.target, rebote);

  const dirVentana = new THREE.Vector3(...VENTANA).normalize();
  const lateral = new THREE.Vector3().crossVectors(dirVentana, new THREE.Vector3(0, 1, 0)).normalize();
  const vertical = new THREE.Vector3().crossVectors(lateral, dirVentana).normalize();
  const dir = new THREE.Vector3();
  const iluminar = (i) => {
    const k = (i >> 1) + 1, u = halton(k, 2), v = halton(k, 3);
    if (i % 2 === 0) {
      dir.copy(dirVentana).addScaledVector(lateral, (u - 0.5) * 0.5).addScaledVector(vertical, (v - 0.5) * 0.5).normalize();
      luz.color.set('#ffedd3');
      luz.intensity = 5.6;
      piso.material.opacity = 0.75;
    } else {
      const r = Math.sqrt(u) * 0.97, a = v * Math.PI * 2;
      dir.set(Math.cos(a) * r, Math.sqrt(1 - r * r), Math.sin(a) * r);
      luz.color.set('#f6f2ee');
      luz.intensity = 2.9 / Math.max(dir.y, 0.35);
      piso.material.opacity = 1;
    }
    luz.position.copy(luz.target.position).addScaledVector(dir, 8);
  };

  const camara = (mitad, abajo) => {
    const c = new THREE.OrthographicCamera(-mitad, mitad, mitad, -mitad, 0.1, 30);
    c.up.set(0, 0, -1);
    c.position.set(0, abajo ? -10 : 10, 0);
    c.lookAt(0, 0, 0);
    return c;
  };
  const vertice = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const sumar = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, peso: { value: 1 / muestras } }, vertexShader: vertice,
    fragmentShader: 'varying vec2 vUv; uniform sampler2D t; uniform float peso; void main() { gl_FragColor = texture2D(t, vUv) * peso; }',
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, transparent: true,
  });
  const revelar = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, sombra: { value: false }, espejo: { value: false } }, vertexShader: vertice,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform sampler2D t; uniform bool sombra, espejo;
      void main() {
        vec2 uv = espejo ? vec2(1.0 - vUv.x, vUv.y) : vUv;
        vec4 c = texture2D(t, uv);
        if (sombra) { gl_FragColor = vec4(vec3(sqrt(clamp(c.a, 0.0, 1.0))), 1.0); return; } // raíz: más precisión en lo tenue
        // Extiende los bordes hacia afuera para que no se oscurezcan al reducir la textura.
        for (int k = 1; k <= 40 && c.a < 0.98; k++) for (int j = 0; j < 16; j++) {
          float a = float(j) * 0.3926991;
          vec4 v = texture2D(t, uv + vec2(cos(a), sin(a)) * float(k) * 1.5 / ${lado}.0);
          if (v.a > c.a) c = v;
        }
        vec3 x = c.a > 0.0 ? c.rgb / c.a : vec3(0.35, 0.4, 0.3);
        x = mix(clamp((x * (2.2 * x + 0.10)) / (x * (2.05 * x + 0.62) + 0.13), 0.0, 1.0), 1.0 - exp(-1.35 * x), 0.5);
        gl_FragColor = vec4(mix(x * 12.92, 1.055 * pow(max(x, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, x)), 1.0);
      }`,
    blending: THREE.NoBlending, depthTest: false, depthWrite: false,
  });
  const pantalla = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  pantalla.frustumCulled = false;
  const fija = new THREE.Camera();
  const opciones = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };

  const capas = [
    { nombre: 'luz-plato', ve: ['plato'], mitad: MEDIDAS.plato },
    { nombre: 'luz-taza', ve: ['cuerpo', 'asa'], mitad: MEDIDAS.taza },
    { nombre: 'luz-pared', ve: ['cuerpo', 'asa'], mitad: MEDIDAS.taza, abajo: true, lado: 1024 },
    { nombre: 'luz-liquido', ve: ['liquido'], mitad: MEDIDAS.liquido },
    { nombre: 'luz-mesa', ve: ['piso'], mitad: MEDIDAS.mesa, lado: 1024 },
  ].filter((c) => dibujo === 'codigo' || c.nombre === 'luz-liquido');
  const salida = {};
  for (const c of capas) {
    const n = c.lado ?? lado, cam = camara(c.mitad, c.abajo);
    const pasada = new THREE.WebGLRenderTarget(n, n, { ...opciones, type: THREE.HalfFloatType });
    const suma = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.FloatType, depthBuffer: false });
    for (const m of mallas) m.material.colorWrite = m.material.depthWrite = c.ve.includes(m.name);
    renderer.setRenderTarget(suma); renderer.clear();
    sumar.uniforms.t.value = pasada.texture;
    for (let i = 0; i < muestras; i++) {
      iluminar(i);
      cam.setViewOffset(n, n, halton(i + 1, 5) - 0.5, halton(i + 1, 7) - 0.5, n, n);
      renderer.autoClear = true;
      renderer.setRenderTarget(pasada); renderer.render(escena, cam);
      renderer.autoClear = false;
      pantalla.material = sumar;
      renderer.setRenderTarget(suma); renderer.render(pantalla, fija);
      if (i % 16 === 15) await new Promise((r) => setTimeout(r));
    }
    renderer.autoClear = true;
    renderer.setSize(n, n, false);
    revelar.uniforms.t.value = suma.texture;
    revelar.uniforms.sombra.value = c.nombre === 'luz-mesa';
    revelar.uniforms.espejo.value = !!c.abajo;
    pantalla.material = revelar;
    renderer.setRenderTarget(null); renderer.render(pantalla, fija);
    const blob = await new Promise((r) => renderer.domElement.toBlob(r, 'image/webp', 0.93));
    if (guardar) await guardar(c.nombre + (dibujo === 'codigo' ? '' : `-${dibujo}`) + '.webp', blob);
    salida[c.nombre] = blob.size;
    pasada.dispose(); suma.dispose();
  }
  renderer.dispose();
  return salida;
}
