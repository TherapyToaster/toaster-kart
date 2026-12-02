/* Comic / ink helpers: 3-band toon ramp, inverted-hull outlines, toast decal */
(function (G) {
  function THREE() { return window.THREE; }

  /* Sampled from ref/model-ref.png (PIL, 1080x1920):
     steel shadow #706c80, mid #bcb9ca, highlight #f7f5fc
     ink #110517, glass #140a1c, ground #2b1f33, hills #4a3254,
     sky #faa7be / #fbafc3 / #f0c4cf, tombstone #51355f, jacket #f0b41a */
  G.makeToonGradient = function (bands) {
    const list = bands && bands.length ? bands : ["#3a3e46", "#7a8088", "#ffffff"];
    const c = document.createElement("canvas");
    c.width = list.length;
    c.height = 1;
    const ctx = c.getContext("2d");
    list.forEach(function (col, i) { ctx.fillStyle = col; ctx.fillRect(i, 0, 1, 1); });
    const tx = new (THREE().CanvasTexture)(c);
    tx.minFilter = tx.magFilter = THREE().NearestFilter;
    tx.generateMipmaps = false;
    tx.wrapS = tx.wrapT = THREE().ClampToEdgeWrapping;
    tx.needsUpdate = true;
    tx.colorSpace = THREE().SRGBColorSpace;
    return tx;
  };
  let _grad = null;
  G.toonGradient = function () {
    if (_grad) return _grad;
    _grad = G.makeToonGradient(["#3a3e46", "#3a3e46", "#7a8088", "#ffffff"]);
    return _grad;
  };
  G.steelGradient = function () {
    if (G._steelGrad) return G._steelGrad;
    /* 3 flat cel tones sampled from the illustration's stainless */
    G._steelGrad = G.makeToonGradient(["#9a9aa2", "#c8c8ce", "#ececf0"]);
    return G._steelGrad;
  };

  G.makeToastDecalTexture = function () {
    const { c, ctx } = G.makeCanvas(256, 256);
    ctx.clearRect(0, 0, 256, 256);
    /* slice of toast, inked */
    ctx.translate(128, 128);
    ctx.fillStyle = "#2a1a08";
    rounded(ctx, -92, -92, 184, 184, 28);
    ctx.fill();
    ctx.fillStyle = "#e8a84a";
    rounded(ctx, -80, -80, 160, 160, 22);
    ctx.fill();
    ctx.fillStyle = "#f3d08a";
    rounded(ctx, -62, -62, 124, 124, 16);
    ctx.fill();
    /* smile */
    ctx.strokeStyle = "#4a2a10";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 8, 32, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = "#4a2a10";
    ctx.beginPath(); ctx.arc(-22, -10, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(22, -10, 8, 0, Math.PI * 2); ctx.fill();
    const tx = G.texLinear(c);
    tx.premultiplyAlpha = false;
    return tx;
    function rounded(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
  };

  function inkMaterial(width) {
    /* Custom shader — MeshBasic's shader has no normals, so onBeforeCompile can't expand along them. */
    return new (THREE().ShaderMaterial)({
      uniforms: { width: { value: width } },
      vertexShader: [
        "uniform float width;",
        "void main(){",
        "  vec3 pos = position + normal * width;",
        "  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);",
        "}"
      ].join("\n"),
      fragmentShader: "void main(){ gl_FragColor = vec4(0.04, 0.04, 0.045, 1.0); }",
      side: THREE().BackSide,
      fog: false,
      toneMapped: false,
      lights: false,
      depthWrite: true,
    });
  }

  G.applyInk = function (root, thickness) {
    if (!root) return;
    if (G.isReal && G.isReal()) return;
    thickness = thickness == null ? 0.20 : thickness;
    const meshes = [];
    root.traverse(function (m) {
      if (!m.isMesh || m.userData.isOutline || m.userData.noOutline) return;
      const mat = m.material;
      if (mat && mat.transparent && mat.opacity < 0.95) return;
      if (mat && mat.depthWrite === false) return;
      meshes.push(m);
    });
    meshes.forEach(function (m) {
      if (!m.geometry) return;
      const w = (m.userData && m.userData.inkWidth != null) ? m.userData.inkWidth : thickness;
      const o = new (THREE().Mesh)(m.geometry, inkMaterial(w));
      o.userData.isOutline = true;
      o.castShadow = false;
      o.receiveShadow = false;
      o.frustumCulled = false;
      m.add(o);
    });
  };

  G.setInkVisible = function (on) {
    if (!G.scene) return;
    G.scene.traverse(function (m) {
      if (m.userData && m.userData.isOutline) m.visible = !!on;
    });
  };
})(window.TK = window.TK || {});
