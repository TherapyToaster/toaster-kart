/* Coty's Cybertruck — accurate low-poly body rebuilt from his photos.
   Geometry is specified in real meters, then uniformly scaled to the existing
   kart footprint (S = 5.67 game units per meter). */
(function (G) {
  function THREE() { return window.THREE; }
  function box() { return G._mdl.box.apply(null, arguments); }
  function cyl() { return G._mdl.cyl.apply(null, arguments); }

  function applyPhotoMats(mats) {
    /* Stage 3: keep the crisp generated THERAPY TOASTER plate (the photo
       plate was muddy and illegible at chase distance). */
  }

  /* ---------- 6-spoke turbine aero wheel, knobby AT tire ---------- */
  /* TKS overhaul: realistic Cybertruck wheel, matching Coty's photos. Thick
     black all-terrain tire (35-in class) with chunky shoulder knobs, a bulged
     sidewall, and a dark satin six-facet aero cover sized like the 20-in wheel
     (about 0.6 of the tire radius), not a bright silver turbine disc. */
  /* Tread + sidewall textures just for the hero wheels (cached). */
  function wheelRubberTex() {
    if (G._heroRubberTexV2) return G._heroRubberTexV2;
    const T = THREE();
    function cv(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return { c, x: c.getContext("2d") }; }
    function noise(x, w, h, a) {
      const id = x.getImageData(0, 0, w, h), d = id.data;
      for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * a; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
      x.putImageData(id, 0, 0);
    }
    /* Near-black rubber (warm charcoal, not mid-grey): mid-grey albedo was
       picking up the blue sky env and reading navy, especially in shadow. */
    const A = cv(512, 256), B = cv(512, 256);
    A.x.fillStyle = "#070706"; A.x.fillRect(0, 0, 512, 256);
    B.x.fillStyle = "#000"; B.x.fillRect(0, 0, 512, 256);
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const ox = (row % 2) * 32, x0 = col * 64 + ox + 4, y0 = row * 32 + 4;
        A.x.fillStyle = "#1a1918"; A.x.fillRect(x0, y0, 54, 24);
        A.x.fillStyle = "#242220"; A.x.fillRect(x0, y0, 54, 4);
        B.x.fillStyle = "#fff"; B.x.fillRect(x0, y0, 54, 24);
        B.x.fillStyle = "#000"; B.x.fillRect(x0 + 24, y0 + 10, 6, 4);
        A.x.fillStyle = "#070706"; A.x.fillRect(x0 + 24, y0 + 10, 6, 4);
      }
    }
    noise(A.x, 512, 256, 8);
    /* sidewall: near-black rubber, slightly raised warm-grey lettering */
    const S = cv(512, 128);
    S.x.fillStyle = "#121110"; S.x.fillRect(0, 0, 512, 128);
    S.x.fillStyle = "#0a0a0a"; S.x.fillRect(0, 10, 512, 10); S.x.fillRect(0, 106, 512, 10);
    S.x.fillStyle = "#2a2826"; S.x.font = "bold 30px sans-serif"; S.x.textAlign = "center"; S.x.textBaseline = "middle";
    for (let i = 0; i < 4; i++) S.x.fillText("TOASTER  AT", 64 + i * 128, 64);
    noise(S.x, 512, 128, 6);
    function mk(c, srgb, rx, ry) {
      const t = new T.CanvasTexture(c);
      if (srgb) t.colorSpace = T.SRGBColorSpace;
      t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry);
      t.anisotropy = 8;
      return t;
    }
    G._heroRubberTexV2 = { tread: mk(A.c, true, 2, 1), treadBump: mk(B.c, false, 2, 1), side: mk(S.c, true, 1, 1) };
    return G._heroRubberTexV2;
  }

  /* Night / neon: the sky env is near-black blue, so brushed stainless mirrored it
     and read blue-grey. At night the hero truck's steel reflects a neutral
     "street-light studio" instead: warm-grey dome, soft white light boxes
     overhead and at the sides, light concrete below. Day keeps the sky env. */
  G.makeHeroSteelEnv = function (renderer) {
    if (G._heroSteelEnv) return G._heroSteelEnv;
    const T = THREE();
    const pmrem = new T.PMREMGenerator(renderer);
    const sc = new T.Scene();
    sc.add(new T.Mesh(new T.SphereGeometry(40, 32, 16), new T.MeshBasicMaterial({ color: 0x545556, side: T.BackSide })));
    const ground = new T.Mesh(new T.CircleGeometry(40, 24), new T.MeshBasicMaterial({ color: 0x747576 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -6; sc.add(ground);
    function box(w, h, x, y, z, col) {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: col, side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m);
    }
    box(30, 10, 0, 22, 0, 0xffffff);
    box(24, 6, 0, 14, 20, 0xf2f2f0);
    box(24, 6, 0, 14, -20, 0xf2f2f0);
    box(6, 18, 26, 6, 0, 0xe6e6e4);
    box(6, 18, -26, 6, 0, 0xe6e6e4);
    const env = pmrem.fromScene(sc, 0.03).texture;
    pmrem.dispose();
    G._heroSteelEnv = env;
    return env;
  };
  /* TKS3: daytime "brushed stainless" studio. The sky env's warm horizon and
     olive/cream ground made the showroom truck read gold. This one is strictly
     neutral: cool-white sky dome fading to a grey horizon line, big white soft
     boxes for crisp panel highlights, mid-grey floor. */
  G.makeHeroSteelDayEnv = function (renderer) {
    if (G._heroSteelDayEnv) return G._heroSteelDayEnv;
    const T = THREE();
    const pmrem = new T.PMREMGenerator(renderer);
    const sc = new T.Scene();
    const dg = new T.SphereGeometry(40, 32, 24);
    const pos = dg.attributes.position, cols = [];
    const cTop = new T.Color(0xc6d4e4), cHor = new T.Color(0xe9ecef), cLow = new T.Color(0x6f7275), c = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 40;
      if (y >= 0) c.copy(cHor).lerp(cTop, Math.pow(y, 0.6));
      else c.copy(cHor).lerp(cLow, Math.min(1, -y * 5));
      cols.push(c.r, c.g, c.b);
    }
    dg.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
    sc.add(new T.Mesh(dg, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
    const ground = new T.Mesh(new T.CircleGeometry(40, 24), new T.MeshBasicMaterial({ color: 0x8a8c8e }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -4; sc.add(ground);
    function box(w, h, x, y, z, col) {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: col, side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m);
    }
    box(26, 8, 4, 24, 0, 0xffffff);
    box(18, 4, 0, 12, 24, 0xf6f8fa);
    box(18, 4, 0, 12, -24, 0xf6f8fa);
    box(4, 12, 28, 5, 6, 0xf0f2f4);
    const env = pmrem.fromScene(sc, 0.025).texture;
    pmrem.dispose();
    G._heroSteelDayEnv = env;
    return env;
  };
  G.applyHeroSteelEnv = function (list) {
    const mats = list || G._heroSteel || [];
    if (!mats.length) return;
    const real = G.renderer && G.isReal && G.isReal();
    const night = G.timeOfDay === "night" && real;
    const dusk = G.timeOfDay === "dusk";
    const env = night ? G.makeHeroSteelEnv(G.renderer)
      : (real && !dusk && G.makeHeroSteelDayEnv) ? G.makeHeroSteelDayEnv(G.renderer)
      : (G.envMap || null);
    mats.forEach(function (m) {
      if (m.envMap !== env) { m.envMap = env; m.needsUpdate = true; }
      m.envMapIntensity = (m.userData.baseEI || 1.05) * (night ? 1.15 : 1);
    });
  };

  function realCyberWheel(radius, width) {
    const T = THREE();
    const g = new T.Group();
    const tex = wheelRubberTex();
    /* Near-black, almost-matte rubber. A mid-grey / 0.74-rough / 0.22-env
       tire mirrored the blue sky (scene.environment) and read navy in the
       showroom, especially on the shadowed rear sidewall. envMapIntensity 0
       so IBL cannot tint it; bump map still shades the tread blocks. */
    const rubber = new T.MeshStandardMaterial({
      color: 0xfff3e8, map: tex.tread, bumpMap: tex.treadBump, bumpScale: 2.8,
      roughness: 0.97, metalness: 0.0, envMapIntensity: 0,
    });
    const discRubber = new T.MeshStandardMaterial({ color: 0x121110, roughness: 0.97, metalness: 0.0, envMapIntensity: 0 });
    const sideRubber = new T.MeshStandardMaterial({
      color: 0xfff3e8, map: tex.side, bumpMap: tex.side, bumpScale: 1.1,
      roughness: 0.97, metalness: 0.0, envMapIntensity: 0,
    });
    const coverMat = new T.MeshStandardMaterial({
      color: 0x3c3c3e, roughness: 0.42, metalness: 0.5, envMap: G.envMap || null, envMapIntensity: 0.6,
    });
    const facetMat = new T.MeshStandardMaterial({
      color: 0x565656, roughness: 0.36, metalness: 0.55, envMap: G.envMap || null, envMapIntensity: 0.7,
      flatShading: true,
    });
    const hubMat = new T.MeshStandardMaterial({ color: 0x141416, roughness: 0.5, metalness: 0.4 });
    const ox = width * 0.5;
    /* tread band (open cylinder) + two flat sidewall discs */
    const tread = new T.Mesh(new T.CylinderGeometry(radius, radius, width * 0.94, 56, 1, true), rubber);
    tread.rotation.z = Math.PI / 2;
    tread.castShadow = true;
    g.add(tread);
    [1, -1].forEach(function (s) {
      const disc = new T.Mesh(new T.CylinderGeometry(radius * 0.985, radius * 0.985, 0.04, 56), discRubber);
      disc.rotation.z = Math.PI / 2;
      disc.position.x = s * width * 0.47;
      g.add(disc);
      /* bulged sidewall: a fat torus reads as the AT tire's rounded shoulder */
      const bulge = new T.Mesh(new T.TorusGeometry(radius * 0.8, radius * 0.11, 10, 48), sideRubber);
      bulge.rotation.y = Math.PI / 2;
      bulge.scale.set(1, 1, 0.55);
      bulge.position.x = s * width * 0.46;
      bulge.castShadow = true;
      g.add(bulge);
    });
    /* chunky shoulder knobs, one instanced draw per wheel */
    const nK = 30;
    const knobGeo = new T.BoxGeometry(width * 0.26, radius * 0.07, radius * 0.16);
    const knobs = new T.InstancedMesh(knobGeo, rubber, nK * 2);
    const d = new T.Object3D();
    let ki = 0;
    for (let i = 0; i < nK; i++) {
      const a = (i / nK) * Math.PI * 2;
      [1, -1].forEach(function (s) {
        const off = (i % 2 ? 0.0 : 0.06) * width;
        d.position.set(s * (width * 0.36 - off), Math.cos(a) * (radius + radius * 0.025), Math.sin(a) * (radius + radius * 0.025));
        d.rotation.set(a, 0, 0);
        d.updateMatrix();
        knobs.setMatrixAt(ki++, d.matrix);
      });
    }
    knobs.castShadow = true;
    g.add(knobs);
    /* aero cover: six-facet dish, slightly domed, with a recessed hub */
    const coverR = radius * 0.6;
    const dish = new T.Mesh(new T.CylinderGeometry(coverR, coverR * 0.9, width * 0.1, 6, 1), coverMat);
    dish.rotation.z = Math.PI / 2;
    dish.rotation.x = Math.PI / 6;
    dish.position.x = ox + width * 0.02;
    dish.castShadow = true;
    g.add(dish);
    const facets = new T.Mesh(new T.CylinderGeometry(coverR * 0.86, coverR * 0.36, width * 0.07, 6, 1), facetMat);
    facets.rotation.z = Math.PI / 2;
    facets.position.x = ox + width * 0.1;
    g.add(facets);
    const hub = new T.Mesh(new T.CylinderGeometry(coverR * 0.26, coverR * 0.22, width * 0.08, 18), hubMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.x = ox + width * 0.13;
    g.add(hub);
    /* rim lip peeking past the cover edge */
    const lip = new T.Mesh(new T.TorusGeometry(coverR * 1.02, radius * 0.03, 6, 40), hubMat);
    lip.rotation.y = Math.PI / 2;
    lip.position.x = ox - width * 0.01;
    g.add(lip);
    g.traverse(function (o) { if (o.isMesh) o.userData.noOutline = true; });
    g.userData.realCyberWheel = true;
    return g;
  }
  G.buildRealCyberWheel = realCyberWheel;

  function atWheel(mats, radius, width) {
    const T = THREE();
    const real = G.isReal && G.isReal();
    if (real) return realCyberWheel(radius, width);
    const g = new T.Group();
    const rubber = real
      ? new T.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.94, metalness: 0.02 })
      : new T.MeshBasicMaterial({ color: 0x26262c, toneMapped: false });
    const rubberSide = real
      ? new T.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.88, metalness: 0.04 })
      : new T.MeshBasicMaterial({ color: 0x3a3a42, toneMapped: false });
    const knobMat = real
      ? new T.MeshStandardMaterial({ color: 0x16161a, roughness: 0.96, metalness: 0.02 })
      : new T.MeshBasicMaterial({ color: 0x2e2e34, toneMapped: false });
    if (real && G.makeTireTreadTexture) {
      rubber.map = G.makeTireTreadTexture();
      rubber.map.wrapS = rubber.map.wrapT = T.RepeatWrapping;
      rubber.map.repeat.set(8, 3);
      rubber.color.set(0xffffff);
      rubber.roughness = 0.92;
    }
    if (real && G.makeSidewallTexture) {
      rubberSide.map = G.makeSidewallTexture();
      rubberSide.map.wrapS = T.RepeatWrapping;
      rubberSide.color.set(0xffffff);
    }
    const segs = real ? 48 : 28;
    const tire = cyl(radius, radius, width * 0.92, segs, rubber, 0, 0, 0, 0, 0, Math.PI / 2);
    g.add(tire);
    const sidewall = cyl(radius * 0.84, radius * 0.84, width * 0.68, real ? 40 : 24, rubberSide, 0, 0, 0, 0, 0, Math.PI / 2);
    sidewall.userData.noOutline = true;
    g.add(sidewall);
    const nKnob = real ? 0 : 18;
    for (let i = 0; i < nKnob; i++) {
      const a = (i / nKnob) * Math.PI * 2;
      const knob = box(width * 0.86, 0.42, 0.58, knobMat,
        0, Math.cos(a) * (radius + 0.14), Math.sin(a) * (radius + 0.14));
      knob.rotation.x = a;
      knob.userData.noOutline = true;
      knob.userData.inkWidth = 0.02;
      g.add(knob);
    }

    /* Aero cover: dark well (visible in the gaps), OPEN-ENDED silver lip
       (end caps were covering the blades and reading as a white disc),
       6 swept grey turbine blades, dark hub. All on the +X outer face. */
    /* Dark-grey aero cover with lighter spokes, like the style2 poster. */
    const lipMat = real
      ? new T.MeshStandardMaterial({ color: 0xc8c8cc, metalness: 0.85, roughness: 0.28, envMap: G.envMap || null })
      : new T.MeshBasicMaterial({ color: 0xa8a8b0, toneMapped: false });
    const bladeMat = real
      ? new T.MeshStandardMaterial({ color: 0xd0d0d4, metalness: 0.8, roughness: 0.32, envMap: G.envMap || null })
      : new T.MeshBasicMaterial({ color: 0xb4b4bc, toneMapped: false });
    const wellMat = real
      ? new T.MeshStandardMaterial({ color: 0x1c1c20, metalness: 0.4, roughness: 0.6 })
      : new T.MeshBasicMaterial({ color: 0x2a2a32, toneMapped: false });
    const capMat = real
      ? new T.MeshStandardMaterial({ color: 0x141418, metalness: 0.5, roughness: 0.5 })
      : new T.MeshBasicMaterial({ color: 0x1a1a20, toneMapped: false });
    const ox = width * 0.52;

    const well = cyl(radius * 0.78, radius * 0.78, 0.12, 24, wellMat, ox - 0.08, 0, 0, 0, 0, Math.PI / 2);
    well.userData.noOutline = true;
    g.add(well);

    const lipGeo = new T.CylinderGeometry(radius * 0.88, radius * 0.78, 0.18, real ? 48 : 28, 1, true);
    const lip = new T.Mesh(lipGeo, lipMat);
    lip.rotation.z = Math.PI / 2;
    lip.position.set(ox + 0.02, 0, 0);
    lip.castShadow = true;
    lip.userData.inkWidth = 0.05;
    g.add(lip);
    /* Thin front ring so the lip has a face, without a filled disc. */
    const ringGeo = new T.RingGeometry(radius * 0.78, radius * 0.88, real ? 48 : 28);
    const ring = new T.Mesh(ringGeo, lipMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(ox + 0.11, 0, 0);
    ring.userData.inkWidth = 0.04;
    g.add(ring);

    const cover = turbineFace(radius * 0.76, radius * 0.22, ox + 0.10, bladeMat);
    g.add(cover);

    const cap = cyl(radius * 0.20, radius * 0.20, 0.16, 16, capMat, ox + 0.16, 0, 0, 0, 0, Math.PI / 2);
    cap.userData.noOutline = true;
    g.add(cap);
    const capRing = cyl(radius * 0.22, radius * 0.16, 0.05, 16, lipMat, ox + 0.22, 0, 0, 0, 0, Math.PI / 2);
    capRing.userData.noOutline = true;
    g.add(capRing);
    return g;
  }

  function turbineFace(outerR, innerR, x, mat) {
    const T = THREE();
    const pos = [], nrm = [];
    const blades = 6;
    const sweep = 0.32;
    const span = (Math.PI * 2) / blades;
    const bladeFrac = 0.44; /* thinner so the dark cover reads in the gaps */
    function vtx(px, py, pz, nx, ny, nz) {
      pos.push(px, py, pz);
      nrm.push(nx, ny, nz);
    }
    function tri(a, b, c, nx, ny, nz) {
      vtx(a[0], a[1], a[2], nx, ny, nz);
      vtx(b[0], b[1], b[2], nx, ny, nz);
      vtx(c[0], c[1], c[2], nx, ny, nz);
    }
    for (let i = 0; i < blades; i++) {
      const a0 = i * span - span * bladeFrac * 0.5;
      const a1 = i * span + span * bladeFrac * 0.5;
      const b0 = a0 + sweep;
      const b1 = a1 + sweep * 0.7;
      function pt(r, a, xx) { return [xx, Math.cos(a) * r, Math.sin(a) * r]; }
      const i0 = pt(innerR, a0, x), i1 = pt(innerR, a1, x);
      const o0 = pt(outerR, b0, x), o1 = pt(outerR, b1, x);
      tri(i0, o0, o1, 1, 0, 0);
      tri(i0, o1, i1, 1, 0, 0);
      const t = 0.10;
      const i0b = pt(innerR, a0, x - t), i1b = pt(innerR, a1, x - t);
      const o0b = pt(outerR, b0, x - t), o1b = pt(outerR, b1, x - t);
      tri(i0, i0b, o0b, 0, Math.cos(a0 - 0.6), Math.sin(a0 - 0.6));
      tri(i0, o0b, o0, 0, Math.cos(a0 - 0.6), Math.sin(a0 - 0.6));
      tri(i1, o1, o1b, 0, Math.cos(a1 + 0.6), Math.sin(a1 + 0.6));
      tri(i1, o1b, i1b, 0, Math.cos(a1 + 0.6), Math.sin(a1 + 0.6));
      /* outer rim of the blade */
      tri(o0, o0b, o1b, 0, Math.cos((b0+b1)/2), Math.sin((b0+b1)/2));
      tri(o0, o1b, o1, 0, Math.cos((b0+b1)/2), Math.sin((b0+b1)/2));
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new T.Float32BufferAttribute(nrm, 3));
    const mesh = new T.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.userData.inkWidth = 0.045;
    return mesh;
  }

  G.buildAtWheel = atWheel;
  function comicWheel(mats, radius, width) { return atWheel(mats, radius, width); }

  function sphere(r, mat, x, y, z, sx, sy, sz) {
    const m = new (THREE().Mesh)(new (THREE().SphereGeometry)(r, 20, 16), mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (sx) m.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz);
    m.castShadow = true;
    return m;
  }
  function capsu(r, len, mat, x, y, z, rx, ry, rz) {
    const m = new (THREE().Mesh)(new (THREE().CapsuleGeometry)(r, len, 8, 12), mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    m.castShadow = true;
    return m;
  }

  /* White cartoon skull: round cranium, clear jaw, sockets, nose hole, teeth. */
  function makeSkull(mats) {
    const g = new (THREE().Group)();
    const bone = mats.bone;
    const hole = new (THREE().MeshBasicMaterial)({ color: 0x0a0a0c });
    /* Round cranium (not a boxy ellipsoid). */
    g.add(sphere(0.62, bone, 0, 0.28, 0.0, 1.02, 1.04, 1.0));
    /* Rounded mandible + chin, pushed forward so the jaw reads from 3/4. */
    g.add(sphere(0.36, bone, 0, -0.24, 0.22, 1.12, 0.95, 1.20));
    g.add(sphere(0.18, bone, 0, -0.50, 0.38, 1.18, 0.88, 1.12));
    [-1, 1].forEach(function (s) {
      const eye = sphere(0.22, hole, s * 0.28, 0.28, 0.52, 1.2, 1.28, 0.7);
      eye.userData.noOutline = true;
      eye.castShadow = false;
      g.add(eye);
    });
    const nose = new (THREE().Mesh)(new (THREE().ConeGeometry)(0.13, 0.26, 3), hole);
    nose.position.set(0, 0.04, 0.6);
    nose.rotation.x = Math.PI;
    nose.userData.noOutline = true;
    g.add(nose);
    const mouth = box(0.74, 0.24, 0.14, hole, 0, -0.42, 0.72);
    mouth.userData.noOutline = true;
    g.add(mouth);
    for (let i = -3; i <= 3; i++) {
      const tooth = box(0.085, 0.22, 0.12, bone, i * 0.10, -0.40, 0.88);
      tooth.userData.noOutline = true;
      g.add(tooth);
    }
    return g;
  }

  function makeCabSkeleton(mats) {
    const g = new (THREE().Group)();
    g.add(capsu(0.5, 1.15, mats.jacket, 0, 0.45, 0, 0.08, 0, 0));
    g.add(box(1.15, 0.18, 1.05, mats.jacketDark, 0, -0.2, 0));
    const neck = capsu(0.11, 0.22, mats.bone, 0, 1.35, 0.05);
    g.add(neck);
    const skull = makeSkull(mats);
    skull.position.set(0, 1.85, 0.12);
    skull.scale.setScalar(0.95);
    g.add(skull);
    g.add(capsu(0.34, 0.7, mats.pants, 0, -0.55, 0.05, 1.2, 0, 0));
    [-1, 1].forEach(function (s) {
      g.add(capsu(0.13, 0.7, mats.jacket, s * 0.68, 0.45, 0.15, 0.9, 0, s * 0.2));
      g.add(capsu(0.1, 0.55, mats.bone, s * 0.68, 0.05, 0.65, 1.1, 0, 0));
    });
    g.userData.kind = "cabDriver";
    return g;
  }

  /* Lounge: hands laced behind the skull, one knee clearly raised,
     the other leg hanging off the front edge of the hood. */
  function makeLoungeSkeleton(mats) {
    const g = new (THREE().Group)();
    /* Mid-charcoal MeshBasic so the slim legs don't collapse into a black lump. */
    const pants = new (THREE().MeshBasicMaterial)({ color: 0x3a3a46, toneMapped: false });
    const pantsDk = new (THREE().MeshBasicMaterial)({ color: 0x2a2a32, toneMapped: false });
    function slim(mesh) {
      mesh.userData.inkWidth = 0.03;
      return mesh;
    }

    g.add(slim(sphere(0.18, pantsDk, 0, 0.16, 0.02, 1.05, 0.45, 0.9)));

    /* Torso reclined on the windshield/hood, a longer, slimmer lean. */
    const torso = capsu(0.32, 2.05, mats.jacket, 0, 0.62, -0.72, -1.22, 0, 0);
    g.add(torso);
    const zip = box(0.045, 0.045, 1.85, mats.jacketDark || mats.cladding, 0.02, 0.88, -0.72, -1.22, 0, 0);
    zip.userData.noOutline = true;
    g.add(zip);
    g.add(capsu(0.34, 0.07, mats.jacketDark, 0, 0.36, 0.06, -1.22, 0, 0));

    g.add(capsu(0.07, 0.24, mats.bone, 0.06, 1.28, -1.92, -0.35, 0, 0));
    const skull = makeSkull(mats);
    /* Face the art-compare camera (front-left 3/4). Slight look-up so the jaw reads. */
    skull.position.set(0.16, 1.78, -2.22);
    skull.rotation.set(-0.12, -1.12, 0.04);
    skull.scale.setScalar(1.38);
    [-1, 1].forEach(function (s) {
      const hand = new (THREE().Group)();
      hand.position.set(s * 0.16, 0.08, -0.58);
      hand.rotation.set(0.15, s * 0.35, s * 0.4);
      hand.add(sphere(0.11, mats.bone, 0, 0, 0, 1.1, 0.9, 1.05));
      for (let f = 0; f < 4; f++) {
        const fin = capsu(0.025, 0.26, mats.bone, s * 0.02, 0.01 + f * 0.05, -0.16, 1.05, 0, s * 0.35);
        hand.add(fin);
      }
      skull.add(hand);
    });
    g.add(skull);

    /* Elbows out, thinner sleeves, forearms folding back to the laced hands. */
    [-1, 1].forEach(function (s) {
      g.add(capsu(0.11, 1.05, mats.jacket, s * 1.22, 0.95, -0.72, 0.45, 0, s * -1.05));
      g.add(capsu(0.11, 0.07, mats.jacketDark, s * 1.55, 1.45, -1.28));
      g.add(capsu(0.075, 0.95, mats.bone, s * 0.78, 1.62, -1.95, 0.55, 0, s * 0.85));
    });

    /* Hanging leg at the near front corner (local -X, toward the 3/4 camera).
       Thigh stays on the hood up to the lip; shin and boot hang in open air
       in front of the fascia, not down through the body. */
    const hangLeg = new (THREE().Group)();
    /* Truck x ≈ -4.8, just outside the front plate, at the near corner. */
    hangLeg.add(slim(capsu(0.09, 1.45, pants, -3.40, 0.16, 0.85, 1.48, 0, -0.14)));
    hangLeg.add(slim(sphere(0.11, pants, -3.55, 0.08, 1.70, 1.05, 1.0, 1.05)));
    /* Shin almost vertical, starting at the lip (lounge z ~ 2.55 => truck z ~ 16.2). */
    hangLeg.add(slim(capsu(0.09, 1.55, pantsDk, -3.65, -1.15, 2.72, 3.05, 0, -0.12)));
    const hangBoot = slim(box(0.28, 0.24, 0.52, mats.shoe, -3.72, -2.55, 2.85, 0.15, -0.12, 0));
    hangLeg.add(hangBoot);
    g.add(hangLeg);

    /* Raised knee on the camera side, clearly above the hood. */
    const kneeLeg = new (THREE().Group)();
    kneeLeg.add(slim(capsu(0.08, 1.15, pants, -0.85, 1.10, 0.25, -0.25, 0, 0.06)));
    kneeLeg.add(slim(sphere(0.14, pants, -0.80, 2.05, 0.75, 1.12, 1.0, 1.1)));
    kneeLeg.add(slim(capsu(0.07, 1.25, pantsDk, -0.55, 1.10, 1.60, 1.25, 0, 0.06)));
    const kneeBoot = slim(box(0.20, 0.16, 0.58, mats.shoe, -0.25, 0.16, 2.45, 0.08, 0.10, 0));
    kneeLeg.add(kneeBoot);
    g.add(kneeLeg);

    g.userData.kind = "loungeDriver";
    return g;
  }


  /* ---------- faceted-geometry toolkit ---------- */
  const S = 5.67; /* game units per real meter; length 5.68m -> 32.2 */
  function m(v) { return v * S; }

  function makeBrushTex() {
    if (G._steelBrush) return G._steelBrush;
    const tx = G.makeBrushedTailgateTexture ? G.makeBrushedTailgateTexture() : null;
    if (tx) {
      tx.wrapS = tx.wrapT = THREE().RepeatWrapping;
      tx.repeat.set(2, 2);
      tx.anisotropy = 8;
    }
    G._steelBrush = tx;
    return tx;
  }

  /* Collect flat-shaded faces, grouped by material. Vertex colors optional. */
  function Bag() {
    this.chunks = [];
  }
  Bag.prototype.face = function (mat, verts, opt) {
    opt = opt || {};
    if (!verts || verts.length < 3) return;
    const T = THREE();
    /* Newell normal, then optional outward hint. */
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0, n = verts.length; i < n; i++) {
      const c = verts[i], d = verts[(i + 1) % n];
      nx += (c[1] - d[1]) * (c[2] + d[2]);
      ny += (c[2] - d[2]) * (c[0] + d[0]);
      nz += (c[0] - d[0]) * (c[1] + d[1]);
    }
    let len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    if (opt.out) {
      const o = opt.out;
      if (nx * o[0] + ny * o[1] + nz * o[2] < 0) {
        nx = -nx; ny = -ny; nz = -nz;
        verts = verts.slice().reverse();
      }
    }
    /* Small chamfer on real-mode panels so edges aren't razor-sharp. */
    if (G.isReal && G.isReal() && !opt.noBevel && verts.length >= 3) {
      const amt = opt.bevel != null ? opt.bevel : 0.07;
      let cx = 0, cy = 0, cz = 0;
      for (let i = 0; i < verts.length; i++) { cx += verts[i][0]; cy += verts[i][1]; cz += verts[i][2]; }
      cx /= verts.length; cy /= verts.length; cz /= verts.length;
      const inner = verts.map(function (p) {
        const dx = p[0] - cx, dy = p[1] - cy, dz = p[2] - cz;
        const L = Math.hypot(dx, dy, dz) || 1;
        const k = Math.max(0, 1 - amt / L);
        return [cx + dx * k - nx * amt * 0.35, cy + dy * k - ny * amt * 0.35, cz + dz * k - nz * amt * 0.35];
      });
      /* Keep chamfer strips as extra chunks later; shrink this face. */
      const outer = verts;
      verts = inner;
      this._bevels = this._bevels || [];
      this._bevels.push({ mat: mat, outer: outer, inner: inner, nx: nx, ny: ny, nz: nz, opt: opt });
    }
    const uvScale = opt.uvScale || 0.12;
    function uv(p) {
      if (opt.uv) return opt.uv;
      if (opt.uvFit && opt.uvBounds) {
        const b = opt.uvBounds;
        if (opt.uvFit === "gate") {
          return [(p[0] - b.x0) / (b.x1 - b.x0), (p[1] - b.y0) / (b.y1 - b.y0)];
        }
        if (opt.uvFit === "side") {
          return [(p[2] - b.z0) / (b.z1 - b.z0), (p[1] - b.y0) / (b.y1 - b.y0)];
        }
        if (opt.uvFit === "bed") {
          return [(p[0] - b.x0) / (b.x1 - b.x0), (p[2] - b.z0) / (b.z1 - b.z0)];
        }
      }
      const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
      if (ay >= ax && ay >= az) return [p[0] * uvScale, p[2] * uvScale];
      if (az >= ax) return [p[0] * uvScale, p[1] * uvScale];
      return [p[2] * uvScale, p[1] * uvScale];
    }
    let col = opt.color;
    if (!col && opt.cel) {
      /* Three close, light stainless bands so the metal always reads as silver
         (the tailgate in Coty's photo is sunlit brushed steel, never a dark panel).
         Sun is front-right-above; upward faces get the highlight, front/rear
         vertical faces stay a mid brush, only undersides go to the shade band. */
      /* Sun from front-right-above, plus a cool rim/fill from behind
         (chase camera) so side and rear-quarter faces stay silver, never black. */
      const sunX = 0.35, sunY = 0.72, sunZ = 0.55;
      const d = nx * sunX + ny * sunY + nz * sunZ;
      const rim = Math.max(0, -nz) * 0.10; /* fill from behind the camera */
      if (ny > 0.5) col = [0.95, 0.955, 0.97];
      else if (ny < -0.35) col = [0.72, 0.73, 0.75];
      else if (Math.abs(nz) > 0.65) col = [0.88 + rim * 0.3, 0.885 + rim * 0.3, 0.90 + rim * 0.2];
      else {
        /* Sides: always read as silver, slight sun variation + rear fill. */
        const base = d > 0.12 ? 0.91 : 0.86;
        col = [base + rim, base + 0.005 + rim, base + 0.02 + rim];
      }
    }
    /* Side panels: brushed map (highlight on the sun side, ink hatch on the shade). */
    if (opt.sideMaps && Math.abs(nx) > 0.5) {
      const sunD = nx * 0.35 + ny * 0.72 + nz * 0.55;
      mat = sunD > 0.10 ? opt.sideMaps.lit : opt.sideMaps.shade;
    }
    const pos = [], nrm = [], uvs = [], cols = [];
    function tri(a, b, c) {
      const ua = uv(a), ub = uv(b), uc = uv(c);
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      nrm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      uvs.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
      if (col) cols.push(col[0], col[1], col[2], col[0], col[1], col[2], col[0], col[1], col[2]);
    }
    for (let i = 1; i < verts.length - 1; i++) tri(verts[0], verts[i], verts[i + 1]);
    this.chunks.push({ mat: mat, pos: pos, nrm: nrm, uvs: uvs, cols: cols, ink: opt.ink, noOutline: opt.noOutline });
  };
  Bag.prototype.quad = function (mat, a, b, c, d, opt) {
    this.face(mat, [a, b, c, d], opt);
  };
  Bag.prototype.build = function () {
    const T = THREE();
    const g = new T.Group();
    if (this._bevels) {
      const self = this;
      this._bevels.forEach(function (bv) {
        const pos = [], nrm = [], uvs = [];
        for (let i = 0; i < bv.outer.length; i++) {
          const j = (i + 1) % bv.outer.length;
          const a = bv.outer[i], b = bv.outer[j], c = bv.inner[j], d = bv.inner[i];
          const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
          const e2x = d[0] - a[0], e2y = d[1] - a[1], e2z = d[2] - a[2];
          let bx = e1y * e2z - e1z * e2y, by = e1z * e2x - e1x * e2z, bz = e1x * e2y - e1y * e2x;
          const bl = Math.hypot(bx, by, bz) || 1;
          bx /= bl; by /= bl; bz /= bl;
          function tri(p, q, r) {
            pos.push(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2]);
            nrm.push(bx, by, bz, bx, by, bz, bx, by, bz);
            uvs.push(0, 0, 0, 0, 0, 0);
          }
          tri(a, b, c); tri(a, c, d);
        }
        self.chunks.push({ mat: bv.mat, pos: pos, nrm: nrm, uvs: uvs, cols: [], ink: bv.opt && bv.opt.ink, noOutline: true });
      });
    }
    /* Merge chunks that share a material. */
    const by = [];
    this.chunks.forEach(function (ch) {
      let found = null;
      for (let i = 0; i < by.length; i++) {
        if (by[i].mat === ch.mat && by[i].ink === ch.ink && by[i].noOutline === ch.noOutline) { found = by[i]; break; }
      }
      if (!found) { found = { mat: ch.mat, ink: ch.ink, noOutline: ch.noOutline, pos: [], nrm: [], uvs: [], cols: [] }; by.push(found); }
      found.pos.push.apply(found.pos, ch.pos);
      found.nrm.push.apply(found.nrm, ch.nrm);
      found.uvs.push.apply(found.uvs, ch.uvs);
      found.cols.push.apply(found.cols, ch.cols);
    });
    by.forEach(function (ch) {
      if (!ch.pos.length) return;
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(ch.pos, 3));
      geo.setAttribute("normal", new T.Float32BufferAttribute(ch.nrm, 3));
      geo.setAttribute("uv", new T.Float32BufferAttribute(ch.uvs, 2));
      if (ch.cols.length) geo.setAttribute("color", new T.Float32BufferAttribute(ch.cols, 3));
      const mesh = new T.Mesh(geo, ch.mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (ch.noOutline) mesh.userData.noOutline = true;
      if (ch.ink != null) mesh.userData.inkWidth = ch.ink;
      g.add(mesh);
    });
    return g;
  };

  /* Side panel in the YZ plane with trapezoid arch holes, extruded along X. */
  function sidePanel(xInner, xOuter, outline, holes, mat, opt) {
    const T = THREE();
    const bag = new Bag();
    const sign = xOuter >= xInner ? 1 : -1;
    const contour = outline.map(function (p) { return new T.Vector2(p[0], p[1]); });
    const holeV = holes.map(function (h) { return h.map(function (p) { return new T.Vector2(p[0], p[1]); }); });
    let tris = [];
    try { tris = T.ShapeUtils.triangulateShape(contour, holeV); } catch (e) { tris = []; }
    const all = outline.slice();
    const offsets = [0];
    holes.forEach(function (h) { offsets.push(all.length); all.push.apply(all, h); });
    function P(i, x) { return [x, all[i][1], all[i][0]]; } /* outline stored as [z,y] */
    /* Map triangulateShape indices: first contour, then holes. */
    const indexOf = function (shapeIdx) { return shapeIdx; };
    tris.forEach(function (t) {
      const a = P(t[0], xOuter), b = P(t[1], xOuter), c = P(t[2], xOuter);
      bag.face(mat, [a, b, c], Object.assign({ out: [sign, 0, 0] }, opt || {}));
      const a2 = P(t[0], xInner), b2 = P(t[1], xInner), c2 = P(t[2], xInner);
      bag.face(mat, [a2, c2, b2], Object.assign({ out: [-sign, 0, 0] }, opt || {}));
    });
    function wall(loop, inward) {
      for (let i = 0, n = loop.length; i < n; i++) {
        const j = (i + 1) % n;
        const z0 = loop[i][0], y0 = loop[i][1], z1 = loop[j][0], y1 = loop[j][1];
        const a = [xOuter, y0, z0], b = [xOuter, y1, z1], c = [xInner, y1, z1], d = [xInner, y0, z0];
        bag.face(mat, inward ? [a, d, c, b] : [a, b, c, d], opt);
      }
    }
    wall(outline, false);
    holes.forEach(function (h) { wall(h, true); });
    return bag.build();
  }

  /* ---------- the truck ---------- */
  G.buildCyberToaster = function (mats) {
    applyPhotoMats(mats);
    const T = THREE();
    const g = new T.Group();

    /* Real Cybertruck proportions, in meters, then * S. */
    const LEN = 5.68, WB = 3.81;
    const frontOH = 0.88, rearOH = LEN - WB - frontOH; /* 0.99 */
    const zF = m(LEN * 0.5);
    const zR = m(-LEN * 0.5);
    const zApex = zF - m(LEN * 0.42);
    const zCowl = zF - m(LEN * 0.28);
    const zCab = zF - m(LEN * 0.55);
    const zFW = zF - m(frontOH);
    const zRW = zR + m(rearOH);

    /* Stage 2: more ground clearance, 10% bigger tires, ~16% wider body
       so the chase view reads wide and low, not like a tall pickup box. */
    const yRocker = m(0.50);
    const yBelt = m(1.14);
    const yHood = m(1.14);       /* nose / hood leading edge, at the belt */
    const yApex = m(1.86);
    const yTail = m(1.30);       /* cap top */
    const yTon = m(1.22);        /* almost-flat tonneau, just below the rails */
    const yCapBot = m(1.135);    /* cap ~0.165m, ~40% of the 0.395m tailgate */
    const yGateBot = m(0.74);
    const yBumpBot = m(0.42);
    const yBumpTop = m(0.70);

    const wBelt = m(1.18);
    const wNose = m(1.14);
    const wApex = m(0.78);
    const wTail = m(1.06);
    const wGate = m(1.16);
    const wCap = m(1.16);

    const tireR = m(0.4895);     /* 10% bigger than 0.445 */
    const tireW = m(0.355);
    /* Arch cutout: clears the tire (top at 0.979) but stays below the belt
       (1.14) so the trim band is short, like the poster — not a tall wing. */
    const archTop = m(1.05);
    const archHalfTop = m(0.44);
    const archHalfBot = m(0.58);

    /* Heights along the rear slope (apex -> tail). */
    function yOnSail(z) {
      return yApex + (yTail - yApex) * ((zApex - z) / (zApex - zR));
    }
    function wOnSail(z) {
      return wApex + (wTail - wApex) * ((zApex - z) / (zApex - zR));
    }
    /* Heights along the front slope (nose -> apex). */
    function yOnHood(z) {
      return yHood + (yApex - yHood) * ((zF - z) / (zF - zApex));
    }
    function wOnHood(z) {
      return wNose + (wApex - wNose) * ((zF - z) / (zF - zApex));
    }

    const yCowl = yOnHood(zCowl);
    const wCowl = wOnHood(zCowl);
    const yCab = yOnSail(zCab);
    const wCab = wOnSail(zCab);

    /* Brushed stainless maps: fine irregular horizontal streaks (low contrast
       so they never alias into garage-door ribs), a soft diagonal sun band,
       and a light ink hatch for the shade side (poster style). */
    function paintBrushBase(ctx, w, h, base) {
      ctx.fillStyle = base || "#d6d8de";
      ctx.fillRect(0, 0, w, h);
      /* Many irregular 1px streaks, no regular period. */
      for (let i = 0; i < 520; i++) {
        const y = Math.random() * h;
        const a = 0.018 + Math.random() * 0.035;
        ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255," + a + ")" : "rgba(80,82,90," + a + ")";
        const thick = Math.random() > 0.85 ? 2 : 1;
        ctx.fillRect(0, y, w, thick);
      }
    }
    function addSunBand(ctx, w, h, strength) {
      /* Soft darkening on the opposite diagonal so the highlight reads. */
      ctx.save();
      ctx.translate(w * 0.72, h * 0.68);
      ctx.rotate(-0.48);
      const dim = ctx.createLinearGradient(0, -h * 0.7, 0, h * 0.5);
      dim.addColorStop(0, "rgba(70,74,84,0)");
      dim.addColorStop(0.45, "rgba(70,74,84,0.06)");
      dim.addColorStop(1, "rgba(60,64,74,0.16)");
      ctx.fillStyle = dim;
      ctx.fillRect(-w * 1.2, -h * 1.2, w * 3, h * 2.4);
      ctx.restore();
      /* Soft diagonal sun swipe, photo-like, still cel. */
      ctx.save();
      ctx.translate(w * 0.38, h * 0.38);
      ctx.rotate(-0.48);
      const band = ctx.createLinearGradient(0, -h * 0.50, 0, h * 0.50);
      const s = strength || 0.32;
      band.addColorStop(0, "rgba(255,255,255,0)");
      band.addColorStop(0.32, "rgba(255,255,255," + (s * 0.35).toFixed(3) + ")");
      band.addColorStop(0.48, "rgba(255,255,255," + s.toFixed(3) + ")");
      band.addColorStop(0.58, "rgba(255,255,255," + (s * 0.50).toFixed(3) + ")");
      band.addColorStop(0.78, "rgba(255,255,255,0)");
      band.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = band;
      ctx.fillRect(-w * 1.2, -h * 1.2, w * 3, h * 2.4);
      ctx.restore();
    }
    function addInkHatch(ctx, w, h) {
      ctx.strokeStyle = "rgba(36,38,46,0.15)";
      ctx.lineWidth = 1.2;
      const step = 10;
      for (let i = -h; i < w + h; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + h * 0.92, h);
        ctx.stroke();
      }
    }
    function steelTex(kind) {
      const w = 1024, h = kind === "gate" ? 512 : 1024;
      const { c, ctx } = G.makeCanvas(w, h);
      if (G.isCel && G.isCel()) {
        /* Cel stainless: flat cool grey + ONE crisp diagonal highlight stripe. */
        ctx.fillStyle = "#dfe3ec";
        ctx.fillRect(0, 0, w, h);
        if (kind !== "shade") {
          ctx.save();
          ctx.translate(w * 0.42, h * 0.40);
          ctx.rotate(-0.55);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(-w * 1.5, -h * 0.075, w * 3, h * 0.15);
          ctx.fillRect(-w * 1.5, h * 0.13, w * 3, h * 0.035);
          ctx.restore();
        }
      } else {
        paintBrushBase(ctx, w, h, kind === "shade" ? "#c8cad0" : "#d8dae0");
        if (kind === "gate") addSunBand(ctx, w, h, 0.62);
        else if (kind === "lit") addSunBand(ctx, w, h, 0.36);
        else if (kind === "shade") addInkHatch(ctx, w, h);
      }
      const tx = G.texLinear(c);
      tx.anisotropy = 16;
      tx.wrapS = tx.wrapT = T.ClampToEdgeWrapping;
      return tx;
    }
    const realBody = G.isReal && G.isReal();
    const brushMaps = (realBody && G.makeBrushSteelMaps) ? G.makeBrushSteelMaps() : null;
    function pbrSteel(mapKind, extra) {
      /* TKS overhaul: less mirror-like, brighter brushed stainless so the
         body stays light silver from the chase camera instead of reflecting
         the dark ground and reading charcoal grey. */
      const mat = new T.MeshPhysicalMaterial(Object.assign({
        color: 0xe7eaec, metalness: 0.66, roughness: 0.28,
        envMap: G.envMap || null, envMapIntensity: 1.05,
        clearcoat: 0.22, clearcoatRoughness: 0.3,
        map: null,
        roughnessMap: null,
        side: T.DoubleSide,
      }, extra || {}));
      mat.userData.baseEI = mat.envMapIntensity;
      (G._heroSteel = G._heroSteel || []).push(mat);
      if (G._heroSteel.length > 64) G._heroSteel.splice(0, G._heroSteel.length - 64);
      if (G.applyHeroSteelEnv) G.applyHeroSteelEnv([mat]);
      return mat;
    }
    const steelMat = realBody ? pbrSteel("lit") : new T.MeshBasicMaterial({
      color: 0xffffff, vertexColors: true, toneMapped: false, side: T.DoubleSide,
    });
    const steelSideLit = realBody ? pbrSteel("lit") : new T.MeshBasicMaterial({
      color: 0xffffff, map: steelTex("lit"), vertexColors: true, toneMapped: false, side: T.DoubleSide,
    });
    const steelSideShade = realBody ? pbrSteel("shade", { roughness: 0.34, envMapIntensity: 1.15, color: 0xf2f0ea }) : new T.MeshBasicMaterial({
      color: 0xffffff, map: steelTex("shade"), vertexColors: true, toneMapped: false, side: T.DoubleSide,
    });
    const gateBrush = realBody ? pbrSteel("gate", { roughness: 0.28 }) : new T.MeshBasicMaterial({
      color: 0xffffff, map: steelTex("gate"), toneMapped: false,
    });
    [steelMat, steelSideLit, steelSideShade, gateBrush].forEach(function (m) {
      m.userData.celSteel = !realBody;
      if (!realBody) m.color.set(0xcfd4de);
    });
    const sideMaps = { lit: steelSideLit, shade: steelSideShade };
    const clad = realBody
      ? new T.MeshStandardMaterial({ color: 0x3a3e44, roughness: 0.55, metalness: 0.4, envMap: G.envMap || null })
      : new T.MeshBasicMaterial({ color: 0x4e5258, toneMapped: false });
    const cladDk = realBody
      ? new T.MeshStandardMaterial({ color: 0x2a2d32, roughness: 0.6, metalness: 0.35 })
      : new T.MeshBasicMaterial({ color: 0x3a3d42, toneMapped: false });
    const cladLt = realBody
      ? new T.MeshStandardMaterial({ color: 0x4a4e54, roughness: 0.5, metalness: 0.4 })
      : new T.MeshBasicMaterial({ color: 0x5c6066, toneMapped: false });
    const inkBlk = realBody
      ? new T.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.7, metalness: 0.2 })
      : new T.MeshBasicMaterial({ color: 0x0c0c10, toneMapped: false });
    const glassMat = realBody
      ? new T.MeshPhysicalMaterial({
          color: 0x7a90a8, metalness: 0.05, roughness: 0.06, transparent: true, opacity: 0.38,
          envMap: G.envMap || null, envMapIntensity: 1.4, clearcoat: 1, clearcoatRoughness: 0.05,
          ior: 1.45, side: T.DoubleSide,
        })
      : new T.MeshBasicMaterial({
      color: 0x6474a0, toneMapped: false, side: T.DoubleSide,
    });
    const ledW = realBody
      ? new T.MeshStandardMaterial({ color: 0xf6f8ff, emissive: 0xf4f7ff, emissiveIntensity: 3.6, roughness: 0.22, metalness: 0.1 })
      : new T.MeshBasicMaterial({ color: 0xf6f8ff, toneMapped: false });
    const ledR = realBody
      ? new T.MeshStandardMaterial({ color: 0xff1a1a, emissive: 0xff1a1a, emissiveIntensity: 4.2, roughness: 0.25, metalness: 0.1 })
      : new T.MeshBasicMaterial({ color: 0xff1a1a, toneMapped: false });
    const railMat = realBody
      ? new T.MeshStandardMaterial({ color: 0x3a3e4e, roughness: 0.45, metalness: 0.55, envMap: G.envMap || null })
      : new T.MeshBasicMaterial({ color: 0x4e5268, toneMapped: false });
    const tonneauMat = realBody
      ? new T.MeshStandardMaterial({
          color: 0xffffff,
          map: G.makeTonneauTexture ? G.makeTonneauTexture() : null,
          roughness: 0.78, metalness: 0.08,
        })
      : new T.MeshBasicMaterial({
      color: 0xffffff,
      map: G.makeTonneauTexture ? G.makeTonneauTexture() : null,
      toneMapped: false,
    });
    tonneauMat.userData.celOK = true;
    if (tonneauMat.map) {
      tonneauMat.map.wrapS = tonneauMat.map.wrapT = T.RepeatWrapping;
      tonneauMat.map.repeat.set(1, 4);
    }

    const bag = new Bag();
    const optS = {
      cel: !realBody, uvScale: 0.10, ink: 0.22, sideMaps: realBody ? null : sideMaps,
      uvFit: "side", uvBounds: { z0: zR, z1: zF, y0: yRocker, y1: yApex },
    };
    const optC = { ink: 0.10 };

    function V(x, y, z) { return [x, y, z]; }

    /* ---- named body points (meters already scaled) ---- */
    /* Hood front edge */
    const HF_L = V(-wNose, yHood, zF), HF_R = V(wNose, yHood, zF);
    /* Apex ridge */
    const AP_L = V(-wApex, yApex, zApex), AP_R = V(wApex, yApex, zApex);
    /* Cowl / windshield bottom (on the hood plane) */
    const CW_L = V(-wCowl, yCowl, zCowl), CW_R = V(wCowl, yCowl, zCowl);
    /* Cab rear roof */
    const CR_L = V(-wCab, yCab, zCab), CR_R = V(wCab, yCab, zCab);
    /* Tail top (cap / rail rear) */
    const TT_L = V(-wTail, yTail, zR), TT_R = V(wTail, yTail, zR);
    /* Belt */
    const BF_L = V(-wBelt, yBelt, zF), BF_R = V(wBelt, yBelt, zF);
    const BCw_L = V(-wBelt, yBelt, zCowl), BCw_R = V(wBelt, yBelt, zCowl);
    const BA_L = V(-wBelt, yBelt, zApex), BA_R = V(wBelt, yBelt, zApex);
    const BC_L = V(-wBelt, yBelt, zCab), BC_R = V(wBelt, yBelt, zCab);
    const BT_L = V(-wGate, yBelt, zR), BT_R = V(wGate, yBelt, zR);

    /* 1. Hood — one flat plane from the nose to the cowl. */
    bag.face(steelMat, [HF_L, HF_R, CW_R, CW_L], Object.assign({}, optS, { out: [0, 1, 0.4] }));
    /* 2. Windshield surround lives on the same plane; glass sits on top. The
       stainless fills the plane so the A-pillars (sides) are the side panels. */
    bag.face(steelMat, [CW_L, CW_R, AP_R, AP_L], Object.assign({}, optS, { out: [0, 1, 0.4] }));
    /* 3. Cab roof, apex to C-pillar, slight downward slope, flat-ish top. */
    bag.face(steelMat, [AP_L, AP_R, CR_R, CR_L], Object.assign({}, optS, { out: [0, 1, 0] }));

    /* 4. Front side panels (belt to hood / A-pillar / B-pillar). */
    bag.face(steelMat, [BF_L, BCw_L, CW_L, HF_L], Object.assign({}, optS, { out: [-1, 0, 0] }));
    bag.face(steelMat, [BF_R, HF_R, CW_R, BCw_R], Object.assign({}, optS, { out: [1, 0, 0] }));
    bag.face(steelMat, [BCw_L, BA_L, AP_L, CW_L], Object.assign({}, optS, { out: [-1, 0.15, 0] }));
    bag.face(steelMat, [BCw_R, CW_R, AP_R, BA_R], Object.assign({}, optS, { out: [1, 0.15, 0] }));

    /* 5. Rear cab side + sail panels (B-pillar to tail). */
    bag.face(steelMat, [BA_L, BC_L, CR_L, AP_L], Object.assign({}, optS, { out: [-1, 0.15, 0] }));
    bag.face(steelMat, [BA_R, AP_R, CR_R, BC_R], Object.assign({}, optS, { out: [1, 0.15, 0] }));
    bag.face(steelMat, [BC_L, BT_L, TT_L, CR_L], Object.assign({}, optS, { out: [-1, 0.15, 0] }));
    bag.face(steelMat, [BC_R, CR_R, TT_R, BT_R], Object.assign({}, optS, { out: [1, 0.15, 0] }));

    /* 6. Rear stainless tailgate — ONE wide short rectangle. */
    const GT_L = V(-wGate, yCapBot, zR), GT_R = V(wGate, yCapBot, zR);
    const GB_L = V(-wGate, yGateBot, zR), GB_R = V(wGate, yGateBot, zR);
    bag.face(gateBrush, [GB_L, GB_R, GT_R, GT_L], {
      out: [0, 0, -1], ink: 0.22, uvFit: "gate",
      uvBounds: { x0: -wGate, x1: wGate, y0: yGateBot, y1: yCapBot },
    });
    /* Side returns wrapping the tailgate corners. */
    const gateDepth = m(0.06);
    bag.face(steelMat, [GB_L, GT_L, V(-wGate, yCapBot, zR + gateDepth), V(-wGate, yGateBot, zR + gateDepth)], Object.assign({}, optS, { out: [-1, 0, 0] }));
    bag.face(steelMat, [GB_R, V(wGate, yGateBot, zR + gateDepth), V(wGate, yCapBot, zR + gateDepth), GT_R], Object.assign({}, optS, { out: [1, 0, 0] }));

    /* Thin black reveal around the tailgate. */
    const rev = m(0.012);
    bag.face(inkBlk, [
      V(-wGate - rev, yCapBot + rev, zR - m(0.004)),
      V(wGate + rev, yCapBot + rev, zR - m(0.004)),
      V(wGate + rev, yCapBot, zR - m(0.004)),
      V(-wGate - rev, yCapBot, zR - m(0.004))
    ], { noOutline: true, out: [0, 0, -1] });
    bag.face(inkBlk, [
      V(-wGate - rev, yGateBot, zR - m(0.004)),
      V(wGate + rev, yGateBot, zR - m(0.004)),
      V(wGate + rev, yGateBot - rev, zR - m(0.004)),
      V(-wGate - rev, yGateBot - rev, zR - m(0.004))
    ], { noOutline: true, out: [0, 0, -1] });

    /* 7. Stainless body sides with trapezoid ARCH CUTS. The dark cladding
       is only a thin rocker that continues as a thin flush trim around
       each arch — not separate hanging flare boxes. */
    const yLow = m(0.66); /* top of the thin rocker / bottom of the stainless */
    function zAtY(zTop, yTop, zBot, yBot, y) {
      const tt = (y - yTop) / ((yBot - yTop) || 1);
      return zTop + (zBot - zTop) * tt;
    }
    /* Notched outline in (z, y), CCW, for a panel from yBot to yBelt.
       Arch notches rise from yBot to archTop. */
    function notchedOutline(yBot) {
      const pts = [];
      function notch(zC) {
        const zFt = zC + archHalfTop, zRt = zC - archHalfTop;
        const zFb = zC + archHalfBot, zRb = zC - archHalfBot;
        const zFl = zAtY(zFt, archTop, zFb, yRocker, yBot);
        const zRl = zAtY(zRt, archTop, zRb, yRocker, yBot);
        pts.push([zFl, yBot]);
        pts.push([zFt, archTop]);
        pts.push([zRt, archTop]);
        pts.push([zRl, yBot]);
      }
      pts.push([zF - m(0.02), yBot]);
      notch(zFW);
      notch(zRW);
      pts.push([zR + m(0.04), yBot]);
      pts.push([zR + m(0.04), yBelt]);
      pts.push([zF - m(0.02), yBelt]);
      return pts;
    }
    function addNotchedSteel(sign, yBot) {
      const outline = notchedOutline(yBot);
      const contour = outline.map(function (p) { return new T.Vector2(p[0], p[1]); });
      let tris = [];
      try { tris = T.ShapeUtils.triangulateShape(contour, []); } catch (e) { tris = []; }
      const x = sign * wBelt;
      if (!tris.length) {
        /* Fallback: three rectangles so a failed triangulate never leaves a hole. */
        const zMidF = zFW - archHalfTop, zMidR = zRW + archHalfTop;
        bag.face(steelMat, [V(x, yBelt, zF - m(0.02)), V(x, yBot, zF - m(0.02)), V(x, yBot, zMidF), V(x, yBelt, zMidF)], Object.assign({}, optS, { out: [sign, 0, 0] }));
        bag.face(steelMat, [V(x, yBelt, zMidF), V(x, yBot, zMidF), V(x, yBot, zMidR), V(x, yBelt, zMidR)], Object.assign({}, optS, { out: [sign, 0, 0] }));
        bag.face(steelMat, [V(x, yBelt, zMidR), V(x, yBot, zMidR), V(x, yBot, zR + m(0.04)), V(x, yBelt, zR + m(0.04))], Object.assign({}, optS, { out: [sign, 0, 0] }));
        return;
      }
      tris.forEach(function (tr) {
        const a = outline[tr[0]], b = outline[tr[1]], c = outline[tr[2]];
        bag.face(steelMat, [
          V(x, a[1], a[0]), V(x, b[1], b[0]), V(x, c[1], c[0])
        ], Object.assign({}, optS, { out: [sign, 0, 0] }));
      });
    }
    addNotchedSteel(-1, yLow);
    addNotchedSteel(1, yLow);

    g.add(bag.build());

    /* ---- dark charcoal rear cap, full width, sitting on the tailgate.
       This band is the photo's defining rear feature: ~35-40% of the
       tailgate height, with the thin red light on the seam. ---- */
    const capMat = new T.MeshBasicMaterial({ color: 0x9a9eb4, toneMapped: false });
    const capMatDk = new T.MeshBasicMaterial({ color: 0x6a6e84, toneMapped: false });
    const capBag = new Bag();
    const capZ = zR - m(0.02);
    const capFrontZ = zR + m(0.16);
    const capTop = yTail;
    const capBot = yCapBot;
    /* Rear face of the cap (the lip you see above the tailgate). */
    capBag.quad(capMat, V(-wCap, capBot, capZ), V(wCap, capBot, capZ), V(wCap, capTop, capZ), V(-wCap, capTop, capZ), { out: [0, 0, -1], ink: 0.08 });
    /* Top of the cap, a shallow lip over the tonneau's rear edge. */
    capBag.quad(capMatDk, V(-wCap, capTop, capZ), V(wCap, capTop, capZ), V(wCap, capTop, capFrontZ), V(-wCap, capTop, capFrontZ), { out: [0, 1, 0] });
    /* Front lip onto the sloped tonneau — a thin drop, not a tall step. */
    const capLip = yTail - m(0.04);
    capBag.quad(capMatDk, V(-wCap, capTop, capFrontZ), V(wCap, capTop, capFrontZ), V(wCap, capLip, capFrontZ), V(-wCap, capLip, capFrontZ), { out: [0, 0, 1] });
    capBag.quad(capMat, V(-wCap, capLip, capFrontZ), V(wCap, capLip, capFrontZ), V(wCap, capBot, capZ), V(-wCap, capBot, capZ), { out: [0, -1, 0] });
    /* Ends */
    capBag.quad(capMat, V(-wCap, capBot, capZ), V(-wCap, capTop, capZ), V(-wCap, capTop, capFrontZ), V(-wCap, capLip, capFrontZ), { out: [-1, 0, 0] });
    capBag.quad(capMat, V(wCap, capBot, capZ), V(wCap, capLip, capFrontZ), V(wCap, capTop, capFrontZ), V(wCap, capTop, capZ), { out: [1, 0, 0] });
    const capMesh = capBag.build();
    g.add(capMesh);

    /* Thin red light bar along the cap / tailgate seam, proud of the cap. */
    const ledRear = box(wCap * 2 - m(0.08), m(0.024), m(0.026), ledR, 0, capBot - m(0.006), zR - m(0.030));
    ledRear.castShadow = false;
    ledRear.userData.noOutline = true;
    g.add(ledRear);
    /* Soft glow plane. */
    const glow = new T.Mesh(
      new T.PlaneGeometry(wCap * 2 + m(0.02), m(0.04)),
      new T.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.28, depthWrite: false, toneMapped: false, side: T.DoubleSide })
    );
    glow.position.set(0, capBot - m(0.004), zR - m(0.04));
    glow.userData.noOutline = true;
    glow.castShadow = false;
    g.add(glow);

    /* ---- ONE sloped plane from the cab roof down to the cap.
       From behind, the roof / rear glass / tonneau read as a single slant,
       with the rails sitting on top — no stacked steps. ---- */
    const tonZ0 = zCab;
    const tonZ1 = capFrontZ + m(0.01);
    function yOnBed(z) {
      const tt = (zCab - z) / ((zCab - capFrontZ) || 1);
      const y0 = yCab - m(0.025);
      const y1 = yTail - m(0.028);
      return y0 + (y1 - y0) * tt;
    }
    function wOnBed(z) {
      const tt = (zCab - z) / ((zCab - capFrontZ) || 1);
      const w0 = wCab - m(0.04);
      const w1 = wTail - m(0.05);
      return w0 + (w1 - w0) * tt;
    }
    const tonW = wOnBed((tonZ0 + tonZ1) * 0.5);
    tonneauMat.color.setHex(0xffffff); /* texture alone = cel charcoal, not a black slab */
    tonneauMat.side = T.DoubleSide;

    const bedBag = new Bag();
    /* Rear-cab glass, lying IN the same sloped plane (the far end from chase). */
    const gz1 = zCab - m(0.28);
    bedBag.quad(glassMat,
      V(-wOnBed(zCab) + m(0.02), yOnBed(zCab), zCab),
      V(wOnBed(zCab) - m(0.02), yOnBed(zCab), zCab),
      V(wOnBed(gz1) - m(0.02), yOnBed(gz1), gz1),
      V(-wOnBed(gz1) + m(0.02), yOnBed(gz1), gz1),
      { out: [0, 1, 0.2], noOutline: true });
    /* Ribbed tonneau, same plane, running to the cap. */
    const bedBounds = { x0: -wOnBed(tonZ1) - m(0.2), x1: wOnBed(tonZ1) + m(0.2), z0: gz1, z1: tonZ1 };
    bedBag.quad(tonneauMat,
      V(-wOnBed(gz1), yOnBed(gz1), gz1),
      V(wOnBed(gz1), yOnBed(gz1), gz1),
      V(wOnBed(tonZ1), yOnBed(tonZ1), tonZ1),
      V(-wOnBed(tonZ1), yOnBed(tonZ1), tonZ1),
      { out: [0, 1, 0.2], ink: 0.05, uvFit: "bed", uvBounds: bedBounds });
    /* Thin side edges so the plane has a lip, not a paper cut. */
    const bedEdge = new T.MeshBasicMaterial({ color: 0xb8bac0, toneMapped: false, side: T.DoubleSide });
    [-1, 1].forEach(function (s) {
      const yOff = -m(0.03);
      bedBag.quad(bedEdge,
        V(s * wOnBed(zCab), yOnBed(zCab), zCab),
        V(s * wOnBed(tonZ1), yOnBed(tonZ1), tonZ1),
        V(s * wOnBed(tonZ1), yOnBed(tonZ1) + yOff, tonZ1),
        V(s * wOnBed(zCab), yOnBed(zCab) + yOff, zCab),
        { out: [s, 0, 0], ink: 0.04 });
    });
    g.add(bedBag.build());

    /* Rails follow the bed slope, sitting just above the plane. */
    const railH = m(0.055), railW = m(0.07);
    const railZ0 = gz1 - m(0.04), railZ1 = capFrontZ - m(0.04);
    const railLen = Math.hypot(railZ0 - railZ1, yOnBed(railZ0) - yOnBed(railZ1));
    const railLift = m(0.085);
    const railMidZ = (railZ0 + railZ1) * 0.5;
    const railMidY = yOnBed(railMidZ) + railLift + railH * 0.5;
    const railPitch = -Math.atan2(yOnBed(railZ0) - yOnBed(railZ1), railZ0 - railZ1);
    const railX = wOnBed(railMidZ) - m(0.03);
    const railTopMat = new T.MeshBasicMaterial({ color: 0x8a8ea4, toneMapped: false });
    [-railX, railX].forEach(function (x) {
      const rail = box(railW, railH, railLen, railMat, x, railMidY, railMidZ, railPitch, 0, 0);
      rail.userData.inkWidth = 0.065;
      g.add(rail);
      const rTop = box(railW + m(0.004), m(0.012), railLen, railTopMat, x, railMidY + railH * 0.48, railMidZ, railPitch, 0, 0);
      rTop.userData.inkWidth = 0.04;
      g.add(rTop);
    });
    /* Two proud black crossbars on the sloped plane. */
    [0.30, 0.84].forEach(function (tt) {
      const z = railZ0 + (railZ1 - railZ0) * tt;
      const barH = m(0.075), barD = m(0.11);
      const barY = yOnBed(z) + railLift + railH + barH * 0.5 + m(0.008);
      const barW = wOnBed(z) * 2 - m(0.02);
      const bar = box(barW, barH, barD, railMat, 0, barY, z, railPitch, 0, 0);
      bar.userData.inkWidth = 0.075;
      g.add(bar);
      const top = box(barW + m(0.006), m(0.014), barD + m(0.006), railTopMat, 0, barY + barH * 0.48, z, railPitch, 0, 0);
      top.userData.inkWidth = 0.05;
      g.add(top);
    });

    /* ---- windshield and side glass, inset ---- */
    function insetQuad(a, b, c, d, along, mat) {
      /* Shrink toward centroid a little and push along the average normal. */
      const pts = [a, b, c, d];
      const cx = (a[0] + b[0] + c[0] + d[0]) / 4;
      const cy = (a[1] + b[1] + c[1] + d[1]) / 4;
      const cz = (a[2] + b[2] + c[2] + d[2]) / 4;
      const shrink = 0.04;
      const q = pts.map(function (p) {
        return [
          p[0] + (cx - p[0]) * shrink + (along[0] || 0),
          p[1] + (cy - p[1]) * shrink + (along[1] || 0),
          p[2] + (cz - p[2]) * shrink + (along[2] || 0)
        ];
      });
      const gbag = new Bag();
      gbag.face(mat, q, { noOutline: true });
      const mesh = gbag.build();
      mesh.traverse(function (o) { if (o.isMesh) { o.castShadow = false; o.userData.noOutline = true; } });
      return mesh;
    }
    /* Windshield — inset along the hood-plane normal (up and forward). */
    const nHood = (function () {
      const len = Math.hypot(0, (zF - zApex), -(yApex - yHood)) || 1;
      /* Approximate: plane is y = y(z), normal ~ (0, dz, -dy) wait. */
      const dy = yApex - yHood, dz = zApex - zF; /* dz < 0 */
      /* Plane points with y increasing as z decreases. Normal pointing outward (up): */
      const nn = Math.hypot(0, -dz, dy) || 1; /* cross of (1,0,0) x (0, dy, dz) = (0, -dz, dy)  -dz > 0 */
      return [0, (-dz) / nn * m(0.012) / m(1), dy / nn * m(0.012) / m(1)];
    })();
    /* Simpler: push a couple of centimeters along (0, 0.7, 0.4) */
    const wind = insetQuad(CW_L, CW_R, AP_R, AP_L, [0, m(0.012), m(0.006)], glassMat);
    g.add(wind);

    /* Side windows: two panes per side, A-to-B and B-to-C, with a B-pillar. */
    function lerp3(a, b, t) {
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }
    function sideWindow(sign) {
      /* Long, tall trapezoid following the roof, lower edge on the beltline,
         starting at the A-pillar (well forward, near the nose) and running
         back past the B-pillar to behind the rear door. */
      const zWinF = zCowl + m(0.36); /* A-pillar a little closer to the nose */
      const zWinR = zF - m(LEN * 0.66); /* behind the rear door, on the sail */
      function ptAt(z, yOff, xOff) {
        let y, w;
        if (z >= zApex) { y = yOnHood(z); w = wOnHood(z); }
        else { y = yOnSail(z); w = wOnSail(z); }
        return V(sign * (w + xOff), y + yOff, z);
      }
      function sillAt(z) {
        return V(sign * (wBelt + m(0.016)), yBelt + m(0.03), z);
      }
      const shrink = 0.04;
      /* Reuse insetQuad but pass already-placed corners; a local shrink is fine. */
      const sillF = sillAt(zWinF);
      const sillB = sillAt(zApex);
      const sillR = sillAt(zWinR);
      const topF = ptAt(zWinF, -m(0.05), m(0.012));
      const topB = ptAt(zApex, -m(0.055), m(0.012));
      const topR = ptAt(zWinR, -m(0.05), m(0.012));
      g.add(insetQuad(sillF, sillB, topB, topF, [sign * m(0.016), 0, 0], glassMat));
      g.add(insetQuad(sillB, sillR, topR, topB, [sign * m(0.016), 0, 0], glassMat));
      const ph = topB[1] - sillB[1];
      const pillar = box(m(0.035), ph, m(0.055), clad,
        sillB[0] + sign * m(0.01), sillB[1] + ph * 0.5, sillB[2]);
      pillar.userData.noOutline = true;
      g.add(pillar);
    }
    sideWindow(-1);
    sideWindow(1);

    /* Dark cab interior so windows don't look hollow. */
    const intMat = new T.MeshBasicMaterial({ color: 0x121316, toneMapped: false });
    const interior = box(wBelt * 1.4, (yApex - yBelt) * 0.7, Math.abs(zCowl - zCab) - m(0.15),
      intMat, 0, yBelt + (yApex - yBelt) * 0.4, (zCowl + zCab) * 0.5);
    interior.userData.noOutline = true;
    interior.castShadow = false;
    g.add(interior);
    /* Thin dark fillers just inside the rear side glass, ending at the
       cab so they never spill into the bed. */
    const zWinRFill = zF - m(LEN * 0.66);
    [-1, 1].forEach(function (s) {
      const h = (yOnSail((zCab + zWinRFill) * 0.5) - yBelt) * 0.65;
      const fill = box(m(0.05), h, Math.abs(zWinRFill - zCab) - m(0.06), intMat,
        s * (wOnSail((zCab + zWinRFill) * 0.5) - m(0.06)),
        yBelt + m(0.06) + h * 0.5,
        (zCab + zWinRFill) * 0.5);
      fill.userData.noOutline = true;
      fill.castShadow = false;
      g.add(fill);
    });

    /* ---- front light bar: the FACE of the truck. Thick, bright, full-width,
       sitting right at the stainless nose edge, with a soft bloom halo. ---- */
    const ledFrontMat = realBody
      ? new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf4f8ff, emissiveIntensity: 4.0, roughness: 0.2, metalness: 0.05 })
      : new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const ledH = m(0.12), ledY = yHood - ledH * 0.45, ledZ = zF + m(0.035);
    const ledFront = box(wNose * 2 + m(0.14), ledH, m(0.07), ledFrontMat, 0, ledY, ledZ);
    ledFront.castShadow = false;
    ledFront.userData.noOutline = true;
    g.add(ledFront);
    /* Corner wraps so the bar reads from 3/4 and the front. */
    [-1, 1].forEach(function (s) {
      const wrap = box(m(0.06), ledH, m(0.16), ledFrontMat, s * (wNose + m(0.02)), ledY, zF - m(0.04));
      wrap.castShadow = false;
      wrap.userData.noOutline = true;
      g.add(wrap);
    });
    /* Subtle vertical segments, like the real bar's LED cells. */
    const segMat = new T.MeshBasicMaterial({ color: 0xd8dce4, toneMapped: false });
    const barW = wNose * 2 + m(0.14);
    const nSeg = 10;
    for (let i = 1; i < nSeg; i++) {
      const sx = -barW * 0.5 + barW * (i / nSeg);
      const div = box(m(0.007), ledH * 0.86, m(0.018), segMat, sx, ledY, ledZ + m(0.028));
      div.castShadow = false;
      div.userData.noOutline = true;
      g.add(div);
    }
    const haloTex = (function () {
      const { c, ctx } = G.makeCanvas(1024, 128);
      const img = ctx.getImageData(0, 0, 1024, 128);
      const d = img.data;
      for (let y = 0; y < 128; y++) {
        for (let x = 0; x < 1024; x++) {
          const nx = x / 1023, ny = (y - 64) / 64;
          /* Capsule: uniform along the middle, fade at the ends and top/bottom. */
          const end = Math.max(0, (Math.abs(nx - 0.5) - 0.38) / 0.12);
          const vx = Math.max(0, 1 - end * end);
          const vy = Math.max(0, 1 - ny * ny);
          const a = vx * vy;
          const i = (y * 1024 + x) * 4;
          d[i] = 255; d[i+1] = 252; d[i+2] = 255;
          d[i+3] = Math.round(Math.pow(a, 0.85) * 200);
        }
      }
      ctx.putImageData(img, 0, 0);
      const tx = G.texLinear(c);
      return tx;
    })();
    const haloMat = new T.MeshBasicMaterial({
      map: haloTex, transparent: true, opacity: 0.9,
      depthWrite: false, toneMapped: false, side: T.DoubleSide,
    });
    const haloPl = new T.Mesh(
      new T.PlaneGeometry(wNose * 2 + m(0.50), ledH + m(0.22)),
      haloMat
    );
    haloPl.position.set(0, ledY, ledZ + m(0.04));
    haloPl.userData.noOutline = true;
    haloPl.castShadow = false;
    g.add(haloPl);
    const ledFrontGlow = haloPl;

    /* Roof light bar — front edge of the roof, at the apex. */
    const roofBar = box(wApex * 2 - m(0.08), m(0.028), m(0.06), ledW, 0, yApex + m(0.02), zApex + m(0.04));
    roofBar.castShadow = false;
    roofBar.userData.noOutline = true;
    g.add(roofBar);
    g.add(box(wApex * 2 - m(0.04), m(0.016), m(0.08), clad, 0, yApex + m(0.006), zApex + m(0.03)));

    /* ---- lower cladding: front valance, sides with trapezoid arches, rear ---- */
    const thick = m(0.06);
    function archHole(zC) {
      return [
        [zC - archHalfTop, archTop],
        [zC + archHalfTop, archTop],
        [zC + archHalfBot, yRocker + m(0.01)],
        [zC - archHalfBot, yRocker + m(0.01)]
      ];
    }
    /* Thin dark rocker, same height front to rear, interrupted by the arches.
       Continues visually as the arch trim (below). No tall overhang 'cheeks'. */
    const yRockerTop = yLow;
    const trimD = m(0.045); /* a few cm proud of the body skin */
    const trimBand = m(0.055); /* width of the trim around the arch */
    [-1, 1].forEach(function (s) {
      const xO = s * (wBelt + trimD);
      const xI = s * (wBelt - m(0.01));
      function rockerSeg(z0, z1) {
        const lo = z0 > z1 ? z1 : z0, hi = z0 > z1 ? z0 : z1;
        const mid = [
          [hi, yRocker], [lo, yRocker], [lo, yRockerTop], [hi, yRockerTop]
        ];
        g.add(sidePanel(xI, xO, mid, [], clad, optC));
      }
      /* Front overhang rocker (short, only to the front of the front arch). */
      rockerSeg(zF - m(0.04), zFW + archHalfBot);
      /* Mid, between the arches. */
      rockerSeg(zFW - archHalfBot, zRW + archHalfBot);
      /* Rear overhang rocker. */
      rockerSeg(zRW - archHalfBot, zR + m(0.02));
    });

    /* Thin dark lower valance ONLY — a short lip under the light bar.
       The 'face' above it is the stainless hood coming down to the bar. */
    const frontBag = new Bag();
    const fvTop = yHood - ledH * 0.95;   /* just under the light bar */
    const fvBot = fvTop - m(0.20);       /* ~20cm lip, plate just fits */
    const fvZ = zF + m(0.008);
    const fvW = wNose;
    const fvOpt = { noOutline: true };
    frontBag.quad(clad, V(-fvW, fvBot, fvZ), V(fvW, fvBot, fvZ), V(fvW, fvTop, fvZ), V(-fvW, fvTop, fvZ), Object.assign({ out: [0, 0, 1] }, fvOpt));
    frontBag.quad(clad, V(-fvW, fvBot, fvZ), V(-fvW, fvTop, fvZ), V(-fvW, fvTop, zF - m(0.08)), V(-fvW, fvBot, zF - m(0.08)), Object.assign({ out: [-1, 0, 0] }, fvOpt));
    frontBag.quad(clad, V(fvW, fvBot, fvZ), V(fvW, fvBot, zF - m(0.08)), V(fvW, fvTop, zF - m(0.08)), V(fvW, fvTop, fvZ), Object.assign({ out: [1, 0, 0] }, fvOpt));
    /* Sculpted lower lip: an angled splitter face, then a SHELF whose TOP
       faces up (so a high 3/4 camera sees a closed underbody, not the tires). */
    const spH = m(0.12), spFwd = m(0.05), spBack = m(0.78);
    const spBot = fvBot - spH;
    const spZf = fvZ + spFwd;
    const spZb = zF - spBack; /* almost to the front axle */
    /* Angled chin. */
    frontBag.quad(cladLt, V(-fvW, fvBot, fvZ), V(fvW, fvBot, fvZ), V(fvW, spBot, spZf), V(-fvW, spBot, spZf), Object.assign({ out: [0, 0.45, 1] }, fvOpt));
    /* Shelf TOP — this is the face you see looking down under the nose. */
    frontBag.quad(clad, V(-fvW, fvBot, fvZ), V(-fvW, fvBot, spZb), V(fvW, fvBot, spZb), V(fvW, fvBot, fvZ), Object.assign({ out: [0, 1, 0] }, fvOpt));
    /* Shelf bottom. */
    frontBag.quad(cladDk, V(-fvW, spBot, spZf), V(fvW, spBot, spZf), V(fvW, spBot, spZb), V(-fvW, spBot, spZb), Object.assign({ out: [0, -1, 0] }, fvOpt));
    /* Rear bulkhead, just in front of the tires, blocks the through-view. */
    frontBag.quad(cladDk, V(-fvW, spBot, spZb), V(-fvW, fvBot, spZb), V(fvW, fvBot, spZb), V(fvW, spBot, spZb), Object.assign({ out: [0, 0, -1] }, fvOpt));
    frontBag.quad(clad, V(-fvW, fvBot, fvZ), V(-fvW, spBot, spZf), V(-fvW, spBot, spZb), V(-fvW, fvBot, spZb), Object.assign({ out: [-1, 0, 0] }, fvOpt));
    frontBag.quad(clad, V(fvW, fvBot, fvZ), V(fvW, fvBot, spZb), V(fvW, spBot, spZb), V(fvW, spBot, spZf), Object.assign({ out: [1, 0, 0] }, fvOpt));
    g.add(frontBag.build());
    /* Tiny marker lights at the valance corners. */
    const marker = new T.MeshBasicMaterial({ color: 0xffe8a0, toneMapped: false });
    [-1, 1].forEach(function (s) {
      const mk = box(m(0.05), m(0.025), m(0.03), marker, s * (fvW - m(0.12)), fvTop - m(0.05), fvZ + m(0.015));
      mk.castShadow = false;
      mk.userData.noOutline = true;
      g.add(mk);
    });

    /* Rear lower valance between tailgate bottom and bumper top (thin). */
    /* The bumper takes most of this volume. */

    /* Inner wheel wells so arches aren't hollow. Per-side only — a
       full-width front wall was reading as a tall charcoal fascia. */
    [[zFW, archHalfBot], [zRW, archHalfBot]].forEach(function (wh) {
      const zc = wh[0], hb = wh[1];
      const wellX = wBelt - m(0.22);
      const wellH = archTop - yRocker;
      [-1, 1].forEach(function (s) {
        const wall = box(m(0.04), wellH, hb * 2 + m(0.04), cladDk, s * wellX, yRocker + wellH * 0.5, zc);
        wall.userData.noOutline = true;
        g.add(wall);
        function wellBit(sx, sy, sz, x, y, z) {
          const b = box(sx, sy, sz, cladDk, x, y, z);
          b.userData.noOutline = true;
          g.add(b);
        }
        const capW = m(0.28);
        const capX = s * (wellX - capW * 0.5 + m(0.02));
        /* Skip the toward-nose cap on the FRONT axle — it hung under the valance. */
        if (zc !== zFW) {
          wellBit(capW, wellH, m(0.04), capX, yRocker + wellH * 0.5, zc + hb);
        }
        wellBit(capW, wellH, m(0.04), capX, yRocker + wellH * 0.5, zc - hb);
        wellBit(capW, m(0.04), hb * 2, capX, archTop, zc);
      });
    });

    /* Thin, flush, angular trim hugging each trapezoid arch cut, only a
       few cm proud, and meeting the rocker at the body bottom — no hanging
       cheeks or dune-buggy wings. */
    function archTrim(zC, sign) {
      const T2 = T;
      const oT = archHalfTop + trimBand, oB = archHalfBot + trimBand;
      const oY1 = archTop + trimBand; /* stays below the belt (1.14) */
      const oY0 = yRocker;            /* flush with the body bottom */
      const iT = archHalfTop, iB = archHalfBot;
      const iY1 = archTop, iY0 = yRocker + m(0.004);
      const shape = new T2.Shape();
      shape.moveTo(-oT, oY1);
      shape.lineTo(oT, oY1);
      shape.lineTo(oB, oY0);
      shape.lineTo(-oB, oY0);
      shape.closePath();
      const hole = new T2.Path();
      hole.moveTo(-iT, iY1);
      hole.lineTo(-iB, iY0);
      hole.lineTo(iB, iY0);
      hole.lineTo(iT, iY1);
      hole.closePath();
      shape.holes.push(hole);
      const geo = new T2.ExtrudeGeometry(shape, {
        depth: trimD, bevelEnabled: false,
      });
      /* Sit on the body skin, protruding trimD outward. */
      const mesh = new T2.Mesh(geo, clad);
      mesh.rotation.y = sign > 0 ? Math.PI / 2 : -Math.PI / 2;
      /* Extrude goes +local-Z; after rotY(±90) that maps to ±X.
         Position so the INNER face is on the stainless (x = ±wBelt). */
      if (sign > 0) {
        mesh.position.set(wBelt, 0, zC);
      } else {
        mesh.position.set(-wBelt, 0, zC);
        /* rotY(-90) sends extrude toward -X, so start at -wBelt and go out. */
      }
      mesh.castShadow = true;
      mesh.userData.inkWidth = 0.035;
      g.add(mesh);
    }
    [-1, 1].forEach(function (s) {
      archTrim(zFW, s);
      archTrim(zRW, s);
    });

    /* ---- rear bumper: tighter faceted wrap — upper step face, angled
       corner blocks wrapping toward the wheels, thin lower light strip. ---- */
    const bump = new Bag();
    const bZ0 = zR - m(0.008);
    const bZUpper = zR - m(0.07);      /* upper rear face, tight */
    const bZLower = zR - m(0.11);      /* lower step, a shallow proud */
    const bY0 = yBumpBot;
    const bY1 = yBumpTop;
    const bYStep = bY0 + (bY1 - bY0) * 0.42;
    const bW = wGate;
    const wrapZ = zR + m(0.22);        /* corners run forward toward the rear arches */
    const chamfer = m(0.14);
    const recessW = m(0.34);
    const recessZ = bZUpper + m(0.045);
    const recessY0 = bYStep + m(0.03), recessY1 = bY1 - m(0.03);
    /* Upper step TOP, under the tailgate — a clean horizontal face. */
    bump.quad(cladLt,
      V(-bW + chamfer, bY1, bZUpper), V(bW - chamfer, bY1, bZUpper),
      V(bW - chamfer, bY1, bZ0), V(-bW + chamfer, bY1, bZ0),
      { out: [0, 1, 0] });
    /* Upper rear face (center, around the plate pocket). */
    bump.quad(clad,
      V(-recessW, recessY1, bZUpper), V(recessW, recessY1, bZUpper),
      V(recessW, bY1, bZUpper), V(-recessW, bY1, bZUpper),
      { out: [0, 0, -1] });
    /* Plate pocket. */
    bump.quad(cladDk,
      V(-recessW, recessY0, recessZ), V(recessW, recessY0, recessZ),
      V(recessW, recessY1, recessZ), V(-recessW, recessY1, recessZ),
      { out: [0, 0, -1] });
    bump.quad(cladDk,
      V(-recessW, recessY0, recessZ), V(-recessW, recessY0, bZUpper),
      V(recessW, recessY0, bZUpper), V(recessW, recessY0, recessZ),
      { out: [0, -1, 0] });
    bump.quad(cladDk,
      V(-recessW, recessY1, bZUpper), V(-recessW, recessY1, recessZ),
      V(recessW, recessY1, recessZ), V(recessW, recessY1, bZUpper),
      { out: [0, 1, 0] });
    bump.quad(cladDk,
      V(-recessW, recessY0, recessZ), V(-recessW, recessY1, recessZ),
      V(-recessW, recessY1, bZUpper), V(-recessW, recessY0, bZUpper),
      { out: [-1, 0, 0] });
    bump.quad(cladDk,
      V(recessW, recessY0, bZUpper), V(recessW, recessY1, bZUpper),
      V(recessW, recessY1, recessZ), V(recessW, recessY0, recessZ),
      { out: [1, 0, 0] });
    /* Lower rear face — shallower, full width between the wraps. */
    bump.quad(cladLt,
      V(-bW + chamfer, bY0, bZLower), V(bW - chamfer, bY0, bZLower),
      V(bW - chamfer, bYStep, bZLower), V(-bW + chamfer, bYStep, bZLower),
      { out: [0, 0, -1] });
    /* Step top, between upper and lower faces. */
    bump.quad(clad,
      V(-bW + chamfer, bYStep, bZLower), V(bW - chamfer, bYStep, bZLower),
      V(bW - chamfer, bYStep, bZUpper), V(-bW + chamfer, bYStep, bZUpper),
      { out: [0, 1, 0] });
    /* Thin lower light strip, pale silver, just above the bottom lip. */
    const stripMat = new T.MeshBasicMaterial({ color: 0xc8cdd6, toneMapped: false });
    const stripH = m(0.018), stripY = bY0 + m(0.035);
    const strip = box((bW - chamfer) * 2 + m(0.04), stripH, m(0.02), stripMat, 0, stripY, bZLower - m(0.012));
    strip.castShadow = false;
    strip.userData.noOutline = true;
    g.add(strip);
    /* Angled corner blocks that wrap toward the rear wheels. */
    function wrapCorner(sign) {
      const xi = sign * (bW - chamfer); /* inner, at the main rear face */
      const xo = sign * (bW + m(0.02)); /* outer, slightly proud */
      const xw = sign * (bW - m(0.04)); /* wrapped, slightly tucked toward the wheel */
      /* Rear-facing chamfer (angled, not a flat box). */
      bump.quad(cladLt,
        V(xi, bY0, bZLower), V(xo, bY0 + m(0.01), bZLower - m(0.03)),
        V(xo, bY1, bZUpper - m(0.02)), V(xi, bY1, bZUpper),
        { out: [sign * 0.4, 0, -1] });
      /* Outer wrap running forward toward the wheel. */
      bump.quad(clad,
        V(xo, bY0 + m(0.01), bZLower - m(0.03)), V(xw, bY0 + m(0.03), wrapZ),
        V(xw, bY1 - m(0.02), wrapZ), V(xo, bY1, bZUpper - m(0.02)),
        { out: [sign, 0, 0.25] });
      /* Top of the wrap. */
      bump.quad(cladLt,
        V(xi, bY1, bZUpper), V(xo, bY1, bZUpper - m(0.02)),
        V(xw, bY1 - m(0.02), wrapZ), V(xi, bY1, bZ0 + m(0.04)),
        { out: [0, 1, 0] });
      /* Front of the wrap (meets the rear flare / rocker). */
      bump.quad(cladDk,
        V(xw, bY0 + m(0.03), wrapZ), V(xi, bY0 + m(0.04), wrapZ - m(0.06)),
        V(xi, bY1 - m(0.02), wrapZ - m(0.06)), V(xw, bY1 - m(0.02), wrapZ),
        { out: [0, 0, 1] });
    }
    wrapCorner(-1);
    wrapCorner(1);
    /* Underside. */
    bump.quad(cladDk,
      V(-bW + chamfer, bY0, bZLower), V(-bW + chamfer, bY0, bZ0 + m(0.02)),
      V(bW - chamfer, bY0, bZ0 + m(0.02)), V(bW - chamfer, bY0, bZLower),
      { out: [0, -1, 0] });
    g.add(bump.build());


    /* Yellow THERAPY TOASTER plate, centered in the bumper recess. Never the real number. */
    const plateMat = new T.MeshBasicMaterial({
      map: (mats.frontPlate && mats.frontPlate.map) || (G.makeFrontPlateTexture && G.makeFrontPlateTexture()) || null,
      color: 0xffffff, toneMapped: false,
    });
    if (plateMat.map) plateMat.map.anisotropy = 16;
    const rplate = box(m(0.42), m(0.20), m(0.010), plateMat, 0, (recessY0 + recessY1) * 0.5, recessZ - m(0.012));
    rplate.castShadow = false;
    rplate.userData.noOutline = true;
    g.add(rplate);

    /* Front plate, driver-side (-X) bumper, low. */
    const fplate = box(m(0.36), m(0.18), m(0.010), plateMat, 0, (fvBot + fvTop) * 0.5, fvZ + m(0.018));
    fplate.castShadow = false;
    fplate.userData.noOutline = true;
    g.add(fplate);

    /* Flag + THERAPYTOASTER.com on the lower-left of the tailgate as seen from behind (+X). */
    const stickerMat = mats.sticker.clone();
    if (stickerMat.emissive) { stickerMat.emissive.setHex(0x000000); stickerMat.emissiveIntensity = 0; }
    stickerMat.transparent = true;
    stickerMat.depthWrite = true;
    stickerMat.toneMapped = false;
    stickerMat.polygonOffset = true;
    stickerMat.polygonOffsetFactor = -2;
    stickerMat.polygonOffsetUnits = -2;
    if (stickerMat.map) stickerMat.map.anisotropy = 16;
    /* Bigger, still lower-left from behind, with a margin on the tailgate. */
    const sticker = box(m(0.48), m(0.26), m(0.005), stickerMat,
      m(0.58), yGateBot + m(0.18), zR - m(0.014));
    sticker.castShadow = false;
    sticker.receiveShadow = false;
    sticker.userData.noOutline = true;
    g.add(sticker);

    /* Side mirrors at the A-pillar / cowl. */
    const mirArm = new T.MeshBasicMaterial({ color: 0x141416, toneMapped: false });
    const mirGlass = new T.MeshBasicMaterial({ color: 0x1a2230, toneMapped: false });
    [-1, 1].forEach(function (s) {
      const arm = box(m(0.16), m(0.03), m(0.03), mirArm, s * (wBelt + m(0.08)), yCowl - m(0.08), zCowl + m(0.04));
      arm.userData.inkWidth = 0.03;
      g.add(arm);
      const glass = box(m(0.12), m(0.08), m(0.025), mirGlass, s * (wBelt + m(0.18)), yCowl - m(0.06), zCowl + m(0.02));
      glass.userData.inkWidth = 0.03;
      g.add(glass);
    });

    /* Door-cut seams, thin ink. */
    function seam(x, y, z, sx, sy, sz) {
      const sm = box(sx, sy, sz, inkBlk, x, y, z);
      sm.castShadow = false;
      sm.userData.noOutline = true;
      g.add(sm);
    }
    [-1, 1].forEach(function (s) {
      const x = s * (wBelt + m(0.01));
      const cutH = yBelt - yRocker - m(0.04);
      /* Front door cut, just behind the front arch. */
      seam(x, yRocker + m(0.04) + cutH * 0.5, zFW - archHalfTop - m(0.12), m(0.01), cutH, m(0.012));
      /* Rear door / B-pillar cut. */
      seam(x, yRocker + m(0.04) + cutH * 0.5, zApex, m(0.01), cutH, m(0.012));
      /* Character line along the belt. */
      seam(x, yBelt, (zCowl + zCab) * 0.5, m(0.008), m(0.01), Math.abs(zCowl - zCab) + m(0.4));
    });

    /* ---- wheels ---- */
    const wX = wBelt - m(0.04); /* tucked so the thin trim, not a wide flare, frames them */
    const wheels = [];
    [[wX, zFW], [-wX, zFW], [wX, zRW], [-wX, zRW]].forEach(function (p) {
      const w = comicWheel(mats, tireR, tireW);
      if (p[0] < 0) w.rotation.y = Math.PI;
      w.position.set(p[0], tireR, p[1]);
      g.add(w);
      wheels.push(w);
    });
    g.userData.wheels = wheels;

    /* ---- drivers ---- */
    const cab = makeCabSkeleton(mats);
    cab.position.set(-m(0.38), yBelt + m(0.05), (zCowl + zApex) * 0.5 - m(0.15));
    cab.scale.setScalar(0.95);
    g.add(cab);

    const lounge = makeLoungeSkeleton(mats);
    lounge.position.set(-m(0.02), yHood + m(0.02), (zCowl * 0.4 + zF * 0.6));
    lounge.scale.setScalar(1.15);
    lounge.visible = false;
    g.add(lounge);

    /* Contact shadow — flat ground decal, no streak boxes. */
    const shMat = new T.MeshBasicMaterial({
      color: 0x0a0a0a, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false,
    });
    const sh = new T.Mesh(new T.CircleGeometry(1, 28), shMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(0, 0.05, (zFW + zRW) * 0.5);
    sh.scale.set(wBelt * 2.15, (zF - zR) * 0.52, 1);
    sh.userData.noOutline = true;
    sh.castShadow = false;
    g.add(sh);

    g.userData.kind = "toasty";
    g.userData.cabDriver = cab;
    g.userData.loungeDriver = lounge;
    g.userData.roofBar = roofBar;
    g.userData.ledFront = ledFront;
    g.userData.ledRear = ledRear;
    g.userData.groundShadow = sh;
    g.userData.truckDims = {
      S: S, zF: zF, zR: zR, zApex: zApex, zCowl: zCowl, zCab: zCab,
      zFW: zFW, zRW: zRW, yApex: yApex, yHood: yHood, yTail: yTail,
      yBelt: yBelt, yRocker: yRocker, wBelt: wBelt, wGate: wGate,
      tireR: tireR, length: zF - zR, height: yApex, width: wBelt * 2,
    };
    return g;
  };
})(window.TK = window.TK || {});
