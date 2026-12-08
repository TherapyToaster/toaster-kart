/* Realistic post: Unreal-style bloom, SSAO (high tier), vignette/grade, FXAA.
   Scene is rendered linear; ACES + sRGB happen in the composite. */
(function (G) {
  function THREE() { return window.THREE; }

  function makeRT(w, h, withDepth, hdr) {
    const T = THREE();
    const rt = new (T.WebGLRenderTarget)(w, h, {
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      format: T.RGBAFormat,
      type: T.UnsignedByteType,
      depthBuffer: !!withDepth,
      stencilBuffer: false,
    });
    rt.texture.colorSpace = T.SRGBColorSpace;
    if (withDepth) {
      rt.depthTexture = new (T.DepthTexture)(w, h);
      rt.depthTexture.format = T.DepthFormat;
      rt.depthTexture.type = T.UnsignedIntType;
    }
    return rt;
  }

  const VERT = "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position,1.0); }";

  const BRIGHT = [
    "uniform sampler2D tDiffuse; uniform float threshold; uniform float knee; varying vec2 vUv;",
    "float luma(vec3 c){ return dot(c, vec3(0.2126,0.7152,0.0722)); }",
    "void main(){",
    "  vec3 c = texture2D(tDiffuse, vUv).rgb;",
    "  float l = luma(c);",
    "  float soft = clamp(l - threshold + knee, 0.0, 2.0 * knee);",
    "  soft = (soft * soft) / (4.0 * max(knee, 1e-4));",
    "  float contrib = max(soft, l - threshold) / max(l, 1e-4);",
    "  gl_FragColor = vec4(c * contrib, 1.0);",
    "}"
  ].join("\n");

  const BLUR = [
    "uniform sampler2D tDiffuse; uniform vec2 dir; varying vec2 vUv;",
    "void main(){",
    "  vec3 a = texture2D(tDiffuse, vUv - dir * 3.230769).rgb * 0.070270;",
    "  vec3 b = texture2D(tDiffuse, vUv - dir * 1.384615).rgb * 0.316216;",
    "  vec3 c = texture2D(tDiffuse, vUv).rgb * 0.227027;",
    "  vec3 d = texture2D(tDiffuse, vUv + dir * 1.384615).rgb * 0.316216;",
    "  vec3 e = texture2D(tDiffuse, vUv + dir * 3.230769).rgb * 0.070270;",
    "  gl_FragColor = vec4(a+b+c+d+e, 1.0);",
    "}"
  ].join("\n");

  const SSAO = [
    "uniform sampler2D tDepth; uniform vec2 res; uniform float camNear; uniform float camFar; uniform float strength;",
    "varying vec2 vUv;",
    "float linZ(vec2 uv){",
    "  float d = texture2D(tDepth, uv).x;",
    "  return (camNear * camFar) / (camFar - d * (camFar - camNear));",
    "}",
    "void main(){",
    "  float z = linZ(vUv);",
    "  if (z > 420.0) { gl_FragColor = vec4(1.0); return; }",
    "  vec2 px = 1.0 / res;",
    "  /* Grazing planes (roads toward the horizon) have a huge screen-space",
    "     depth gradient; skip AO there so we don't paint false stripes. */",
    "  float gx = abs(linZ(vUv + vec2(px.x, 0.0)) - linZ(vUv - vec2(px.x, 0.0)));",
    "  float gy = abs(linZ(vUv + vec2(0.0, px.y)) - linZ(vUv - vec2(0.0, px.y)));",
    "  float graze = smoothstep(0.35, 1.8, gx + gy);",
    "  if (graze > 0.97) { gl_FragColor = vec4(1.0); return; }",
    "  float occ = 0.0; float wsum = 0.0;",
    "  float hash = fract(sin(dot(vUv * res, vec2(12.9898, 78.233))) * 43758.5453);",
    "  for (int i = 0; i < 8; i++){",
    "    float a = float(i) * 2.399963 + hash * 6.28318;",
    "    float r = (1.5 + float(i) * 0.55) * px.x * 18.0;",
    "    vec2 o = vec2(cos(a), sin(a)) * r;",
    "    float s = linZ(vUv + o);",
    "    float diff = z - s;",
    "    float w = 1.0 - smoothstep(0.6, 6.0, abs(diff));",
    "    occ += (diff > 0.18 ? 1.0 : 0.0) * w;",
    "    wsum += w;",
    "  }",
    "  float ao = 1.0 - (occ / max(wsum, 1.0)) * strength;",
    "  ao = mix(ao, 1.0, graze);",
    "  gl_FragColor = vec4(vec3(clamp(ao, 0.35, 1.0)), 1.0);",
    "}"
  ].join("\n");

  const COMP = [
    "uniform sampler2D tDiffuse; uniform sampler2D tBloom; uniform sampler2D tBloom2; uniform sampler2D tAO; uniform float bloomWide;",
    "uniform vec2 res; uniform float bloomAmt; uniform float vignette; uniform float grade;",
    "uniform float exposure; uniform float useAO; uniform float fxaaOn;",
    "varying vec2 vUv;",
    "float luma(vec3 c){ return dot(c, vec3(0.2126,0.7152,0.0722)); }",
    "vec3 fxaa(sampler2D tex, vec2 uv){",
    "  vec2 px = 1.0 / res;",
    "  vec3 rgbNW = texture2D(tex, uv + vec2(-px.x, -px.y)).rgb;",
    "  vec3 rgbNE = texture2D(tex, uv + vec2( px.x, -px.y)).rgb;",
    "  vec3 rgbSW = texture2D(tex, uv + vec2(-px.x,  px.y)).rgb;",
    "  vec3 rgbSE = texture2D(tex, uv + vec2( px.x,  px.y)).rgb;",
    "  vec3 rgbM  = texture2D(tex, uv).rgb;",
    "  float lumaNW=luma(rgbNW), lumaNE=luma(rgbNE), lumaSW=luma(rgbSW), lumaSE=luma(rgbSE), lumaM=luma(rgbM);",
    "  float lumaMin = min(lumaM, min(min(lumaNW,lumaNE), min(lumaSW,lumaSE)));",
    "  float lumaMax = max(lumaM, max(max(lumaNW,lumaNE), max(lumaSW,lumaSE)));",
    "  vec2 dir = vec2(-((lumaNW+lumaNE)-(lumaSW+lumaSE)), ((lumaNW+lumaSW)-(lumaNE+lumaSE)));",
    "  float dirReduce = max((lumaNW+lumaNE+lumaSW+lumaSE)*0.03125, 0.0078125);",
    "  float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);",
    "  dir = clamp(dir * rcp, vec2(-8.0), vec2(8.0)) * px;",
    "  vec3 rgbA = 0.5 * (texture2D(tex, uv+dir*(1.0/3.0-0.5)).rgb + texture2D(tex, uv+dir*(2.0/3.0-0.5)).rgb);",
    "  vec3 rgbB = rgbA * 0.5 + 0.25 * (texture2D(tex, uv+dir*-0.5).rgb + texture2D(tex, uv+dir*0.5).rgb);",
    "  float lumaB = luma(rgbB);",
    "  return (lumaB < lumaMin || lumaB > lumaMax) ? rgbA : rgbB;",
    "}",
    "void main(){",
    "  vec3 col = (fxaaOn > 0.5) ? fxaa(tDiffuse, vUv) : texture2D(tDiffuse, vUv).rgb;",
    "  /* TKS3: wide + tight bloom (high tier mixes both mips). */",
    "  vec3 bloom = texture2D(tBloom, vUv).rgb;",
    "  if (bloomWide > 0.5) bloom = bloom * 0.45 + texture2D(tBloom2, vUv).rgb * 0.6;",
    "  col += bloom * bloomAmt;",
    "  if (useAO > 0.5) {",
    "    /* 5-tap cross blur on the half-res AO so its 8-sample noise never shows as grain. */",
    "    vec2 ap = 2.0 / res;",
    "    float ao = texture2D(tAO, vUv).r * 0.36;",
    "    ao += texture2D(tAO, vUv + vec2(ap.x, ap.y)).r * 0.16;",
    "    ao += texture2D(tAO, vUv + vec2(-ap.x, ap.y)).r * 0.16;",
    "    ao += texture2D(tAO, vUv + vec2(ap.x, -ap.y)).r * 0.16;",
    "    ao += texture2D(tAO, vUv + vec2(-ap.x, -ap.y)).r * 0.16;",
    "    col *= mix(1.0, ao, 0.7);",
    "  }",
    "  col *= exposure;",
    "  /* TKS3: neutral grade. The old warm multiply turned the stainless gold.",
    "     Gentle S-curve, +4% saturation, a hair of cool in the shadows only. */",
    "  col = mix(col, col * col * (3.0 - 2.0 * col), 0.10 * grade);",
    "  float g = dot(col, vec3(0.2126,0.7152,0.0722));",
    "  col = mix(vec3(g), col, 1.04);",
    "  col += (1.0 - smoothstep(0.0, 0.35, g)) * vec3(-0.004, 0.0, 0.008) * grade;",
    "  float bx = mod(floor(gl_FragCoord.x), 4.0), by = mod(floor(gl_FragCoord.y), 4.0);",
    "  float biv = bx + by * 4.0;",
    "  float bay = 0.0;",
    "  if (biv==0.0) bay=0.0; else if (biv==1.0) bay=8.0; else if (biv==2.0) bay=2.0; else if (biv==3.0) bay=10.0;",
    "  else if (biv==4.0) bay=12.0; else if (biv==5.0) bay=4.0; else if (biv==6.0) bay=14.0; else if (biv==7.0) bay=6.0;",
    "  else if (biv==8.0) bay=3.0; else if (biv==9.0) bay=11.0; else if (biv==10.0) bay=1.0; else if (biv==11.0) bay=9.0;",
    "  else if (biv==12.0) bay=15.0; else if (biv==13.0) bay=7.0; else if (biv==14.0) bay=13.0; else bay=5.0;",
    "  col += (bay / 16.0 - 0.5) / 255.0 * 1.6;",
    "  float v = 1.0 - vignette * smoothstep(0.45, 1.15, length((vUv - 0.5) * vec2(1.2, 1.0)));",
    "  col *= v;",
    "  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);",
    "}"
  ].join("\n");

  function makeQuad(shader, uniforms) {
    const T = THREE();
    return new (T.Mesh)(
      new (T.PlaneGeometry)(2, 2),
      new (T.ShaderMaterial)({
        uniforms: uniforms,
        vertexShader: VERT,
        fragmentShader: shader,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      })
    );
  }

  G.initRealPost = function (renderer) {
    const T = THREE();
    const w = renderer.domElement.width || 1280;
    const h = renderer.domElement.height || 720;
    const high = G.quality !== "low";
    const sceneRT = makeRT(w, h, true, true);
    const aw = Math.max(1, w >> 1), ah = Math.max(1, h >> 1);
    const brightRT = makeRT(aw, ah, false, true);
    const blurART = makeRT(aw, ah, false, true);
    const blurBRT = makeRT(Math.max(1, aw >> 1), Math.max(1, ah >> 1), false, true);
    /* TKS3: ping-pong partner for the quarter-res blur (it used to read and write blurBRT in one pass). */
    const blurCRT = makeRT(Math.max(1, aw >> 1), Math.max(1, ah >> 1), false, true);
    const aoRT = makeRT(aw, ah, false, false);
    const sc = new (T.Scene)();
    const cam = new (T.OrthographicCamera)(-1, 1, 1, -1, 0, 1);
    const brightU = { tDiffuse: { value: null }, threshold: { value: 0.85 }, knee: { value: 0.4 } };
    const blurU = { tDiffuse: { value: null }, dir: { value: new (T.Vector2)(0, 0) } };
    const aoU = {
      tDepth: { value: null }, res: { value: new (T.Vector2)(aw, ah) },
      camNear: { value: 0.8 }, camFar: { value: 4200 }, strength: { value: 0.20 },
    };
    const compU = {
      tDiffuse: { value: null }, tBloom: { value: null }, tBloom2: { value: null }, tAO: { value: null }, bloomWide: { value: 0 },
      res: { value: new (T.Vector2)(w, h) }, bloomAmt: { value: 0.7 },
      vignette: { value: 0.32 }, grade: { value: 1 }, exposure: { value: 1.05 },
      useAO: { value: 0 }, fxaaOn: { value: 1 },
    };
    const qBright = makeQuad(BRIGHT, brightU);
    const qBlur = makeQuad(BLUR, blurU);
    const qAO = makeQuad(SSAO, aoU);
    const qComp = makeQuad(COMP, compU);
    sc.add(qComp);
    G._realPost = {
      renderer, sceneRT, brightRT, blurART, blurBRT, blurCRT, aoRT,
      sc, cam, qBright, qBlur, qAO, qComp,
      brightU, blurU, aoU, compU, w, h, aw, ah,
    };
  };

  function resizeReal(P, w, h) {
    if (P.w === w && P.h === h) return;
    P.sceneRT.setSize(w, h);
    if (P.sceneRT.depthTexture) {
      P.sceneRT.depthTexture.image.width = w;
      P.sceneRT.depthTexture.image.height = h;
      P.sceneRT.depthTexture.needsUpdate = true;
    }
    const aw = Math.max(1, w >> 1), ah = Math.max(1, h >> 1);
    P.brightRT.setSize(aw, ah);
    P.blurART.setSize(aw, ah);
    P.blurBRT.setSize(Math.max(1, aw >> 1), Math.max(1, ah >> 1));
    P.blurCRT.setSize(Math.max(1, aw >> 1), Math.max(1, ah >> 1));
    P.aoRT.setSize(aw, ah);
    P.compU.res.value.set(w, h);
    P.aoU.res.value.set(aw, ah);
    P.w = w; P.h = h; P.aw = aw; P.ah = ah;
  }

  G.renderRealPost = function (renderer, scene, camera) {
    let P = G._realPost;
    if (!P) {
      G.initRealPost(renderer);
      P = G._realPost;
    }
    if (!P || !renderer || !scene || !camera) {
      if (renderer) renderer.render(scene, camera);
      return;
    }
    const w = renderer.domElement.width || 1280;
    const h = renderer.domElement.height || 720;
    resizeReal(P, w, h);
    const low = G.quality === "low";
    const prevTM = renderer.toneMapping;
    const prevCS = renderer.outputColorSpace;
    renderer.toneMapping = THREE().ACESFilmicToneMapping;
    renderer.toneMappingExposure = (G.renderer && G.renderer.toneMappingExposure) || 0.95;
    renderer.outputColorSpace = THREE().SRGBColorSpace;
    renderer.setRenderTarget(P.sceneRT);
    renderer.render(scene, camera);

    /* Bright extract + separable bloom (high: two mip sizes; low: one small blur). */
    P.brightU.tDiffuse.value = P.sceneRT.texture;
    P.brightU.threshold.value = (G.timeOfDay === "night") ? 0.62 : (G.timeOfDay === "dusk" ? 0.78 : 0.90);
    renderer.setRenderTarget(P.brightRT);
    P.sc.remove(P.qComp);
    P.sc.add(P.qBright);
    renderer.render(P.sc, P.cam);
    P.sc.remove(P.qBright);

    P.sc.add(P.qBlur);
    const pxA = 1 / Math.max(P.aw, 1), pyA = 1 / Math.max(P.ah, 1);
    P.blurU.tDiffuse.value = P.brightRT.texture;
    P.blurU.dir.value.set(pxA, 0);
    renderer.setRenderTarget(P.blurART);
    renderer.render(P.sc, P.cam);
    P.blurU.tDiffuse.value = P.blurART.texture;
    P.blurU.dir.value.set(0, pyA);
    renderer.setRenderTarget(P.brightRT);
    renderer.render(P.sc, P.cam);
    if (!low) {
      const pxB = 1 / Math.max(P.aw >> 1, 1), pyB = 1 / Math.max(P.ah >> 1, 1);
      P.blurU.tDiffuse.value = P.brightRT.texture;
      P.blurU.dir.value.set(pxB * 1.5, 0);
      renderer.setRenderTarget(P.blurCRT);
      renderer.render(P.sc, P.cam);
      P.blurU.tDiffuse.value = P.blurCRT.texture;
      P.blurU.dir.value.set(0, pyB * 1.5);
      renderer.setRenderTarget(P.blurBRT);
      renderer.render(P.sc, P.cam);
    }
    P.sc.remove(P.qBlur);

    let useAO = 0;
    if (!low) {
      P.aoU.tDepth.value = P.sceneRT.depthTexture;
      P.aoU.camNear.value = camera.near || 0.8;
      P.aoU.camFar.value = camera.far || 4200;
      P.sc.add(P.qAO);
      renderer.setRenderTarget(P.aoRT);
      renderer.render(P.sc, P.cam);
      P.sc.remove(P.qAO);
      useAO = 1;
    }

    const pl = G.field && G.field.player;
    const boostGlow = (pl && pl.boostT > 0) ? (pl.boostKind === "lightbar" ? 0.7 : 0.5) : 0.32;
    P.compU.tDiffuse.value = P.sceneRT.texture;
    P.compU.tBloom.value = P.brightRT.texture;
    P.compU.tBloom2.value = low ? P.brightRT.texture : P.blurBRT.texture;
    P.compU.bloomWide.value = low ? 0 : 1;
    P.compU.tAO.value = P.aoRT.texture;
    P.compU.bloomAmt.value = boostGlow * (G.timeOfDay === "night" ? 1.15 : 1.0);
    P.compU.vignette.value = 0.30;
    P.compU.grade.value = 1;
    P.compU.exposure.value = Math.min(1.0, (G.renderer && G.renderer.toneMappingExposure) || 1.0);
    P.compU.useAO.value = useAO;
    P.compU.fxaaOn.value = 1;
    P.sc.add(P.qComp);
    renderer.outputColorSpace = THREE().LinearSRGBColorSpace;
    renderer.setRenderTarget(null);
    renderer.render(P.sc, P.cam);
    renderer.toneMapping = prevTM;
    renderer.outputColorSpace = prevCS;
  };

  const _init = G.initPost;
  const _render = G.renderPost;
  G.initPost = function (renderer) {
    if (_init) _init(renderer);
    if (G.isReal && G.isReal()) G.initRealPost(renderer);
  };
  G.renderPost = function (renderer, scene, camera) {
    if (G.isReal && G.isReal()) return G.renderRealPost(renderer, scene, camera);
    if (_render) return _render(renderer, scene, camera);
    if (renderer) renderer.render(scene, camera);
  };
})(window.TK = window.TK || {});
