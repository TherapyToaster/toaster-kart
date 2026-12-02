/* Shared comic-art toolkit: painted skies, hatched terrain, palettes, particles, HUD ink. */
(function (G) {
  function THREE() { return window.THREE; }

  G.TRACK_PALETTES = {
    graveyard: {
      fog: 0xf0c4cf, fogDensity: 0.00032,
      clear: 0xfaa7be,
      hemiSky: 0xffe8f0, hemiGround: 0x9a7a90,
      amb: 0xffeef4,
      grassTint: 0xffffff,
    },
    suburb: {
      fog: 0xf2c8b4, fogDensity: 0.00038,
      clear: 0xf2b498,
      hemiSky: 0xfff4e8, hemiGround: 0x8a9a88,
      amb: 0xfff6ec,
      grassTint: 0xffffff,
    },
    coast: {
      fog: 0xc8e8ff, fogDensity: 0.00028,
      clear: 0x8fd0ff,
      hemiSky: 0xe8f6ff, hemiGround: 0x8a9a88,
      amb: 0xeef6ff,
      grassTint: 0xffffff,
    },
  };

  /* Clean comic sky: smooth vertical wash, faint full-width streaks, no swirls or seams.
     SphereGeometry: v=0 at +Y (zenith) so y=0 is the top of the sky. The equator (y=H/2) is the horizon. */
  G.makeComicSkyTexture = function (theme) {
    const W = 1024, H = 512;
    const { c, ctx } = G.makeCanvas(W, H);
    const gy = theme === "graveyard";
    const grd = ctx.createLinearGradient(0, 0, 0, H);
    if (gy) {
      /* Art's pink: pale at the zenith, rose-pink at the horizon. */
      grd.addColorStop(0, "#ffe4ee");
      grd.addColorStop(0.35, "#ffc8d8");
      grd.addColorStop(0.50, "#faa7be");
      grd.addColorStop(0.70, "#f49ab4");
      grd.addColorStop(1, "#e890a8");
    } else {
      /* Peach at the zenith, coral at the horizon. */
      grd.addColorStop(0, "#ffe8d6");
      grd.addColorStop(0.32, "#ffd0bc");
      grd.addColorStop(0.50, "#ff9a86");
      grd.addColorStop(0.70, "#f07870");
      grd.addColorStop(1, "#e0706c");
    }
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);
    /* A few faint, full-width horizontal wash streaks (seamless in U). */
    const rnd = G.seeded(gy ? 13 : 17);
    for (let i = 0; i < 7; i++) {
      const y = 40 + i * 36 + rnd() * 10;
      const h = 6 + rnd() * 10;
      ctx.globalAlpha = 0.06 + rnd() * 0.06;
      ctx.fillStyle = gy ? "#fff6fa" : "#fff4ea";
      ctx.fillRect(0, y, W, h);
    }
    ctx.globalAlpha = 1;
    const tx = G.texLinear(c);
    tx.wrapS = THREE().RepeatWrapping;
    tx.wrapT = THREE().ClampToEdgeWrapping;
    tx.colorSpace = THREE().SRGBColorSpace;
    return tx;
  };

  G.makeComicGrassTexture = function (theme) {
    const S = 512;
    const { c, ctx } = G.makeCanvas(S, S);
    const gy = theme === "graveyard";
    const rnd = G.seeded(gy ? 77 : 88);
    ctx.fillStyle = gy ? "#2f2037" : "#5a6a38";
    ctx.fillRect(0, 0, S, S);
    /* blotchy value variation */
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = gy
        ? (rnd() > 0.5 ? "rgba(58, 40, 72, 0.5)" : "rgba(32, 20, 42, 0.45)")
        : (rnd() > 0.5 ? "rgba(74, 98, 40, 0.55)" : "rgba(48, 62, 28, 0.45)");
      ctx.beginPath();
      ctx.ellipse(rnd() * S, rnd() * S, 20 + rnd() * 50, 12 + rnd() * 28, rnd() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    /* ink-hatch strokes, like the illustration's ground */
    ctx.lineWidth = 1;
    for (let i = 0; i < (gy ? 900 : 1400); i++) {
      const x = rnd() * S, y = rnd() * S;
      ctx.strokeStyle = gy ? "rgba(16, 8, 24, 0.35)" : "rgba(18, 24, 8, 0.4)";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 4 + rnd() * 9, y + 1 + rnd() * 3);
      ctx.stroke();
    }
    /* dirt / puddle patches */
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = gy ? "rgba(24, 16, 32, 0.55)" : "rgba(70, 58, 32, 0.4)";
      ctx.beginPath();
      ctx.ellipse(rnd() * S, rnd() * S, 8 + rnd() * 18, 4 + rnd() * 8, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    /* comic grass blades for the suburb lawn */
    if (!gy) {
      ctx.lineCap = "round";
      for (let i = 0; i < 500; i++) {
        const x = rnd() * S, y = rnd() * S;
        ctx.strokeStyle = rnd() > 0.5 ? "rgba(200, 220, 80, 0.45)" : "rgba(20, 28, 8, 0.45)";
        ctx.lineWidth = 1 + rnd();
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 2, y - 4 - rnd() * 6, x + (rnd() - 0.5) * 4, y - 7 - rnd() * 6);
        ctx.stroke();
      }
    }
    /* tiny pebble dots */
    for (let i = 0; i < 200; i++) {
      ctx.fillStyle = gy ? "rgba(180, 160, 200, 0.35)" : "rgba(220, 210, 150, 0.35)";
      ctx.fillRect((rnd() * S) | 0, (rnd() * S) | 0, 1 + (rnd() * 2) | 0, 1);
    }
    const tx = G.texLinear(c);
    tx.wrapS = tx.wrapT = THREE().RepeatWrapping;
    tx.colorSpace = THREE().SRGBColorSpace;
    return tx;
  };

  G.makeComicAsphaltTexture = function () {
    const S = 512;
    const { c, ctx } = G.makeCanvas(S, S);
    ctx.fillStyle = "#7c7c86";
    ctx.fillRect(0, 0, S, S);
    /* value noise dots */
    for (let i = 0; i < 8000; i++) {
      const n = Math.random();
      ctx.fillStyle = n > 0.5 ? "rgba(255,255,255,0.08)" : "rgba(20,20,24,0.1)";
      ctx.fillRect(Math.random() * S, Math.random() * S, 1 + n, 1 + n);
    }
    /* fine hand-drawn ink cracks (short, not canyon-wide) */
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = "rgba(18,18,22,0.28)";
      ctx.lineWidth = 0.8 + Math.random();
      ctx.beginPath();
      let x = Math.random() * S, y = Math.random() * S;
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (Math.random() - 0.45) * 28;
        y += (Math.random() - 0.3) * 32;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    /* faint hatch */
    ctx.strokeStyle = "rgba(20,20,24,0.06)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 40; i++) {
      const y = i * 14 + 3;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(S, y + 6);
      ctx.stroke();
    }
    const tx = G.texLinear(c);
    tx.wrapS = tx.wrapT = THREE().RepeatWrapping;
    tx.colorSpace = THREE().SRGBColorSpace;
    return tx;
  };

  /* Flat inked comic-cloud cutout: 2-tone pastel fill + thick outline. */
  G.makeComicCloudTexture = function (theme, variant) {
    const W = 512, H = 256;
    const { c, ctx } = G.makeCanvas(W, H);
    ctx.clearRect(0, 0, W, H);
    const gy = theme === "graveyard";
    const fills = gy
      ? ["#ffe8f0", "#fff3e8", "#ffe0ea"]
      : ["#fff6ea", "#ffe8d6", "#fff0e0"];
    const shades = gy
      ? ["#f4b4c8", "#f3c6b4", "#f0a8c0"]
      : ["#f0d0b8", "#f2c4b0", "#ecd0bc"];
    const fill = fills[variant % 3];
    const shade = shades[variant % 3];
    const cx = 256, cy = 132;
    const layouts = [
      [[-96, 8, 72, 50], [-28, -26, 90, 62], [70, -10, 78, 54], [124, 16, 58, 40], [8, 24, 128, 52]],
      [[-110, 14, 64, 44], [-40, -18, 78, 56], [36, -30, 70, 50], [108, 4, 68, 46], [-8, 22, 118, 50]],
      [[-88, 2, 66, 48], [-10, -32, 84, 60], [86, -6, 74, 52], [140, 18, 50, 36], [16, 26, 122, 48]],
    ];
    const bumps = layouts[variant % 3];
    function blob(color, inflate, oy) {
      ctx.fillStyle = color;
      ctx.beginPath();
      bumps.forEach(function (b) {
        const k = 1 + inflate;
        ctx.ellipse(cx + b[0] * k, cy + b[1] * k + (oy || 0), b[2] * k, b[3] * k, 0, 0, Math.PI * 2);
      });
      ctx.fill("nonzero");
    }
    blob("#110517", 0.10, 0);
    blob(fill, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, cy + 8, W, H);
    ctx.clip();
    blob(shade, -0.02, 10);
    ctx.restore();
    const tx = G.texLinear(c);
    tx.colorSpace = THREE().SRGBColorSpace;
    tx.premultiplyAlpha = false;
    return tx;
  };

  /* Far, high, small flat cutouts. Parent is skyRoot (follows the camera),
     so radius/height are in camera space. Keep them in the sky band under
     the HUD (~7–12° elevation) and tiny in screen space. */
  G.buildStylizedClouds = function (theme) {
    const g = new (THREE().Group)();
    g.name = "comicClouds";
    const mats = [0, 1, 2].map(function (v) {
      const tx = G.makeComicCloudTexture(theme, v);
      const m = new (THREE().MeshBasicMaterial)({
        map: tx,
        color: 0xffffff,
        transparent: true,
        alphaTest: 0.35,
        depthWrite: true,
        side: THREE().DoubleSide,
        fog: true,
        toneMapped: false,
      });
      return m;
    });
    const rnd = G.seeded(theme === "graveyard" ? 5 : 6);
    const n = 18;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.10;
      const ring = (i % 2);
      const r = (ring ? 760 : 840) + (i % 3) * 24;
      const y = 108 + (i % 5) * 14 + ring * 10;
      const w = 34 + (i % 4) * 6;
      const h = w * 0.50;
      const mesh = new (THREE().Mesh)(new (THREE().PlaneGeometry)(w, h), mats[i % 3]);
      mesh.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      mesh.lookAt(0, y * 0.9, 0);
      mesh.userData.noOutline = true;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      g.add(mesh);
    }
    return g;
  };

  G.makeFlameTexture = function () {
    const { c, ctx } = G.makeCanvas(64, 128);
    ctx.clearRect(0, 0, 64, 128);
    function lobe(col, w, h, y) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(32, 124);
      ctx.bezierCurveTo(32 - w, 90, 32 - w * 0.6, 40, 32, y);
      ctx.bezierCurveTo(32 + w * 0.6, 40, 32 + w, 90, 32, 124);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = "#140800";
    ctx.lineWidth = 5;
    lobe("#140800", 28, 120, 8);
    ctx.stroke();
    lobe("#ff3a00", 24, 110, 14);
    lobe("#ff9a00", 16, 90, 28);
    lobe("#ffe860", 9, 60, 48);
    lobe("#fff8e0", 4, 30, 70);
    const tx = G.texLinear(c);
    tx.colorSpace = THREE().SRGBColorSpace;
    return tx;
  };

  G.makeStarGeometry = function () {
    const pts = [];
    const n = 8;
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
      const r = (i % 2 === 0) ? 1 : 0.38;
      pts.push(new (THREE().Vector2)(Math.cos(a) * r, Math.sin(a) * r));
    }
    const shp = new (THREE().Shape)(pts);
    const geo = new (THREE().ShapeGeometry)(shp);
    geo.computeVertexNormals();
    return geo;
  };

  /* Thick inked comic panel used by the HUD / title */
  G.inkPanel = function (ctx, x, y, w, h, fill, stroke, lw) {
    ctx.save();
    ctx.beginPath();
    const r = 8;
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fillStyle = fill || "rgba(10,8,12,0.82)";
    ctx.fill();
    ctx.lineJoin = "round";
    ctx.lineWidth = lw == null ? 5 : lw;
    ctx.strokeStyle = "#0a0a0c";
    ctx.stroke();
    if (stroke) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
    ctx.restore();
  };

  G.makeComicWaterTexture = function () {
    const S = 512;
    const { c, ctx } = G.makeCanvas(S, S);
    const grd = ctx.createRadialGradient(S * 0.45, S * 0.4, 20, S * 0.5, S * 0.5, S * 0.62);
    grd.addColorStop(0, "#7ec8e8");
    grd.addColorStop(0.35, "#2f86c8");
    grd.addColorStop(0.7, "#1a5a9a");
    grd.addColorStop(1, "#0e2e58");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = "rgba(10, 16, 32, 0.55)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      const r = 40 + i * 32;
      ctx.beginPath();
      ctx.ellipse(S * 0.5, S * 0.5, r, r * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(220, 245, 255, 0.35)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const r = 52 + i * 32;
      ctx.beginPath();
      ctx.ellipse(S * 0.46, S * 0.42, r * 0.85, r * 0.55, -0.3, 0.2, 2.2);
      ctx.stroke();
    }
    /* sparkle dashes */
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = 60 + (i % 5) * 28;
      ctx.beginPath();
      ctx.ellipse(S * 0.5 + Math.cos(a) * r, S * 0.5 + Math.sin(a) * r * 0.7, 6, 2, a, 0, Math.PI * 2);
      ctx.fill();
    }
    const tx = G.texLinear(c);
    tx.wrapS = tx.wrapT = THREE().RepeatWrapping;
    tx.colorSpace = THREE().SRGBColorSpace;
    return tx;
  };

  G.applyTrackPalette = function (theme) {
    const pal = G.TRACK_PALETTES[theme] || G.TRACK_PALETTES.suburb;
    if (G.scene && G.scene.fog) {
      G.scene.fog.color.set(pal.fog);
      G.scene.fog.density = pal.fogDensity;
    }
    if (G.renderer) G.renderer.setClearColor(pal.clear, 1);
    if (G._hemi) {
      G._hemi.color.set(pal.hemiSky);
      G._hemi.groundColor.set(pal.hemiGround);
      G._hemi.intensity = 1.2;
    }
    if (G._amb) { G._amb.color.set(pal.amb); G._amb.intensity = 1.15; }
    if (G._skyMesh && G.makeComicSkyTexture) {
      const tx = G.makeComicSkyTexture(theme);
      if (G._skyMesh.material.map && G._skyMesh.material.map.dispose) G._skyMesh.material.map.dispose();
      G._skyMesh.material.map = tx;
      G._skyMesh.material.needsUpdate = true;
    }
    if (G._skyRoot) {
      if (G._comicClouds) {
        G._skyRoot.remove(G._comicClouds);
        G._comicClouds = null;
      }
      if (G.buildStylizedClouds) {
        G._comicClouds = G.buildStylizedClouds(theme);
        G._skyRoot.add(G._comicClouds);
        if (G._comicClouds) G._comicClouds.visible = G.quality !== "low";
      }
    }
  };
})(window.TK = window.TK || {});
