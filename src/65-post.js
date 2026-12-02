/* Cartoon cel composite: bold navy depth outlines, clean grade, subtle event glitch. Q-low skips it. */
(function (G) {
  function THREE() { return window.THREE; }
  G.quality = G.quality || "high";

  const COMP = [
    "uniform sampler2D tDiffuse;",
    "uniform sampler2D tDepth;",
    "uniform vec2 res;",
    "uniform float glitch;",
    "uniform float time;",
    "uniform float poster;",
    "uniform float inkAmt;",
    "uniform float camNear;",
    "uniform float camFar;",
    "uniform float inkPx;",
    "uniform float bloomAmt;",
    "varying vec2 vUv;",
    "float luma(vec3 c){ return dot(c, vec3(0.299,0.587,0.114)); }",
    /* 1/viewZ is affine across a plane in screen space, so its Laplacian is
       zero on flat faces and spikes at silhouettes and creases. */
    "float invZ(vec2 uv){",
    "  float d = texture2D(tDepth, uv).x;",
    "  float z = (camNear * camFar) / (camFar - d * (camFar - camNear));",
    "  return 1.0 / z;",
    "}",
    "float edgeAt(vec2 uv, vec2 o){",
    "  float c = invZ(uv);",
    "  float l = invZ(uv - vec2(o.x,0.0)), r = invZ(uv + vec2(o.x,0.0));",
    "  float u = invZ(uv + vec2(0.0,o.y)), dn = invZ(uv - vec2(0.0,o.y));",
    "  float a = invZ(uv + o), b = invZ(uv - o);",
    "  float e = invZ(uv + vec2(o.x,-o.y)), f = invZ(uv + vec2(-o.x,o.y));",
    "  float lap = max(max(abs(l + r - 2.0*c), abs(u + dn - 2.0*c)), max(abs(a + b - 2.0*c), abs(e + f - 2.0*c)));",
    "  float mx = max(max(max(l,r),max(u,dn)),max(max(a,b),max(e,f)));",
    "  float rel = lap / max(mx, 1e-6);",
    "  return smoothstep(0.07, 0.13, rel);",
    "}",
    "void main(){",
    "  vec2 uv = vUv;",
    "  vec2 fromC = uv - 0.5;",
    "  float gAmt = glitch;",
    /* Short subtle glitch burst on big events only, margins only. */
    "  float edgeMask = max(smoothstep(0.78, 0.95, abs(uv.x - 0.5) * 2.0), smoothstep(0.78, 0.95, abs(uv.y - 0.5) * 2.0));",
    "  if (gAmt > 0.01) {",
    "    float row = floor(uv.y * 18.0 + time * 3.0);",
    "    float band = step(0.9, fract(sin(row * 91.17 + time * 9.0) * 43758.5));",
    "    uv.x += (fract(sin(uv.y * 80.0 + time * 13.0) * 50.0) - 0.5) * 0.012 * gAmt * band * edgeMask;",
    "  }",
    "  float aberr = gAmt * 0.004 * edgeMask;",
    "  vec3 col;",
    "  col.r = texture2D(tDiffuse, uv + fromC * aberr).r;",
    "  col.g = texture2D(tDiffuse, uv).g;",
    "  col.b = texture2D(tDiffuse, uv - fromC * aberr).b;",
    /* Bold uniform outline: sample a ring at inkPx so lines are ~2*inkPx wide. */
    "  vec2 px = inkPx / res;",
    "  float e = max(edgeAt(uv, px), edgeAt(uv, px * 0.5));",
    "  float zc = 1.0 / max(invZ(uv), 1e-6);",
    "  e *= inkAmt * (1.0 - smoothstep(190.0, 480.0, zc));",
    "  vec3 ink = vec3(0.075, 0.090, 0.20);",
    "  col = mix(col, ink, clamp(e, 0.0, 1.0) * 0.97);",
    /* Clean cartoon grade: a bit brighter and more saturated, no grain. */
    "  float l2 = luma(col);",
    "  col = mix(vec3(l2), col, 1.08);",
    "  col *= 1.05;",
    /* Subtle bloom on very bright pixels (lightbar, lamps) — cheap threshold glow. */
    "  float glow = smoothstep(0.88, 1.05, l2);",
    "  col += col * glow * 0.22 * bloomAmt;",
    "  if (poster > 0.01) col = mix(col, col * vec3(1.0, 0.97, 0.88), 0.12 * poster);",
    "  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);",
    "}"
  ].join("\n");

  function makeRT(w, h, withDepth) {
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

  G.initPost = function (renderer) {
    const T = THREE();
    const w = renderer.domElement.width || 1280;
    const h = renderer.domElement.height || 720;
    const rtScene = makeRT(w, h, true);
    const sc = new (T.Scene)();
    const cam = new (T.OrthographicCamera)(-1, 1, 1, -1, 0, 1);
    const geo = new (T.PlaneGeometry)(2, 2);
    const uniforms = {
      tDiffuse: { value: rtScene.texture },
      tDepth: { value: rtScene.depthTexture },
      res: { value: new (T.Vector2)(w, h) },
      glitch: { value: 0 },
      time: { value: 0 },
      poster: { value: 0 },
      inkAmt: { value: 1 },
      camNear: { value: 0.8 },
      camFar: { value: 4200 },
      inkPx: { value: 1.85 },
      bloomAmt: { value: 0.55 },
    };
    const mat = new (T.ShaderMaterial)({
      uniforms: uniforms,
      vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position,1.0); }",
      fragmentShader: COMP,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const quad = new (T.Mesh)(geo, mat);
    sc.add(quad);
    G._post = { renderer, rtScene, sc, cam, quad, uniforms, w, h };
    G.glitchT = 0;
    G.glitchAmp = 0;
    G.caAmount = G.caAmount || 0;
    if (G.loadPosterFonts) G.loadPosterFonts();
  };

  G.pulseGlitch = function (amp, dur) {
    G.glitchAmp = Math.max(G.glitchAmp || 0, amp == null ? 1 : amp);
    G.glitchT = Math.max(G.glitchT || 0, Math.min(0.25, dur == null ? 0.22 : dur));
  };

  G.setQuality = function (q) {
    G.quality = (q === "low") ? "low" : "high";
    if (G.renderer && G.renderer.shadowMap) {
      const sz = G.quality === "high" ? 2048 : 512;
      if (G._sun && G._sun.shadow) G._sun.shadow.mapSize.set(sz, sz);
      if (G._sun && G._sun.shadow.map) {
        G._sun.shadow.map.dispose();
        G._sun.shadow.map = null;
      }
    }
    if (G._setQualityExtras) G._setQualityExtras(G.quality);
  };

  G.renderPost = function (renderer, scene, camera) {
    const P = G._post;
    if (!P || !renderer || !scene || !camera) {
      if (renderer) renderer.render(scene, camera);
      return;
    }
    /* tick glitch decay — dt approximated from clock if present */
    const now = (G.now && G.now()) || (performance.now() / 1000);
    if (P._lastT == null) P._lastT = now;
    let dt = now - P._lastT;
    if (dt < 0 || dt > 0.25) dt = 0.016;
    P._lastT = now;
    if (G.glitchT > 0) {
      G.glitchT -= dt;
      if (G.glitchT <= 0) { G.glitchT = 0; G.glitchAmp = 0; }
    }

    const low = G.quality === "low";
    if (low) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      return;
    }

    const w = renderer.domElement.width || 1280;
    const h = renderer.domElement.height || 720;
    if (P.w !== w || P.h !== h) {
      P.rtScene.setSize(w, h);
      if (P.rtScene.depthTexture) {
        P.rtScene.depthTexture.image.width = w;
        P.rtScene.depthTexture.image.height = h;
        P.rtScene.depthTexture.needsUpdate = true;
      }
      P.uniforms.res.value.set(w, h);
      P.w = w; P.h = h;
    }

    renderer.setRenderTarget(P.rtScene);
    renderer.render(scene, camera);

    P.uniforms.tDiffuse.value = P.rtScene.texture;
    P.uniforms.tDepth.value = P.rtScene.depthTexture;
    const burst = (G.glitchT > 0) ? G.glitchAmp * Math.min(1, G.glitchT / 0.10) : 0;
    P.uniforms.glitch.value = burst * 0.6;
    P.uniforms.time.value = now;
    P.uniforms.poster.value = G._posterLook ? 1 : 0;
    P.uniforms.inkAmt.value = G._inkOff ? 0 : 1;
    P.uniforms.camNear.value = camera.near || 0.8;
    P.uniforms.camFar.value = camera.far || 4200;
    P.uniforms.inkPx.value = Math.max(1.2, 1.7 * (h / 720));
    const pl = G.field && G.field.player;
    P.uniforms.bloomAmt.value = (pl && pl.boostT > 0 && pl.boostKind === "lightbar") ? 1.0 : 0.45;


    /* Present without a second sRGB encode — the scene target is already display-referred. */
    const prev = renderer.outputColorSpace;
    renderer.outputColorSpace = THREE().LinearSRGBColorSpace;
    renderer.setRenderTarget(null);
    renderer.render(P.sc, P.cam);
    renderer.outputColorSpace = prev;
  };
})(window.TK = window.TK || {});
