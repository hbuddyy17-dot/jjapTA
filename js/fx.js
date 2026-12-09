'use strict';
// fx.js — "언리얼 느낌" 화면
//  · 하늘빛 반사(IBL): 지금 하늘·해 위치로 환경맵을 만들어 유리 빌딩·자동차·젖은 도로·바다에 비침 (보통 이상)
//  · 해·달 빛무리, 블룸(밝은 곳 번짐: 가로등·네온·창문·브레이크등), 색보정·비네트·미세 노이즈 (고화질)
//  · 자동차 클리어코트 도장 (보통 이상)
// G.set.q: 0 가볍게 · 1 보통 · 2 고화질

const SKY_NOW = { top: '#3a7bd5', bot: '#cfe6ff', nf: 0, el: 1, v: 0, hemi: undefined };
const FX = { pmrem: null, envRT: null, envV: -1, envDir: new T.Vector3(), envT: -9, composer: null, bloom: null, grade: null, fps: [], fpsT: 0, warned: false };

// ===== 환경맵 (하늘 + 해 + 땅빛) =====
const ENV_C = cv(128, 64, () => {}), ENV_G = ENV_C.getContext('2d'), ENV_T = new T.CanvasTexture(ENV_C);
ENV_T.encoding = T.sRGBEncoding; ENV_T.mapping = T.EquirectangularReflectionMapping;
function drawEnv(dir) {
  const g = ENV_G, W = 128, H = 64, hz = H / 2;
  let q = g.createLinearGradient(0, 0, 0, hz); q.addColorStop(0, SKY_NOW.top); q.addColorStop(1, SKY_NOW.bot);
  g.fillStyle = q; g.fillRect(0, 0, W, hz);
  // 땅 쪽: 도시 바닥(아스팔트·건물)이 반사되는 어두운 색 + 지평선 안개
  const night = SKY_NOW.nf;
  q = g.createLinearGradient(0, hz, 0, H); q.addColorStop(0, SKY_NOW.bot); q.addColorStop(.25, night > .5 ? '#15161c' : '#5a5650'); q.addColorStop(1, night > .5 ? '#0b0c10' : '#3a3936');
  g.fillStyle = q; g.fillRect(0, hz, W, H - hz);
  // 해 (세 번 감싸 그려서 경계에서도 이어짐)
  if (SKY_NOW.el > -.08) {
    const u = (Math.atan2(dir.z, dir.x) / TAU + .5) * W, v = (.5 - Math.asin(clamp(dir.y, -1, 1)) / Math.PI) * H, k = clamp(SKY_NOW.el * 3 + .3, 0, 1);
    for (const o of [-W, 0, W]) {
      const r = g.createRadialGradient(u + o, v, 0, u + o, v, 22);
      r.addColorStop(0, `rgba(255,246,225,${k})`); r.addColorStop(.12, `rgba(255,214,150,${.75 * k})`); r.addColorStop(1, 'rgba(255,190,120,0)');
      g.fillStyle = r; g.fillRect(u + o - 22, v - 22, 44, 44);
    }
  }
  ENV_T.needsUpdate = true;
}
function regenEnv(dir) {
  if (!FX.pmrem) { FX.pmrem = new T.PMREMGenerator(ren); FX.pmrem.compileEquirectangularShader(); }
  drawEnv(dir);
  const rt = FX.pmrem.fromEquirectangular(ENV_T);
  if (FX.envRT) FX.envRT.dispose();
  FX.envRT = rt; sc.environment = rt.texture;
}

// ===== 해·달 =====
const glowTex = (inner, outer) => new T.CanvasTexture(cv(128, 128, (g, w, h) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, inner); r.addColorStop(.08, inner); r.addColorStop(.2, outer); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h);
}));
const SUN_S = new T.Sprite(new T.SpriteMaterial({ map: glowTex('rgba(255,250,235,1)', 'rgba(255,200,130,.35)'), blending: T.AdditiveBlending, depthWrite: false, fog: false, transparent: true, toneMapped: false }));
const MOON_S = new T.Sprite(new T.SpriteMaterial({ map: glowTex('rgba(235,240,255,1)', 'rgba(150,170,230,.18)'), blending: T.AdditiveBlending, depthWrite: false, fog: false, transparent: true, toneMapped: false }));
SUN_S.renderOrder = MOON_S.renderOrder = -1; SUN_S.userData.dyn = MOON_S.userData.dyn = 1; sc.add(SUN_S, MOON_S);

// ===== 후처리 (블룸 + 색보정) =====
const GRADE = {
  uniforms: { tDiffuse: { value: null }, sat: { value: 1.08 }, con: { value: 1.06 }, vig: { value: .32 }, tint: { value: new T.Color(1, 1, 1) }, time: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float sat, con, vig, time; uniform vec3 tint; varying vec2 vUv;
    vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, sat) * tint;
      c = toSRGB(clamp(c, 0.0, 1.0));
      c = clamp((c - 0.5) * con + 0.5, 0.0, 1.0);
      vec2 d = vUv - 0.5; c *= 1.0 - vig * dot(d, d) * 1.8;
      c += (fract(sin(dot(vUv * 913.7 + time, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
      gl_FragColor = vec4(c, 1.0);
    }`,
};
function makeComposer() {
  if (!THREE.EffectComposer) return null;
  const gl2 = ren.capabilities.isWebGL2, ext = ren.extensions;
  const half = gl2 && (ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float'));
  const pr = ren.getPixelRatio(), w = innerWidth * pr, h = innerHeight * pr;
  const pars = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, type: half ? T.HalfFloatType : T.UnsignedByteType };
  const rt = gl2 && T.WebGLMultisampleRenderTarget ? new T.WebGLMultisampleRenderTarget(w, h, pars) : new T.WebGLRenderTarget(w, h, pars);
  if (rt.samples !== undefined) rt.samples = pr >= 2 ? 2 : 4;   // 레티나 화면은 이미 촘촘해서 2배면 충분
  const c = new THREE.EffectComposer(ren, rt);
  c.addPass(new THREE.RenderPass(sc, cam));
  FX.bloom = new THREE.UnrealBloomPass(new T.Vector2(innerWidth, innerHeight), .45, .55, .86); c.addPass(FX.bloom);
  const bs = FX.bloom.setSize.bind(FX.bloom); FX.bloom.setSize = (w, h) => bs(Math.max(64, w / 2), Math.max(64, h / 2));   // 번짐은 1/4 해상도로 (흐린 효과라 티 안 남)
  FX.grade = new THREE.ShaderPass(GRADE); c.addPass(FX.grade);
  return c;
}
function fxResize() { if (FX.composer) { FX.composer.setPixelRatio(ren.getPixelRatio()); FX.composer.setSize(innerWidth, innerHeight); } }

// 보통 이상에서 자동차 도장에 클리어코트, 유리 빌딩은 더 매끈하게
function fxMaterials(q) {
  for (const m of PAINT) { m.clearcoat = q ? 1 : 0; m.clearcoatRoughness = .08; m.needsUpdate = true; }
}
const PAINT = [];
function paint(color, o) { const m = new T.MeshPhysicalMaterial(Object.assign({ color, metalness: .45, roughness: .32, clearcoat: 1, clearcoatRoughness: .08 }, o)); PAINT.push(m); return m; }

// 매 프레임
function fxUpdate(dt) {
  const q = G.set.q, dir = FX.envDir;
  if (typeof SUN_L !== 'undefined' && SUN_L.lengthSq()) dir.copy(SUN_L).normalize();
  // 하늘빛 반사
  if (q >= 1) {
    const t = performance.now() / 1000;
    if ((SKY_NOW.v !== FX.envV || !FX.envRT) && t - FX.envT > 1.5) { FX.envV = SKY_NOW.v; FX.envT = t; regenEnv(dir); }
    hemi.intensity = (SKY_NOW.hemi ?? hemi.intensity) * lerp(.32, .5, SKY_NOW.nf);  // 환경맵이 주변광을 대신함 (낮엔 그림자가 더 깊게)
  } else { if (sc.environment) sc.environment = null; if (SKY_NOW.hemi !== undefined) hemi.intensity = SKY_NOW.hemi; }
  // 고화질: 조금 낮춘 노출 + 대비·채도로 묵직한 색
  if (SKY_NOW.exp) ren.toneMappingExposure = SKY_NOW.exp * (q === 2 ? lerp(.88, .95, SKY_NOW.nf) : 1);
  // 해·달
  const nf = SKY_NOW.nf, el = SKY_NOW.el;
  SUN_S.visible = q >= 1 && el > -.06 && G.rain < .6;
  if (SUN_S.visible) {
    SUN_S.position.copy(cam.position).addScaledVector(dir, 600); SUN_S.scale.setScalar(150);
    SUN_S.material.color.setRGB(1.6, lerp(1.0, 1.4, clamp(el * 2, 0, 1)), lerp(.7, 1.2, clamp(el * 2, 0, 1))).multiplyScalar(1 - G.rain * .8);
  }
  MOON_S.visible = q >= 1 && nf > .3 && G.rain < .6;
  if (MOON_S.visible) { MOON_S.position.copy(cam.position).addScaledVector(dir, -600).setY(cam.position.y + 260); MOON_S.scale.setScalar(70); MOON_S.material.color.setScalar(nf * 1.1); }
  // 후처리
  if (q === 2) {
    if (!FX.composer) { FX.composer = makeComposer(); fxResize(); }
    if (FX.bloom) { FX.bloom.threshold = lerp(.95, .6, nf); FX.bloom.strength = lerp(.22, .85, nf) + G.rain * .1; FX.bloom.radius = lerp(.4, .7, nf); }
    if (FX.grade) {
      const u = FX.grade.uniforms; u.time.value = (u.time.value + dt * 60) % 1000;
      const gold = clamp(1 - Math.abs(el - .12) * 5, 0, 1) * (1 - nf);   // 해 질 녘·해 뜰 녘 황금빛
      u.tint.value.setRGB(1 + gold * .06 - nf * .04, 1 + gold * .01, 1 - gold * .07 + nf * .06);
      u.sat.value = lerp(1.14, .95, nf) - G.rain * .12; u.con.value = lerp(1.1, 1.04, nf); u.vig.value = lerp(.3, .42, nf);
    }
  }
  // 버벅이면 고화질 자동 끄기 (게임 시작 후 8초 평균)
  if (G.started && q === 2 && !FX.warned) {
    FX.fps.push(dt); FX.fpsT += dt;
    if (FX.fpsT > 8) {
      const avg = FX.fps.length / FX.fpsT; FX.fps = []; FX.fpsT = 0;
      if (avg < 30) { FX.warned = true; G.set.q = 1; applyQuality(); toast('화면이 버벅여서 고화질 효과를 껐어요 (폰 → 설정 → 그래픽에서 다시 켤 수 있어요)'); }
      else FX.warned = true;
    }
  }
}
function fxRender(dt) {
  if (G.set.q === 2 && FX.composer) FX.composer.render(dt); else ren.render(sc, cam);
}
