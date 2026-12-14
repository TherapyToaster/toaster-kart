/* Three.js world, chase camera, HUD overlay, title, finish, CRT, touch */
(function (G) {
  const HW = 1280, HH = 720;
  G.HW = HW; G.HH = HH;
  G.crtOn = false;
  G.ohYeahT = 0;
  G.shortcutT = 0;
  G.shakeT = 0;

  let renderer, scene, chaseCam, studioCam, lineupCam, activeCam;
  let hud, hctx;
  let sun, hemi;
  let kartMeshes = new Map();
  let itemMeshes = [];
  let slickMeshes = [];
  let rocketMeshes = [];
  let shardPool = [];
  let flameMeshes = new Map();
  let sparkPools = new Map();
  let dealershipGroup = null;
  let padGroup = null;
  let clockTime = 0;
  let camMode = "chase"; /* chase | studio | showroom | lineup */
  let showroomT = 0;

  function THREE() { return window.THREE; }

  G.initRenderer = function () {
    const canvas = document.getElementById("c");
    hud = document.getElementById("hud");
    hctx = hud.getContext("2d", { alpha: true });
    renderer = new (THREE().WebGLRenderer)({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    renderer.outputColorSpace = THREE().SRGBColorSpace;
    renderer.toneMapping = THREE().NoToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = (G.isReal && G.isReal()) ? THREE().PCFSoftShadowMap : THREE().PCFShadowMap;
    renderer.setClearColor((G.isReal && G.isReal()) ? 0xc8c0b0 : 0xd08098, 1);
    G.renderer = renderer;
    G.hud = hud;
    G.hctx = hctx;

    scene = new (THREE().Scene)();
    scene.fog = new (THREE().FogExp2)(0xd8a8b8, 0.00045);
    G.scene = scene;

    chaseCam = new (THREE().PerspectiveCamera)(52, 16 / 9, 0.8, 4200);
    studioCam = new (THREE().PerspectiveCamera)(42, 16 / 9, 0.4, 4200);
    lineupCam = new (THREE().PerspectiveCamera)(55, 16 / 9, 0.4, 4200);
    activeCam = studioCam;

    _lights();
    const env = _makeEnv();
    G.envMap = env;
    if (G.isReal && G.isReal() && scene) scene.environment = env;
    const mats = G.buildMaterials(env);
    G.setMaterialEnv(mats, env);
    _sky(mats);
    if (G.isReal && G.isReal() && G.applyRealLights) G.applyRealLights((G.track && G.track.theme) || "suburb");
    _ensureWorldRoot();
    _groundAndTrack(mats);
    _props(mats);
    _populateTheme();
    _dealership(mats);
    _shortcutWorld(mats);
    _karts(mats);
    if (G.applyInk) {
      /* world ink is applied per-prop below; karts get it in rebuildKartMeshes */
    }
    _fx(mats);
    if (G.applyTrackPalette) G.applyTrackPalette(G.track && G.track.theme);
    if (G.populateGraffiti) G.populateGraffiti(G._worldRoot || scene, G.track);
    if (G.dressRealProp && G._worldRoot) G.dressRealProp(G._worldRoot);
    if (G.addWetSandAndFoam && G._worldRoot) G.addWetSandAndFoam(G._worldRoot);
    padGroup = G.buildStudioPad(mats);
    padGroup.visible = false;
    scene.add(padGroup);

    G.fit();
    if (G.initPost) G.initPost(renderer);
    G.sprites = { ready: true };
    G.ready = true;
  };

  function _lights() {
    /* Neutral key + cool fill so stainless stays #c9ced3, not pink.
       The sky stays colorful; the truck is lit separately. */
    const amb = new (THREE().AmbientLight)(0xfff4ea, 1.15);
    scene.add(amb);
    G._amb = amb;
    hemi = new (THREE().HemisphereLight)(0xfff2e8, 0x8a7a88, 1.2);
    scene.add(hemi);
    G._hemi = hemi;
    sun = new (THREE().DirectionalLight)(0xfff8f0, 2.2);
    sun.position.set(35, 110, 40);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 420;
    sun.shadow.camera.left = -90;
    sun.shadow.camera.right = 90;
    sun.shadow.camera.top = 90;
    sun.shadow.camera.bottom = -90;
    sun.shadow.bias = -0.0008;
    sun.shadow.radius = 2.2;
    scene.add(sun);
    G._sun = sun;
    const fill = new (THREE().DirectionalLight)(0xe8eef8, 0.9);
    fill.position.set(-60, 45, 40);
    scene.add(fill);
    G._fill = fill;
    const key = new (THREE().DirectionalLight)(0xfff8f0, 0.75);
    key.position.set(-15, 28, 90);
    scene.add(key);
    G._key = key;
  }

  function _makeEnv() {
    if (G.isReal && G.isReal() && G.makeSkyEnv) {
      return G.makeSkyEnv(renderer, (G.track && G.track.theme) || "suburb", G.timeOfDay || "day");
    }
    /* Neutral studio room so brushed stainless doesn't pick up pink/magenta */
    const pmrem = new (THREE().PMREMGenerator)(renderer);
    const sc = new (THREE().Scene)();
    sc.background = new (THREE().Color)(0xf0f2f5);
    sc.add(new (THREE().HemisphereLight)(0xffffff, 0x8a9098, 1.6));
    const wall = new (THREE().MeshStandardMaterial)({ color: 0xf6f7f9, roughness: 0.8, metalness: 0 });
    const box = new (THREE().BoxGeometry)(8, 24, 40);
    [[40, 14, 0], [-40, 14, 0], [0, 14, -40], [0, 14, 40]].forEach((p) => {
      const m = new (THREE().Mesh)(box, wall);
      m.position.set(p[0], p[1], p[2]);
      sc.add(m);
    });
    const ceil = new (THREE().Mesh)(new (THREE().BoxGeometry)(80, 2, 80), new (THREE().MeshStandardMaterial)({ color: 0xffffff, roughness: 0.7 }));
    ceil.position.y = 28;
    sc.add(ceil);
    const lamp = new (THREE().Mesh)(
      new (THREE().SphereGeometry)(3, 8, 8),
      new (THREE().MeshStandardMaterial)({ color: 0xffffff, emissive: 0xf5f7fa, emissiveIntensity: 6, roughness: 1 })
    );
    lamp.position.set(0, 22, 0);
    sc.add(lamp);
    const skyDome = new (THREE().Mesh)(
      new (THREE().SphereGeometry)(40, 16, 12),
      new (THREE().MeshBasicMaterial)({ color: 0xb8c8e0, side: THREE().BackSide })
    );
    sc.add(skyDome);
    const ground = new (THREE().Mesh)(
      new (THREE().CircleGeometry)(30, 16),
      new (THREE().MeshStandardMaterial)({ color: 0xc8c4bc, roughness: 0.9 })
    );
    ground.rotation.x = -Math.PI / 2;
    sc.add(ground);
    const env = pmrem.fromScene(sc, 0.08).texture;
    pmrem.dispose();
    return env;
  }

  function _sky() {
    const skyRoot = new (THREE().Group)();
    scene.add(skyRoot);
    G._skyRoot = skyRoot;
    const theme = (G.track && G.track.theme) || "suburb";
    const realSky = G.isReal && G.isReal();
    const geo = new (THREE().SphereGeometry)(900, realSky ? 64 : 32, realSky ? 48 : 20);
    const skyMap = (realSky && G.makeRealSkyTexture)
      ? G.makeRealSkyTexture(theme, G.timeOfDay || "day")
      : (G.makeComicSkyTexture ? G.makeComicSkyTexture(theme) : null);
    const mat = (realSky && G.makeRealSkyMaterial)
      ? G.makeRealSkyMaterial(G.timeOfDay || "day")
      : new (THREE().MeshBasicMaterial)({
      map: skyMap,
      side: THREE().BackSide,
      depthWrite: false,
      fog: false,
      color: 0xffffff,
    });
    const mesh = new (THREE().Mesh)(geo, mat);
    skyRoot.add(mesh);
    G._skyMesh = mesh;
    /* stars (sparkles also live in the painted texture) */
    const starN = 400;
    const sp = new Float32Array(starN * 3);
    for (let i = 0; i < starN; i++) {
      const a = Math.random() * Math.PI * 2, b = 0.15 + Math.random() * 1.1;
      const r = 700;
      sp[i * 3] = Math.cos(a) * Math.cos(b) * r;
      sp[i * 3 + 1] = Math.sin(b) * r;
      sp[i * 3 + 2] = Math.sin(a) * Math.cos(b) * r;
    }
    const sg = new (THREE().BufferGeometry)();
    sg.setAttribute("position", new (THREE().BufferAttribute)(sp, 3));
    const stars = new (THREE().Points)(sg, new (THREE().PointsMaterial)({ color: 0xfff6d0, size: 1.8, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.95 }));
    skyRoot.add(stars);
    G._skyStars = stars;
    const moon = G.buildMoon();
    if (moon.material) moon.material.fog = false;
    moon.position.set(180, 620, 240);
    moon.scale.set(240, 240, 1);
    skyRoot.add(moon);
    G._moon = moon;
    if (G.buildStylizedClouds) {
      G._comicClouds = G.buildStylizedClouds(theme);
      skyRoot.add(G._comicClouds);
      if (G.isReal && G.isReal()) G._comicClouds.visible = false;
    }
    if (G._skyStars && G.isReal && G.isReal()) G._skyStars.visible = (G.timeOfDay === "night");
    if (G._moon && G.isReal && G.isReal()) G._moon.visible = false;
  }

  function _ensureWorldRoot() {
    if (G._worldRoot) {
      scene.remove(G._worldRoot);
      /* Free GPU memory from the old track: geometry, materials and their maps
         (track switches in a Grand Prix would otherwise pile up sign and art textures).
         Shared materials/textures re-upload on next use, so disposing them is safe. */
      const seen = new Set();
      G._worldRoot.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
        const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
        ms.forEach(function (m) {
          if (seen.has(m)) return;
          seen.add(m);
          ["map", "emissiveMap", "roughnessMap", "metalnessMap", "normalMap", "bumpMap", "alphaMap", "aoMap"].forEach(function (k) {
            const t = m[k];
            if (t && !seen.has(t)) { seen.add(t); t.dispose(); }
          });
          m.dispose();
        });
      });
    }
    G._worldRoot = new (THREE().Group)();
    scene.add(G._worldRoot);
    G._palms = [];
    G._birds = [];
    G._beacons = [];
    G._ferris = [];
    G._ocean = null;
    G._sparkles = null;
    return G._worldRoot;
  }
  function wadd(m) {
    (G._worldRoot || scene).add(m);
    return m;
  }
  function _populateTheme() {
    G._skzTick = null;
    const mats = G.mats;
    const root = G._worldRoot || scene;
    const kit = G.track && G.KIT_THEMES && G.KIT_THEMES[G.track.theme];
    if (kit && kit.populate) {
      kit.populate(root, mats, G.track);
    } else if (G.track && G.track.theme === "graveyard") {
      if (G.populateGraveyardHorizon) G.populateGraveyardHorizon(root, mats, G.track);
      if (G.addSkullzBillboard) G.addSkullzBillboard(root, G.track, 0.135, -1);
    } else if (G.track && G.track.theme === "coast") {
      if (G.populateSurfCity) G.populateSurfCity(root, mats, G.track);
    } else {
      if (G.populateHorizon) G.populateHorizon(root, mats, G.track);
      if (G.populateBirds) G.populateBirds(root, G.track);
    }
    if (G.scatterRealGrass && !(kit && kit.noGrass)) G.scatterRealGrass(root, G.track);
    if (G.addRealDepthLayers) G.addRealDepthLayers(root, G.track);
    if (G.dressDensity) G.dressDensity(root, mats, G.track);
  }
  G.rebuildTrackWorld = function () {
    if (itemMeshes && itemMeshes.length) {
      itemMeshes.forEach(function (m) { scene.remove(m); });
      itemMeshes = [];
    }
    if (dealershipGroup) {
      scene.remove(dealershipGroup);
      dealershipGroup = null;
      G.dealershipGroup = null;
    }
    G._kitTick = null;
    G._densityTick = null;
    _ensureWorldRoot();
    _groundAndTrack(G.mats);
    _props(G.mats);
    _populateTheme();
    _dealership(G.mats);
    _shortcutWorld(G.mats);
    if (G.applyTrackPalette) G.applyTrackPalette(G.track && G.track.theme);
    if (G.populateGraffiti) G.populateGraffiti(G._worldRoot || scene, G.track);
    if (G.dressRealProp && G._worldRoot) G.dressRealProp(G._worldRoot);
    if (G.addWetSandAndFoam && G._worldRoot) G.addWetSandAndFoam(G._worldRoot);
    G._mini = null;
  };
  /* Title cards: every track plus the Grand Prix (all tracks in a row). */
  G.titleCards = function () {
    const list = (G.TRACK_CATALOG || []).slice();
    list.push({ id: "grandprix", name: "Grand Prix", short: "Grand Prix", gp: true, laps: list.length });
    return list;
  };
  /* Polish: a few scenery props (broken fence, bare tree, shrubs, mailbox) were
     placed relative to one stretch of road but landed on another stretch that
     runs close by. Slide any such prop out past the road edge. Ramps and signs
     are deliberately beside or on the road, so they stay put. */
  G.keepPropsOffRoad = function (T) {
    if (!T || !T.props || !T.nearestS || !T.pointAt) return 0;
    const half = (T.roadW || 90) / 2 + 3;
    let moved = 0;
    T.props.forEach(function (pr) {
      if (/^(ramp|sign)$/.test(pr.kind)) return;
      for (let it = 0; it < 6; it++) {
        const q = T.pointAt(T.nearestS(pr.x, pr.y));
        let dx = pr.x - q.x, dy = pr.y - q.y;
        const d = Math.hypot(dx, dy);
        if (d >= half && !(T.onRoad && T.onRoad(pr.x, pr.y))) break;
        if (d < 0.001) { dx = -q.dy; dy = q.dx; } else { dx /= d; dy /= d; }
        const push = Math.max(half - d, 6) + 1;
        pr.x += dx * push; pr.y += dy * push;
        if (it === 0) moved++;
      }
    });
    return moved;
  };
  G.selectTrack = function (id) {
    if (G.thawCam) G.thawCam();
    if (!id || !G.buildTrack) return;
    if (id === "grandprix") {
      const first = (G.TRACK_CATALOG && G.TRACK_CATALOG[0] && G.TRACK_CATALOG[0].id) || "suburb";
      G.selectTrack(first);
      G.cupPick = true;
      return G.track;
    }
    G.cupPick = false;
    if (G.trackId === id && G.track) return G.track;
    G.buildTrack(id);
    if (G.keepPropsOffRoad) G.keepPropsOffRoad(G.track);
    if (G.race) G.race.laps = (G.track && G.track.laps) || 3;
    /* TKS: each track brings its own time of day (Prize Floor is a night race). */
    if (G.isReal && G.isReal() && G.setTimeOfDay) {
      const tod = (G.track && G.track.tod) || "day";
      if (tod !== (G.timeOfDay || "day") || G._todTheme !== (G.track && G.track.theme)) {
        G._todTheme = G.track && G.track.theme;
        G.setTimeOfDay(tod);
      }
    }
    if (G.rebuildTrackWorld) G.rebuildTrackWorld();
    if (G.field) G.resetRace(G.field);
    else if (G.makeField) G.field = G.makeField();
    if (G.setDriverPose && G._phaseIsTitle) G.setDriverPose("lounge");
    return G.track;
  };
  G.cycleTrack = function (dir) {
    const list = G.titleCards ? G.titleCards() : (G.TRACK_CATALOG || []);
    if (!list.length) return;
    let i = 0;
    const cur = G.cupPick ? "grandprix" : G.trackId;
    for (let k = 0; k < list.length; k++) if (list[k].id === cur) i = k;
    i = (i + (dir || 1) + list.length) % list.length;
    return G.selectTrack(list[i].id);
  };

  function _hy(Tck, x, y, bias) {
    return ((Tck && Tck.heightAt) ? Tck.heightAt(x, y) : 0) + (bias || 0);
  }
  function _groundAndTrack(mats) {
    const Tck = G.track;
    /* Hand-drawn comic ground: hatched grass / dirt, palette per track */
    const gy = Tck.theme === "graveyard";
    const real = G.isReal && G.isReal();
    const kitG = G.KIT_THEMES && G.KIT_THEMES[Tck.theme];
    const grassTex = (kitG && kitG.groundTex) ? kitG.groundTex(real) : real && G.makeRealGrassTexture
      ? G.makeRealGrassTexture(Tck.theme)
      : (G.makeComicGrassTexture ? G.makeComicGrassTexture(Tck.theme) : mats.grass.map);
    if (grassTex) {
      grassTex.wrapS = grassTex.wrapT = THREE().RepeatWrapping;
      grassTex.repeat.set(real ? 14 : 28, real ? 14 : 28);
      if (G.applyAniso) G.applyAniso(grassTex);
    }
    const grassMat = mats.grass.clone();
    grassMat.map = grassTex;
    grassMat.color.set(0xffffff);
    grassMat.gradientMap = G._toonGrad || grassMat.gradientMap;
    if (real) {
      grassMat.roughness = 0.95;
      grassMat.metalness = 0;
      grassMat.envMapIntensity = 0.08;
    }
    const grass = new (THREE().Mesh)(new (THREE().PlaneGeometry)(Tck.size, Tck.size, 1, 1), grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(Tck.size / 2, 0, Tck.size / 2);
    grass.receiveShadow = !!real;
    wadd(grass);

    const path = Tck.path;
    const half = Tck.roadW / 2;
    const shHalf = 62;
    const pos = [], nrm = [], col = [], idx = [], uv = [];
    const cpos = [], cidx = [], ccol = [];
    function pushRoad(arr, x, y, z, r, g, b) {
      arr.push(x, y, z);
    }
    for (let i = 0; i < path.length; i++) {
      const p = path[i];
      const nx = -p.dy, ny = p.dx;
      const y = _hy(Tck, p.x, p.y, 0.06);
      const shade = real ? 1 : 0.92 + 0.06 * ((i >> 2) & 1);
      /* shoulder */
      /* road */
      const l = [p.x + nx * half, y, p.y + ny * half];
      const r = [p.x - nx * half, y, p.y - ny * half];
      pos.push(l[0], l[1], l[2], r[0], r[1], r[2]);
      col.push(shade, shade, shade, shade, shade, shade);
      const v = real ? (p.s || i) : (p.s || i) / 14;
      const u1 = real ? 1 : (half * 2) / 14;
      uv.push(0, v, u1, v);
    }
    for (let i = 0; i < path.length; i++) {
      const a = i * 2, b = a + 1;
      const j = ((i + 1) % path.length) * 2;
      idx.push(a, j, b, b, j, j + 1);
    }
    const roadG = new (THREE().BufferGeometry)();
    roadG.setAttribute("position", new (THREE().Float32BufferAttribute)(pos, 3));
    roadG.setAttribute("color", new (THREE().Float32BufferAttribute)(col, 3));
    roadG.setAttribute("uv", new (THREE().Float32BufferAttribute)(uv, 2));
    roadG.setIndex(idx);
    if (real) {
      const nrm = new Float32Array((pos.length / 3) * 3);
      for (let i = 0; i < nrm.length; i += 3) { nrm[i] = 0; nrm[i + 1] = 1; nrm[i + 2] = 0; }
      roadG.setAttribute("normal", new (THREE().Float32BufferAttribute)(nrm, 3));
    } else {
      roadG.computeVertexNormals();
    }
    const roadTex = (real && G.makeRealAsphaltTexture)
      ? G.makeRealAsphaltTexture()
      : (mats.asphalt && mats.asphalt.map ? mats.asphalt.map.clone() : null);
    if (roadTex && !real) {
      roadTex.wrapS = roadTex.wrapT = THREE().RepeatWrapping;
      roadTex.repeat.set(1, 1);
    }
    const roadM = (real && G.makeRealRoadMaterial)
      ? G.makeRealRoadMaterial()
      : (real
      ? new (THREE().MeshStandardMaterial)({
          color: 0x3c3b39, vertexColors: false, roughness: 0.96, metalness: 0.0, envMapIntensity: 0.02,
        })
      : new (THREE().MeshToonMaterial)({
      color: 0xffffff, map: roadTex, vertexColors: true, gradientMap: G._toonGrad || null,
    }));
    const road = new (THREE().Mesh)(roadG, roadM);
    road.receiveShadow = !!real;
    road.userData.trackRibbon = true;
    wadd(road);

    /* Curbs: cartoon gold/black in cel; weathered concrete + faint paint in real. */
    const cPos = [], cCol = [], cIdx = [];
    let vi = 0;
    for (let i = 0; i < path.length; i++) {
      const p = path[i], q = path[(i + 1) % path.length];
      const gold = ((p.s / 12) | 0) % 2 === 0;
      const cr = real ? (gold ? 0.62 : 0.55) : (gold ? 1 : 0.07);
      const cg = real ? (gold ? 0.58 : 0.54) : (gold ? 0.84 : 0.08);
      const cb = real ? (gold ? 0.42 : 0.50) : (gold ? 0.05 : 0.16);
      [1, -1].forEach((side) => {
        const pts = [p, q].map((r) => {
          const nx = -r.dy, ny = r.dx;
          return [
            r.x + nx * (half - 0.6) * side, r.y + ny * (half - 0.6) * side,
            r.x + nx * (half + 3.2) * side, r.y + ny * (half + 3.2) * side,
          ];
        });
        for (const a of pts) {
          const y0 = _hy(Tck, a[0], a[1], 0.05), y1 = _hy(Tck, a[2], a[3], 0.05);
          cPos.push(a[0], y0, a[1], a[2], y1, a[3], a[0], y0 + 0.65, a[1], a[2], y1 + 0.65, a[3]);
          for (let k = 0; k < 4; k++) cCol.push(cr, cg, cb);
        }
        const A = vi, B = vi + 4;
        cIdx.push(A + 2, A + 3, B + 2, A + 3, B + 3, B + 2);
        cIdx.push(A, A + 2, B, A + 2, B + 2, B);
        cIdx.push(A + 1, B + 1, A + 3, A + 3, B + 1, B + 3);
        vi += 8;
      });
    }
    const curbG = new (THREE().BufferGeometry)();
    curbG.setAttribute("position", new (THREE().Float32BufferAttribute)(cPos, 3));
    curbG.setAttribute("color", new (THREE().Float32BufferAttribute)(cCol, 3));
    curbG.setIndex(cIdx);
    curbG.computeVertexNormals();
    const curb = new (THREE().Mesh)(curbG, new (THREE().MeshStandardMaterial)({
      color: 0xffffff, vertexColors: true, roughness: 0.45, metalness: 0.25, flatShading: true,
    }));
    curb.castShadow = true;
    curb.receiveShadow = true;
    curb.userData.trackRibbon = true;
    wadd(curb);
    /* bold black ink lip on the outer curb, so the track edge reads like the comic */
    const iPos = [], iIdx = [];
    for (let i = 0; i < path.length; i++) {
      const pth = path[i];
      const nx = -pth.dy, ny = pth.dx;
      [1, -1].forEach(function (side) {
        const x0 = pth.x + nx * (half + 2.05) * side, z0 = pth.y + ny * (half + 2.05) * side;
        const x1 = pth.x + nx * (half + 2.55) * side, z1 = pth.y + ny * (half + 2.55) * side;
        const iy = _hy(Tck, pth.x, pth.y, 0.02);
        iPos.push(x0, iy, z0, x1, iy, z1, x0, iy + 0.80, z0, x1, iy + 0.80, z1);
      });
    }
    const iStride = 8;
    for (let i = 0; i < path.length; i++) {
      const n = (i + 1) % path.length;
      const a = i * iStride, b = n * iStride;
      for (const off of [0, 4]) {
        const A = a + off, B = b + off;
        iIdx.push(A, B, A + 1, A + 1, B, B + 1);
        iIdx.push(A + 2, A + 3, B + 2, A + 3, B + 3, B + 2);
      }
    }
    const inkG = new (THREE().BufferGeometry)();
    inkG.setAttribute("position", new (THREE().Float32BufferAttribute)(iPos, 3));
    inkG.setIndex(iIdx);
    inkG.computeVertexNormals();
    const inkCurb = new (THREE().Mesh)(inkG, new (THREE().MeshBasicMaterial)({ color: 0x0a0a0c }));
    inkCurb.userData.isOutline = true;
    inkCurb.userData.trackRibbon = true;
    if (!real) wadd(inkCurb);

    if (real) {
      /* Sand/concrete shoulders just outside the curb. */
      const spos = [], suv = [], sidx = [];
      const shW = 10;
      for (let i = 0; i < path.length; i++) {
        const p = path[i];
        const nx = -p.dy, ny = p.dx;
        const y = _hy(Tck, p.x, p.y, 0.03);
        const along = p.s || i;
        [1, -1].forEach(function (side, si) {
          const i0 = (half + 3.2) * side, i1 = (half + 3.2 + shW) * side;
          spos.push(p.x + nx * i0, y, p.y + ny * i0, p.x + nx * i1, y, p.y + ny * i1);
          suv.push(0, along * 0.04, 1, along * 0.04);
        });
      }
      for (let i = 0; i < path.length; i++) {
        const n = ((i + 1) % path.length);
        const base = i * 4, nb = n * 4;
        sidx.push(base, nb, base + 1, base + 1, nb, nb + 1);
        sidx.push(base + 2, nb + 2, base + 3, base + 3, nb + 2, nb + 3);
      }
      const sG = new (THREE().BufferGeometry)();
      sG.setAttribute("position", new (THREE().Float32BufferAttribute)(spos, 3));
      sG.setAttribute("uv", new (THREE().Float32BufferAttribute)(suv, 2));
      sG.setIndex(sidx);
      sG.computeVertexNormals();
      const sandTex = G.makeRealSandTexture ? G.makeRealSandTexture() : null;
      const shMat = new (THREE().MeshStandardMaterial)({
        color: 0xc4b48a, map: sandTex, roughness: 0.95, metalness: 0, envMapIntensity: 0.05,
      });
      if (sandTex) { sandTex.wrapS = sandTex.wrapT = THREE().RepeatWrapping; if (G.applyAniso) G.applyAniso(sandTex); }
      const shoulder = new (THREE().Mesh)(sG, shMat);
      shoulder.receiveShadow = true;
      shoulder.userData.trackRibbon = true;
      wadd(shoulder);
    }

    /* Center dashes: painted-on planes, not chunky gold boxes (those read as a
       stray yellow hitch when a dash sits under the chase-view bumper). */
    const dashGeo = new (THREE().BoxGeometry)(0.85, 0.02, 8);
    const dashMat = new (THREE().MeshBasicMaterial)({ color: 0xe8c400, toneMapped: false });
    const dashes = new (THREE().InstancedMesh)(dashGeo, dashMat, 220);
    dashes.receiveShadow = false;
    const dummy = new (THREE().Object3D)();
    let di = 0;
    if (Tck.noCenterDashes || real) {
      dashes.count = 0;
    } else
    for (let s = 0; s < Tck.total && di < 220; s += 22) {
      const p = Tck.pointAt(s);
      dummy.position.set(p.x, _hy(Tck, p.x, p.y, 0.05), p.y);
      dummy.rotation.set(0, Math.atan2(p.dx, p.dy), 0);
      dummy.updateMatrix();
      dashes.setMatrixAt(di++, dummy.matrix);
    }
    dashes.count = di;
    dashes.userData.trackRibbon = true;
    wadd(dashes);

    /* start / finish checkers */
    const start = Tck.pointAt(0);
    const { c, ctx } = G.makeCanvas(256, 64);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) {
      ctx.fillStyle = ((x + y) & 1) ? "#ffd400" : "#111114";
      ctx.fillRect(x * 16, y * 16, 16, 16);
    }
    const chkMat = new (THREE().MeshStandardMaterial)({ map: G.texLinear(c), roughness: 0.5, metalness: 0.1 });
    const chk = new (THREE().Mesh)(new (THREE().PlaneGeometry)(Tck.roadW, 16), chkMat);
    chk.rotation.x = -Math.PI / 2;
    chk.position.set(start.x, _hy(Tck, start.x, start.y, 0.13), start.y);
    chk.rotation.z = -Math.atan2(start.dy, start.dx);
    /* Plane lies on XZ after rot x; rotation.z spins in plane. Heading east: */
    chk.rotation.set(-Math.PI / 2, 0, -Math.atan2(start.dx, start.dy));
    chk.receiveShadow = false;
    wadd(chk);
    G._startCheckers = chk;

    /* Boost pads: inset well + glowing chevron arrows (not a flat cyan slab). */
    Tck.boosts.forEach((b) => {
      const p = Tck.pointAt(b.s);
      const g = new (THREE().Group)();
      if (real) {
        const well = new (THREE().Mesh)(
          new (THREE().BoxGeometry)(28, 0.18, 26),
          new (THREE().MeshStandardMaterial)({
            color: 0x16181a, roughness: 0.92, metalness: 0.04, emissive: 0x041018, emissiveIntensity: 0.25,
          })
        );
        well.position.y = -0.04;
        well.receiveShadow = true;
        g.add(well);
        const lip = new (THREE().Mesh)(
          new (THREE().BoxGeometry)(29.2, 0.1, 27.2),
          new (THREE().MeshStandardMaterial)({ color: 0x3a3c3e, roughness: 0.7, metalness: 0.08 })
        );
        lip.position.y = 0.02;
        g.add(lip);
      }
      const shape = new (THREE().Shape)();
      const w = real ? 10 : 9, d = real ? 5.2 : 5, th = real ? 2.6 : 2.4;
      shape.moveTo(-w, -d * 0.15);
      shape.lineTo(0, d);
      shape.lineTo(w, -d * 0.15);
      shape.lineTo(w - th, -d * 0.15 - th * 0.7);
      shape.lineTo(0, d - th);
      shape.lineTo(-w + th, -d * 0.15 - th * 0.7);
      shape.closePath();
      const chevGeo = new (THREE().ShapeGeometry)(shape);
      const mat = new (THREE().MeshStandardMaterial)({
        color: real ? 0xb8eef5 : 0x00f0ff,
        emissive: real ? 0x2ec4d8 : 0x00f0ff,
        emissiveIntensity: real ? 0.95 : 1.4,
        roughness: 0.35, metalness: 0.15,
        transparent: true, opacity: real ? 0.92 : 0.85,
      });
      for (let row = 0; row < 3; row++) {
        const chev = new (THREE().Mesh)(chevGeo, mat);
        chev.rotation.x = -Math.PI / 2;
        chev.position.set(0, 0.12, -row * (real ? 7.4 : 7));
        g.add(chev);
      }
      g.position.set(p.x, _hy(Tck, p.x, p.y, 0), p.y);
      g.rotation.y = Math.atan2(p.dx, p.dy);
      wadd(g);
    });
  }

  function _placeOnPath(mesh, pct, side, dist, scale) {
    const Tck = G.track;
    const p = Tck.pointAt(pct * Tck.total);
    const x = p.x - p.dy * side * dist;
    const z = p.y + p.dx * side * dist;
    mesh.position.set(x, _hy(Tck, x, z, 0), z);
    /* face the road */
    mesh.rotation.y = Math.atan2(p.dx, p.dy) + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
    if (scale) mesh.scale.setScalar(scale);
    scene.add(mesh);
    return { x, z, ang: mesh.rotation.y };
  }

  function _props(mats) {
    const Tck = G.track;
    let _lampLights = 0;
    /* use track props where possible, but rebuild placement slightly closer */
    Tck.props.forEach((p) => {
      let m = null;
      if (p.kind === "vhs") m = G.buildStore("vhs", mats);
      else if (p.kind === "utility") m = G.buildStore("utility", mats);
      else if (p.kind === "nook") m = G.buildStore("nook", mats);
      else if (p.kind === "sign") {
        if (p.variant === "shortcut" && G.buildShortcutSign) {
          m = G.buildShortcutSign(mats);
        } else {
          const copy = {
            glitch: ["PLEASE DO NOT", "FEED THE GLITCH"],
            hang: ["HANG IN THERE"],
            skull: ["MR. TOASTY"],
            itia: ["MR. TOASTY"],
          }[p.variant] || ["MR. TOASTY"];
          m = G.buildBillboard(copy, mats);
        }
      } else if (p.kind === "mailbox") m = G.buildMailbox(mats);
      else if (p.kind === "lamp") m = G.buildLamp(mats);
      else if (p.kind === "tree") m = G.buildTree(mats);
      else if (p.kind === "palm") m = G.buildPalm(mats, p.seed);
      else if (p.kind === "shrub") m = G.buildShrub(mats, p.seed);
      else if (p.kind === "fence") m = G.buildFence(mats, 14);
      else if (p.kind === "tombstone") m = G.buildTombstone(mats, p.seed);
      else if (p.kind === "crypt") m = G.buildCrypt(mats);
      else if (p.kind === "bareTree") m = G.buildBareTree(mats, p.seed);
      else if (p.kind === "brokenFence") m = G.buildBrokenFence(mats, 16);
      else if (p.kind === "ramp") m = (p.variant === "launch" && G.buildLaunchRamp) ? G.buildLaunchRamp(mats) : G.buildJumpRamp(mats);
      if (!m) return;
      m.position.set(p.x, _hy(Tck, p.x, p.y, 0), p.y);
      /* face the track */
      const s = Tck.nearestS(p.x, p.y);
      const pt = Tck.pointAt(s);
      const toward = Math.atan2(pt.x - p.x, pt.y - p.y);
      if (p.kind === "vhs" || p.kind === "utility" || p.kind === "nook" || p.kind === "sign") {
        m.rotation.y = (p.ang != null) ? p.ang : toward;
      }
      const sc = p.kind === "tree" || p.kind === "palm" ? (p.scale || 1.6) : (p.kind === "mailbox" ? 1 : (p.kind === "lamp" ? 1 : 1.15));
      if (p.kind === "tree") m.scale.setScalar(0.9 + (p.scale || 1) * 0.25);
      if (p.kind === "palm") {
        m.scale.setScalar(p.scale || 1.1);
        if (!G._palms) G._palms = [];
        G._palms.push(m);
      }
      if (p.kind === "shrub") m.scale.setScalar(p.scale || 1.2);
      if (p.kind === "fence" || p.kind === "brokenFence" || p.kind === "ramp" || p.kind === "crypt") {
        m.scale.setScalar(p.scale || 1);
        if (p.ang != null) m.rotation.y = p.ang;
      }
      if (p.kind === "crypt") {
        /* door / sign face +Z; yaw so +Z points at the nearest point on the track */
        m.rotation.y = Math.atan2(pt.x - p.x, pt.y - p.y);
        m.position.y = 1.2;
      }
      if (p.kind === "tombstone") m.scale.setScalar(p.scale || 1.2);
      if (p.kind === "bareTree") m.scale.setScalar(p.scale || 1.2);
      if (p.kind === "sign" || p.kind === "vhs" || p.kind === "utility" || p.kind === "nook") m.scale.setScalar(1.15);
      wadd(m);
      const preInked = p.kind === "tombstone" || p.kind === "crypt" || p.kind === "bareTree" || p.kind === "brokenFence" || p.kind === "ramp";
      if (G.applyInk && !preInked) G.applyInk(m, p.kind === "palm" || p.kind === "tree" || p.kind === "shrub" ? 0.07 : 0.1);
      if (p.kind === "lamp" && !_lampLights) _lampLights = 0;
      if (p.kind === "lamp" && _lampLights < 10) {
        const pl = new (THREE().PointLight)(0xffc070, 6.5, 70, 2);
        pl.position.set(p.x, 9.5, p.y);
        wadd(pl);
        _lampLights++;
      }
    });
    /* suburban houses with lit windows, close enough to read from the racing line */
    if (Tck.theme !== "suburb") return;
    for (let i = 0; i < 18; i++) {
      const pct = (i + 0.2) / 18;
      const side = i % 2 ? 1 : -1;
      if (side === -1 && pct > 0.84 && pct < 0.995) continue;
      const p = Tck.pointAt(pct * Tck.total);
      const dist = 118 + (i % 4) * 16;
      const hx = p.x - p.dy * side * dist, hz = p.y + p.dx * side * dist;
      if (Tck.shortcut && Tck.shortcut.lake) {
        const L = Tck.shortcut.lake;
        const dx = (hx - L.x) / (L.rx + 28), dy = (hz - L.y) / (L.ry + 28);
        if (dx * dx + dy * dy < 1) continue;
        if (side === -1 && hx > 575 && hx < 710 && hz > 1120 && hz < 1520) continue;
      }
      const h = G.buildHouse(mats, 40 + i);
      h.position.set(hx, 0, hz);
      h.rotation.y = Math.atan2(p.dx, p.dy) + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
      wadd(h);
    }
  }

  function _dealership(mats) {
    const Tck = G.track;
    if (!Tck.dealership) return;
    const d = Tck.dealership;
    dealershipGroup = G.buildDealership(mats);
    dealershipGroup.position.set(d.x, 0, d.y);
    dealershipGroup.rotation.y = d.ang;
    wadd(dealershipGroup);
    if (G.applyInk) G.applyInk(dealershipGroup, 0.14);
    G.dealershipGroup = dealershipGroup;
  }

  function _shortcutWorld(mats) {
    const Tck = G.track;
    if (!Tck || Tck.theme !== "suburb") return;
    const THREE = window.THREE;
    const lakes = Tck.lakes || [];
    G._lakeRipples = [];
    G._lakeDuck = null;
    G._lakeSplash = null;
    lakes.forEach(function (lake) {
      const waterTex = G.makeComicWaterTexture ? G.makeComicWaterTexture() : null;
      const bed = new THREE.Mesh(
        new THREE.CircleGeometry(1, 40),
        new THREE.MeshBasicMaterial({ color: 0x123056 })
      );
      bed.rotation.x = -Math.PI / 2;
      bed.position.set(lake.x, 0.06, lake.y);
      bed.scale.set(lake.rx * 1.12, lake.ry * 1.12, 1);
      bed.userData.noOutline = true;
      wadd(bed);
      const shore = new THREE.Mesh(
        new THREE.RingGeometry(0.98, 1.16, 40),
        new THREE.MeshToonMaterial({
          color: 0x8a6a40, gradientMap: G._toonGrad || null, side: THREE.DoubleSide,
        })
      );
      shore.rotation.x = -Math.PI / 2;
      shore.position.set(lake.x, 0.1, lake.y);
      shore.scale.set(lake.rx, lake.ry, 1);
      wadd(shore);
      if (G.applyInk) G.applyInk(shore, 0.08);
      const water = new THREE.Mesh(
        new THREE.CircleGeometry(1, 40),
        new THREE.MeshBasicMaterial({
          map: waterTex, color: 0xffffff, transparent: true, opacity: 0.9,
        })
      );
      water.rotation.x = -Math.PI / 2;
      water.position.set(lake.x, 0.22, lake.y);
      water.scale.set(lake.rx, lake.ry, 1);
      water.userData.noOutline = true;
      water.userData.kind = "lakeWater";
      wadd(water);
      G._lakeRipples.push(water);
      for (let i = 0; i < 3; i++) {
        const r0 = 0.28 + i * 0.22, r1 = r0 + 0.04;
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(r0, r1, 32),
          new THREE.MeshBasicMaterial({
            color: 0x0a1020, transparent: true, opacity: 0.45, side: THREE.DoubleSide,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(lake.x, 0.28, lake.y);
        ring.scale.set(lake.rx, lake.ry, 1);
        ring.userData.noOutline = true;
        wadd(ring);
        G._lakeRipples.push(ring);
      }
      const gleam = new THREE.Mesh(
        new THREE.CircleGeometry(0.22, 16),
        new THREE.MeshBasicMaterial({ color: 0xd8f0ff, transparent: true, opacity: 0.35 })
      );
      gleam.rotation.x = -Math.PI / 2;
      gleam.position.set(lake.x - lake.rx * 0.28, 0.3, lake.y - lake.ry * 0.22);
      gleam.scale.set(lake.rx, lake.ry, 1);
      gleam.userData.noOutline = true;
      wadd(gleam);

      const jumpAx = (Tck.shortcut && Tck.shortcut.ramp) ? Tck.shortcut.ramp.x : lake.x;
      const jumpAy = (Tck.shortcut && Tck.shortcut.ramp) ? Tck.shortcut.ramp.y : lake.y - lake.ry;
      const jumpBx = (Tck.shortcut && Tck.shortcut.landing) ? Tck.shortcut.landing.x : lake.x;
      const jumpBy = (Tck.shortcut && Tck.shortcut.landing) ? Tck.shortcut.landing.y : lake.y + lake.ry;
      function inCorridor(x, y) {
        const vx = jumpBx - jumpAx, vy = jumpBy - jumpAy;
        const lx = x - jumpAx, ly = y - jumpAy;
        const len2 = vx * vx + vy * vy || 1;
        const tt = Math.max(0, Math.min(1, (lx * vx + ly * vy) / len2));
        const px = jumpAx + vx * tt, py = jumpAy + vy * tt;
        return Math.hypot(x - px, y - py) < 22;
      }
      const rnd = G.seeded(41);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + rnd() * 0.2;
        const rr = 1.02 + rnd() * 0.12;
        const x = lake.x + Math.cos(a) * lake.rx * rr;
        const y = lake.y + Math.sin(a) * lake.ry * rr;
        if (inCorridor(x, y)) continue;
        if (G.buildShoreRock) {
          const rock = G.buildShoreRock(mats, 10 + i);
          rock.position.set(x, 0.05, y);
          wadd(rock);
        }
      }
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + 0.4;
        const rr = 0.98 + (i % 3) * 0.06;
        const x = lake.x + Math.cos(a) * lake.rx * rr;
        const y = lake.y + Math.sin(a) * lake.ry * rr;
        if (inCorridor(x, y)) continue;
        if (G.buildReed) {
          const reed = G.buildReed(mats, 20 + i);
          reed.position.set(x, 0, y);
          wadd(reed);
        }
      }
      if (G.buildLakeDock) {
        const dock = G.buildLakeDock(mats);
        dock.position.set(lake.x + lake.rx * 0.95, 0, lake.y + 8);
        dock.rotation.y = -1.05;
        wadd(dock);
      }
      if (G.buildToastyLakeSign) {
        const sign = G.buildToastyLakeSign(mats);
        sign.position.set(lake.x - lake.rx * 1.15, 0, lake.y - 18);
        sign.rotation.y = 0.6;
        wadd(sign);
      }
      if (G.buildDuck) {
        const duck = G.buildDuck(mats);
        duck.position.set(lake.x + lake.rx * 0.35, 0.55, lake.y - lake.ry * 0.2);
        duck.userData.bob = { y: 0.55 };
        duck.userData.baseYaw = 0.8;
        wadd(duck);
        G._lakeDuck = duck;
      }
      const spray = new THREE.Group();
      for (let i = 0; i < 10; i++) {
        const drop = new THREE.Mesh(
          new THREE.SphereGeometry(0.7 + (i % 3) * 0.25, 6, 5),
          new THREE.MeshBasicMaterial({ color: 0x9ae0ff, transparent: true, opacity: 0.85, depthWrite: false })
        );
        drop.position.set((i % 5 - 2) * 1.4, 1 + (i % 3) * 1.1, (Math.floor(i / 5) - 0.5) * 1.6);
        drop.userData.noOutline = true;
        spray.add(drop);
      }
      spray.position.set(lake.x, 1, lake.y);
      spray.visible = false;
      wadd(spray);
      G._lakeSplash = spray;
    });
    const sc = Tck.shortcut;
    if (sc && sc.waypoints) {
      const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffd400 });
      const inkMat = new THREE.MeshBasicMaterial({ color: 0x110800 });
      const shape = new THREE.Shape();
      shape.moveTo(0, 7);
      shape.lineTo(-3.6, -2.8);
      shape.lineTo(-1.2, -2.8);
      shape.lineTo(-1.2, -6.5);
      shape.lineTo(1.2, -6.5);
      shape.lineTo(1.2, -2.8);
      shape.lineTo(3.6, -2.8);
      shape.closePath();
      const geo = new THREE.ShapeGeometry(shape);
      const marks = [
        { x: 622, y: 1174 },
        { x: 624, y: 1240 },
        { x: 620, y: 1276 },
      ];
      marks.forEach(function (m) {
        const outline = new THREE.Mesh(geo, inkMat);
        outline.rotation.x = -Math.PI / 2;
        outline.position.set(m.x, 0.32, m.y);
        outline.scale.set(1.18, 1.18, 1);
        outline.userData.noOutline = true;
        wadd(outline);
        const a = new THREE.Mesh(geo, arrowMat);
        a.rotation.x = -Math.PI / 2;
        a.position.set(m.x, 0.38, m.y);
        a.userData.noOutline = true;
        wadd(a);
      });
    }
  }

  function _karts(mats) {
    /* meshes are (re)built when the field exists; also called from reset */
  }

  G.rebuildKartMeshes = function () {
    const mats = G.mats;
    kartMeshes.forEach((m) => scene.remove(m));
    kartMeshes.clear();
    flameMeshes.forEach((m) => scene.remove(m));
    flameMeshes.clear();
    if (!G.field) return;
    G.field.karts.forEach((k) => {
      const m = G.buildKart(k.sprite || k.id, mats);
      const tag = G.buildNametag(k.name, k.isPlayer ? "#ffd400" : (k.color || "#fff"));
      m.add(tag);
      m.userData.tag = tag;
      m.userData.isKart = true;
      m.userData.kartId = k.id;
      scene.add(m);
      if (G.applyInk) G.applyInk(m, k.isPlayer ? 0.11 : 0.16);
      if (G.celPass) { G.celify(m); G.celInkHulls(m); }
      kartMeshes.set(k.id, m);
      G.kartMeshes = kartMeshes;
      /* comic boost flames — painted teardrop billboards */
      const fl = new (THREE().Group)();
      const ftex = G.makeFlameTexture ? G.makeFlameTexture() : null;
      const fmat = new (THREE().MeshBasicMaterial)({
        map: ftex, color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, side: THREE().DoubleSide,
      });
      for (let i = 0; i < 2; i++) {
        const pl = new (THREE().Mesh)(new (THREE().PlaneGeometry)(2.4, 4.8), fmat);
        pl.position.set(i ? 1.7 : -1.7, 2.6, k.isPlayer ? -16.2 : -12.4);
        pl.userData.noOutline = true;
        fl.add(pl);
        const pl2 = pl.clone();
        pl2.rotation.y = Math.PI / 2;
        fl.add(pl2);
      }
      m.add(fl);
      fl.visible = false;
      flameMeshes.set(k.id, fl);
    });
  };

  function _fx(mats) {
    /* slick pool */
    const slickMat = new (THREE().MeshStandardMaterial)({
      color: 0xffe060, metalness: 0.6, roughness: 0.12, transparent: true, opacity: 0.75, envMapIntensity: 1.1,
    });
    for (let i = 0; i < 8; i++) {
      const m = new (THREE().Mesh)(new (THREE().CircleGeometry)(9, 16), slickMat.clone());
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      m.receiveShadow = true;
      scene.add(m);
      slickMeshes.push(m);
    }
    /* rocket toasts */
    for (let i = 0; i < 6; i++) {
      const t = new (THREE().Mesh)(new (THREE().BoxGeometry)(1.2, 1.6, 0.3), mats.toast);
      t.visible = false;
      scene.add(t);
      rocketMeshes.push(t);
    }
    /* glass shards — irregular reflective slivers */
    const shardMat = new (THREE().MeshStandardMaterial)({
      color: 0xd8f0ff, metalness: 0.75, roughness: 0.06, transparent: true, opacity: 0.92,
      envMapIntensity: 1.4, emissive: 0x88bbdd, emissiveIntensity: 0.45, side: THREE().DoubleSide,
    });
    for (let i = 0; i < 90; i++) {
      const geo = new (THREE().BufferGeometry)();
      const s = 0.9 + Math.random() * 1.6;
      const pos = new Float32Array([
        0, 0, 0, s, Math.random() * s, 0, Math.random() * s * 0.4, s * (0.6 + Math.random() * 0.6), 0,
      ]);
      geo.setAttribute("position", new (THREE().BufferAttribute)(pos, 3));
      geo.computeVertexNormals();
      const sh = new (THREE().Mesh)(geo, shardMat);
      sh.visible = false;
      sh.userData.vx = 0; sh.userData.vy = 0; sh.userData.vz = 0; sh.userData.life = 0;
      scene.add(sh);
      shardPool.push(sh);
    }
    _initExtras(mats);
  }

  G.spawnShards = function (wx, wy, wz, n) {
    let used = 0;
    const want = n || 36;
    shardPool.forEach((s) => {
      if (used >= want) return;
      if (s.userData.life > 0) return;
      s.visible = true;
      s.position.set(wx + G.rand(-2.5, 2.5), (wy || 5) + G.rand(0, 6), wz + G.rand(-2.5, 2.5));
      s.userData.vx = G.rand(-36, 36);
      s.userData.vy = G.rand(10, 32);
      s.userData.vz = G.rand(-36, 36);
      s.userData.life = G.rand(0.8, 1.8);
      s.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      used++;
    });
    if (G.spawnDust) G.spawnDust(wx, wy || 4, wz, 18);
  };

  G.hudLayout = function () {
    let w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    if (window.visualViewport && visualViewport.width && visualViewport.height) {
      w = Math.max(1, visualViewport.width);
      h = Math.max(1, visualViewport.height);
    }
    if (hud) {
      const r = hud.getBoundingClientRect();
      if (r.width > 1 && r.height > 1) { w = r.width; h = r.height; }
    }
    const s = Math.min(w / HW, h / HH);
    return {
      cssW: w, cssH: h, s,
      ox: (w - HW * s) / 2,
      oy: (h - HH * s) / 2,
      dpr: (hud && w) ? (hud.width / w) : 1,
      portrait: h > w * 1.12,
    };
  };

  G.fit = function () {
    if (G._fitting) return;
    G._fitting = true;
    try { G._fitInner(); }
    finally { G._fitting = false; }
  };
  G._fitInner = function () {
    const canvas = document.getElementById("c");
    const pr = Math.min(window.devicePixelRatio || 1, 1.75);
    let w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    if (window.visualViewport && visualViewport.width && visualViewport.height) {
      w = Math.max(1, Math.round(visualViewport.width));
      h = Math.max(1, Math.round(visualViewport.height));
    }
    if (renderer) {
      renderer.setPixelRatio(pr);
      renderer.setSize(w, h, false);
      if (G.resizePost) G.resizePost(Math.floor(w * pr), Math.floor(h * pr));
    }
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    if (hud) {
      hud.width = Math.floor(w * pr);
      hud.height = Math.floor(h * pr);
      hud.style.width = w + "px";
      hud.style.height = h + "px";
    }
    [chaseCam, studioCam, lineupCam].forEach((c) => {
      if (!c) return;
      c.aspect = w / h;
      c.updateProjectionMatrix();
    });
  };

  /* Cartoon squash & stretch on landing and on hits (render-only, physics untouched). */
  function _squash(m, k, t) {
    const u = m.userData;
    if (!u.baseScale) u.baseScale = m.scale.clone();
    const gnd = (G.track && G.track.heightAt) ? G.track.heightAt(k.x, k.y) : 0;
    const alt = (k.alt || 0) - gnd;
    const now = performance.now() / 1000;
    if (k._landImpact > 0) {
      u.sqT0 = now;
      u.sqAmp = Math.min(0.48, 0.16 + k._landImpact * 0.009);
      k._landImpact = 0;
    } else if (u.prevAlt != null && u.prevAlt > 1.2 && alt <= 0.3) {
      u.sqT0 = now; u.sqAmp = Math.min(0.36, 0.14 + u.prevAirT * 0.28);
    }
    if ((k.spinT || 0) > 0 && !(u.prevSpin > 0)) { u.sqT0 = now; u.sqAmp = 0.26; }
    u.prevAirT = alt > 0.6 ? (u.prevAirT || 0) + 1 / 60 : 0;
    u.prevAlt = alt; u.prevSpin = k.spinT || 0;
    let sy = 1, sx = 1;
    if (alt > 1.2) { sy = 1.14; sx = 0.90; } /* stretch in the air */
    if (u.sqT0 != null) {
      const e = now - u.sqT0;
      if (e < 0.45) {
        const w = Math.exp(-e * 7) * Math.cos(e * 26);
        sy = 1 - u.sqAmp * w;
        sx = 1 + u.sqAmp * 0.55 * w;
      } else u.sqT0 = null;
    }
    m.scale.set(u.baseScale.x * sx, u.baseScale.y * sy, u.baseScale.z * sx);
  }

  function _syncKarts(field, t, phase) {
    if (kartMeshes.size !== field.karts.length) G.rebuildKartMeshes();
    field.karts.forEach((k) => {
      const m = kartMeshes.get(k.id);
      if (!m) return;
      G.poseKart(m, k);
      _squash(m, k, t);
      /* wheels */
      if (m.userData.wheels) {
        const spin = (k.speed * 0.04) % (Math.PI * 2);
        m.userData.wheels.forEach((w) => { w.rotation.x -= spin; });
      }
      if (m.userData.capes) {
        m.userData.capes.forEach((c, i) => {
          c.rotation.x = 0.45 + i * 0.1 + Math.sin(t * 7 + i) * 0.28;
          c.rotation.y = 0.08 + Math.sin(t * 5 + i * 1.3) * 0.2;
        });
      }
      if (m.userData.rageLight) {
        m.userData.rageLight.material.emissiveIntensity = 0.6 + (k.rage || 0) * 2.5;
      }
      if (m.userData.roofBar && k.isPlayer) {
        const lb = k.boostT > 0 && k.boostKind === "lightbar";
        m.userData.roofBar.material.emissiveIntensity = lb ? 16 : 5;
        if (!m.userData.barHalo) {
          const halo = new (THREE().Mesh)(
            new (THREE().SphereGeometry)(2.4, 10, 8),
            new (THREE().MeshBasicMaterial)({ color: 0xb8e8ff, transparent: true, opacity: 0, depthWrite: false, fog: false })
          );
          halo.userData.noOutline = true;
          m.userData.roofBar.add(halo);
          m.userData.barHalo = halo;
        }
        m.userData.barHalo.material.opacity = lb ? 0.42 : 0.0;
        m.userData.barHalo.scale.setScalar(lb ? 1.5 + Math.sin(t * 22) * 0.18 : 0.2);
      }
      const fl = flameMeshes.get(k.id);
      if (fl) {
        const on = !!(k.boostT > 0.05);
        fl.visible = on;
        if (!on) fl.scale.set(0, 0, 0);
        else {
          const kindBoost = k.boostKind === "ultra" ? 0.85 : k.boostKind === "super" ? 0.45 : k.boostKind === "lightbar" ? 0.7 : 0.15;
          fl.scale.set(1.05 + kindBoost * 0.15, 1, 0.9 + Math.sin(t * 32) * 0.28 + kindBoost);
        }
      }
      /* Soft grounded contact shadow under every kart (fades in air). */
      let sh = contactShadows.get(k.id);
      if (!sh) {
        const realSh = G.isReal && G.isReal();
        const shMap = (realSh && G.makeContactShadowTex) ? G.makeContactShadowTex() : null;
        sh = new (THREE().Mesh)(
          shMap ? new (THREE().PlaneGeometry)(16, 10) : new (THREE().CircleGeometry)(7.2, 18),
          new (THREE().MeshBasicMaterial)({
            color: realSh ? 0x0a0a0a : 0x1a1430,
            map: shMap || null,
            transparent: true, opacity: realSh ? 0.72 : 0.34,
            depthWrite: false, fog: false, toneMapped: false,
          })
        );
        sh.rotation.x = -Math.PI / 2;
        sh.userData.noOutline = true;
        sh.userData.realContact = realSh;
        sh.frustumCulled = false;
        sh.renderOrder = 2;
        scene.add(sh);
        contactShadows.set(k.id, sh);
      }
      const gndS = (G.track && G.track.heightAt) ? G.track.heightAt(k.x, k.y) : 0;
      const airS = Math.max(0, (k.alt || 0) - gndS);
      /* Shrink and fade with height; gone by ~14 units of air. */
      const ss = Math.max(0, 1 - airS * 0.07);
      sh.position.set(k.x, gndS + 0.08, k.y);
      sh.rotation.set(-Math.PI / 2, 0, -(k.ang || 0));
      if (sh.userData.realContact) {
        sh.scale.set(Math.max(0.25, ss) * 1.2, Math.max(0.25, ss) * 1.2, 1);
        sh.material.opacity = (m.visible === false ? 0 : 0.9 * ss);
      } else {
        sh.scale.set(Math.max(0.18, ss) * 1.15, Math.max(0.18, ss) * 0.72, 1);
        sh.material.opacity = (m.visible === false ? 0 : 0.34 * ss);
      }
      sh.castShadow = false;
      sh.receiveShadow = false;
      sh.visible = m.visible !== false && ss > 0.05;
      if (m.userData.tag) {
        /* Tiny labels only; hide the player's own and keep rivals off during tight chase. */
        m.userData.tag.visible = false;
      }
    });
  }

  function _syncItems(field, t) {
    /* item boxes */
    const Tck = G.track;
    if (itemMeshes.length !== Tck.items.length) {
      itemMeshes.forEach((m) => scene.remove(m));
      itemMeshes = Tck.items.map(() => {
        const m = G.buildItemBox(G.mats);
        if (G.applyInk) G.applyInk(m, 0.12);
        scene.add(m);
        return m;
      });
    }
    Tck.items.forEach((it, i) => {
      const m = itemMeshes[i];
      m.visible = !!it.ready;
      if (!it.ready) return;
      m.position.set(it.x, _hy(Tck, it.x, it.y, 3.4) + Math.sin(t * 3 + it.x) * 0.45, it.y);
      m.rotation.y = t * 2.2;
    });
    field.slicks.forEach((s, i) => {
      if (!slickMeshes[i]) return;
      const m = slickMeshes[i];
      m.visible = s.life > 0;
      m.position.set(s.x, 0.14, s.y);
      m.material.opacity = G.clamp(s.life / 8, 0.2, 0.8);
    });
    for (let i = field.slicks.length; i < slickMeshes.length; i++) slickMeshes[i].visible = false;
    field.projectiles.forEach((p, i) => {
      if (!rocketMeshes[i]) return;
      const m = rocketMeshes[i];
      m.visible = true;
      m.position.set(p.x, 2.2, p.y);
      m.rotation.y = t * 8;
    });
    for (let i = field.projectiles.length; i < rocketMeshes.length; i++) rocketMeshes[i].visible = false;
    /* shards */
    shardPool.forEach((s) => {
      if (s.userData.life <= 0) { s.visible = false; return; }
      const dt = 1 / 60;
      s.userData.life -= dt;
      s.position.x += s.userData.vx * dt;
      s.position.y += s.userData.vy * dt;
      s.position.z += s.userData.vz * dt;
      s.userData.vy -= 38 * dt;
      s.rotation.x += 6 * dt;
      s.rotation.z += 4 * dt;
      if (s.position.y < 0.1) { s.position.y = 0.1; s.userData.vy *= -0.3; }
    });
  }

  function _chaseCam(field, dt, hard) {
    const p = field.player;
    /* Arcade kart framing (Mario Kart-style): further back and higher so
       the whole truck sits small in the lower third, looking down the road.
       Was Stage 3: back=30, height=9.4, look=7, lookY=5.5, fov=52. */
    const BACK = 52, HEIGHT = 21, LOOK = 22, LOOK_Y = 4.6;
    const FOV_BASE = 54, FOV_BOOST = 5, MIN_BACK = 24;
    const alt = p.alt || 0;
    const fx = Math.cos(p.ang), fz = Math.sin(p.ang);
    const T = G.track;
    /* Elevated decks (Tide Run) keep the chase cam a full HEIGHT above the truck
       so the waterway reads far below. Jumps on flat tracks still use the 0.65 ease. */
    const deckFollow = !!(T && T.heightAt);
    let back = BACK, height = HEIGHT + alt * (deckFollow ? 1 : 0.65);
    const roofs = (T && T.roofs) || [];
    const walls = (T && T.walls) || [];

    function inBox(x, z, ox, oz, ang, hl, hw) {
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const dx = x - ox, dy = z - oz;
      return Math.abs(dx * ca + dy * sa) <= hl && Math.abs(-dx * sa + dy * ca) <= hw;
    }
    function roofAt(x, z, pad) {
      pad = pad || 0;
      for (let i = 0; i < roofs.length; i++) {
        const r = roofs[i];
        if (inBox(x, z, r.x, r.y, r.ang, r.hl + pad, r.hw + pad)) return r;
      }
      return null;
    }
    function wallHitsSeg(x0, z0, x1, z1, yCam) {
      for (let i = 0; i < walls.length; i++) {
        const w = walls[i];
        if (yCam > (w.y0 || 0) + (w.h || 14) + 1.5) continue;
        const ca = Math.cos(w.ang), sa = Math.sin(w.ang);
        const hl = w.hl + 1.4, hd = w.hd + 1.4;
        const ax = (x0 - w.x) * ca + (z0 - w.y) * sa;
        const ay = -(x0 - w.x) * sa + (z0 - w.y) * ca;
        const bx = (x1 - w.x) * ca + (z1 - w.y) * sa;
        const by = -(x1 - w.x) * sa + (z1 - w.y) * ca;
        for (let t = 0; t <= 1.001; t += 0.07) {
          const lx = ax + (bx - ax) * t, ly = ay + (by - ay) * t;
          if (Math.abs(lx) <= hl && Math.abs(ly) <= hd) return w;
        }
      }
      return null;
    }
    function propHitsSeg(x0, z0, x1, z1) {
      const props = (T && T.props) || [];
      for (let i = 0; i < props.length; i++) {
        const pr = props[i];
        if (!pr || (pr.kind !== "tombstone" && pr.kind !== "crypt")) continue;
        const rad = (pr.kind === "crypt" ? 8 : 4.2) * (pr.scale || 1) * 0.55;
        const ax = x1 - x0, ay = z1 - z0;
        const den = ax * ax + ay * ay || 1;
        const tt = Math.max(0, Math.min(1, ((pr.x - x0) * ax + (pr.y - z0) * ay) / den));
        const qx = x0 + ax * tt, qy = z0 + ay * tt;
        const dx = pr.x - qx, dy = pr.y - qy;
        if (dx * dx + dy * dy < rad * rad) return pr;
      }
      return null;
    }
    function roofClearance(x, z, h) {
      const r = roofAt(x, z, 10);
      if (!r) return h;
      const bot = r.yBot != null ? r.yBot : 14.5;
      return Math.min(h, bot - 2.2);
    }
    /* On a high-rise descent the deck behind the truck is higher than the
       camera's default height; lift so the lens stays above the roadway. */
    function deckClearance(x, z, h) {
      if (!deckFollow || !T.heightAt) return h;
      const deck = T.heightAt(x, z) || 0;
      if (deck < 2) return h;
      return Math.max(h, deck + 10);
    }

    /* Pull in if a graffiti/underpass wall sits between camera and truck;
       duck if the camera path is under a roof slab. */
    let picked = false;
    for (let t = 1; t >= MIN_BACK / BACK - 0.001; t -= 0.07) {
      const b = BACK * t;
      const cx = p.x - fx * b, cz = p.y - fz * b;
      let h = height;
      for (let i = 0; i <= 6; i++) {
        const u = i / 6;
        const sx = p.x - fx * b * u, sz = p.y - fz * b * u;
        h = roofClearance(sx, sz, h);
        h = deckClearance(sx, sz, h);
      }
      /* Look a little behind the desired cam so we duck before hitting the lip. */
      h = roofClearance(cx - fx * 14, cz - fz * 14, h);
      h = deckClearance(cx - fx * 14, cz - fz * 14, h);
      if (wallHitsSeg(cx, cz, p.x, p.y, h) || propHitsSeg(cx, cz, p.x, p.y)) continue;
      back = b;
      height = h;
      picked = true;
      break;
    }
    if (!picked) {
      back = MIN_BACK;
      height = roofClearance(p.x - fx * back, p.y - fz * back, height);
    }

    const tx = p.x - fx * back;
    const tz = p.y - fz * back;
    let ty = deckClearance(tx, tz, height);
    const rHere = roofAt(tx, tz, 2);
    if (rHere && ty > rHere.yBot - 1.6) ty = rHere.yBot - 1.8;

    if (hard || !chaseCam.userData.ready) {
      chaseCam.position.set(tx, ty, tz);
      chaseCam.userData.ready = true;
    } else {
      const lowering = ty < chaseCam.position.y - 0.4;
      const k = 1 - Math.pow(lowering ? 1e-7 : 0.012, dt || 0.016);
      chaseCam.position.x = G.lerp(chaseCam.position.x, tx, k);
      chaseCam.position.y = G.lerp(chaseCam.position.y, ty, k);
      chaseCam.position.z = G.lerp(chaseCam.position.z, tz, k);
      const rNow = roofAt(chaseCam.position.x, chaseCam.position.z, 1);
      if (rNow && chaseCam.position.y > rNow.yBot - 1.4) {
        chaseCam.position.y = rNow.yBot - 1.6;
      }
    }

    const lx = p.x + fx * LOOK;
    const lz = p.y + fz * LOOK;
    let sx = 0, sy = 0, sz = 0;
    if (G.shakeT > 0) {
      sx = G.rand(-1, 1) * G.shakeT * 1.4;
      sy = G.rand(-0.5, 0.5) * G.shakeT;
      sz = G.rand(-1, 1) * G.shakeT * 1.4;
    }
    chaseCam.lookAt(lx + sx, LOOK_Y + alt * (deckFollow ? 1 : 0.5) + sy, lz + sz);

    /* Sane boost FOV kick — widen a little, then ease back. */
    const boost = G.clamp((p.boostT || 0) / 0.35, 0, 1);
    const wantFov = FOV_BASE + FOV_BOOST * boost;
    const fk = 1 - Math.pow(0.02, dt || 0.016);
    chaseCam.fov += (wantFov - chaseCam.fov) * fk;
    chaseCam.updateProjectionMatrix();

    if (G._sun) {
      /* Cel key light comes from the camera's side of the truck (rotated a bit
         right, ~40deg up): the tailgate + bed + roof the chase cam sees are in
         the lit band, the right flank mid, the far flank shadow. Tied to the
         actual camera position so drifts / yaw stay lit too. */
      let cdx = chaseCam.position.x - p.x, cdz = chaseCam.position.z - p.y;
      const cl = Math.hypot(cdx, cdz) || 1;
      cdx /= cl; cdz /= cl;
      const rs = 0.45, cr = Math.cos(rs), sr = Math.sin(rs);
      const sx = cdx * cr - cdz * sr, sz = cdx * sr + cdz * cr;
      G._sun.position.set(p.x + sx * 140, G._sunH || 118, p.y + sz * 140);
      G._sun.target.position.set(p.x, 0, p.y);
      G._sun.target.updateMatrixWorld();
      if (!G._sun.target.parent) scene.add(G._sun.target);
    }
    if (G._fill) {
      G._fill.position.set(
        p.x - fx * (back + 6),
        Math.max(height, 12) + 5,
        p.y - fz * (back + 6)
      );
      if (G._fill.target) {
        G._fill.target.position.set(p.x, 5, p.y);
        G._fill.target.updateMatrixWorld();
        if (!G._fill.target.parent) scene.add(G._fill.target);
      }
    }
    G._chaseInfo = {
      back: back, height: height, camY: chaseCam.position.y,
      camX: chaseCam.position.x, camZ: chaseCam.position.z,
      fov: chaseCam.fov, look: LOOK, lookY: LOOK_Y,
      ducked: !!(rHere || height < HEIGHT + alt * 0.65 - 0.5),
      pulled: back < BACK - 0.5,
      alt: alt,
    };
  }
  G.getChaseInfo = function () { return G._chaseInfo || null; };

  function _studioCam(field, t, close) {
    const p = field.player;
    const cx = p.x, cz = p.y;
    const T = G.track;
    const alt = p.alt || (T && T.heightAt ? T.heightAt(p.x, p.y) : 0) || 0;
    /* Tide Run title: a wide hero looking up the climb, not an under-truck close-up.
       (The start sits on the ramp; a world-Y of 8.6 used to land under the deck.) */
    if (!close && T && T.id === "surfcity") {
      const yaw = p.ang + Math.PI + 0.42 + Math.sin((t || 0) * 0.2) * 0.04;
      const dist = 96;
      studioCam.fov = 52;
      studioCam.position.set(
        cx + Math.cos(yaw) * dist,
        alt + 26,
        cz + Math.sin(yaw) * dist
      );
      studioCam.lookAt(
        cx + Math.cos(p.ang) * 28,
        alt + 14,
        cz + Math.sin(p.ang) * 28
      );
      studioCam.updateProjectionMatrix();
      if (G._sun) {
        const sy = p.ang + 0.35;
        G._sun.position.set(cx + Math.cos(sy) * 80, alt + 140, cz + Math.sin(sy) * 80);
        G._sun.target.position.set(cx, alt, cz);
        G._sun.target.updateMatrixWorld();
        if (!G._sun.target.parent) scene.add(G._sun.target);
      }
      return;
    }
    const dist = close ? 28 : 30;
    /* Front-right 3/4, slightly elevated, matching the illustration (hood on the right). */
    const yaw = p.ang + 0.78 + Math.sin((t || 0) * 0.25) * 0.03;
    studioCam.fov = close ? 42 : 42;
    studioCam.position.set(
      cx + Math.cos(yaw) * dist,
      (close ? 8.2 : 8.6) + alt,
      cz + Math.sin(yaw) * dist
    );
    studioCam.lookAt(cx + Math.cos(p.ang) * 1.0, 3.4 + alt, cz + Math.sin(p.ang) * 1.0);
    studioCam.updateProjectionMatrix();
    if (G._sun) {
      const sy = p.ang + 0.35;
      G._sun.position.set(cx + Math.cos(sy) * 70, 110, cz + Math.sin(sy) * 70);
      G._sun.target.position.set(cx, 0, cz);
      G._sun.target.updateMatrixWorld();
      if (!G._sun.target.parent) scene.add(G._sun.target);
    }
  }

  G.snapChaseCam = function () {
    if (chaseCam) chaseCam.userData.ready = false;
  };

  G.getCamMode = function () { return camMode; };

  G.thawCam = function () {
    G._camFrozen = false;
    G._hideHud = false;
    if (hud) hud.style.visibility = "";
  };

  G.freezeCam = function (pos, look) {
    camMode = "freeze";
    G._camFrozen = true;
    G._hideHud = true;
    activeCam = chaseCam;
    chaseCam.position.set(pos[0], pos[1], pos[2]);
    chaseCam.lookAt(look[0], look[1], look[2]);
    /* Clear overlay immediately so a mid-frame screenshot cannot keep stale HUD. */
    if (hctx && hud) {
      hctx.setTransform(1, 0, 0, 1, 0, 0);
      hctx.clearRect(0, 0, hud.width, hud.height);
      hud.style.visibility = "hidden";
    }
  };

  G.setCamMode = function (mode) {
    /* Frozen photo plates stay frozen until thawCam (startRace, showroom, etc.). */
    if (G._camFrozen && mode !== "freeze") return;
    camMode = mode || "chase";
    if (mode !== "freeze") G._hideHud = false;
    if (mode === "showroom" || mode === "studio") activeCam = studioCam;
    else if (mode === "lineup") activeCam = lineupCam;
    else activeCam = chaseCam;
  };

  /* Park every racer in a row for the lineup screenshot */
  G.layoutLineup = function () {
    if (!G.field) return;
    const start = G.track.pointAt(40);
    const hx = start.dx, hy = start.dy;
    const px = -hy, py = hx;
    G.field.karts.forEach((k, i) => {
      const slot = i - (G.field.karts.length - 1) / 2;
      k.x = start.x + hx * 8 + px * slot * 16;
      k.y = start.y + hy * 8 + py * slot * 16;
      k.ang = Math.atan2(hy, hx);
      k.speed = 0; k.vx = 0; k.vy = 0;
    });
    _syncKarts(G.field, 0, "title");
    const mid = G.field.karts[Math.floor(G.field.karts.length / 2)];
    lineupCam.position.set(mid.x - hx * 72 + px * 2, 13, mid.y - hy * 72 + py * 2);
    lineupCam.lookAt(mid.x, 3.2, mid.y);
    if (G.thawCam) G.thawCam();
    camMode = "lineup";
    activeCam = lineupCam;
    kartMeshes.forEach((m) => { if (m.userData.tag) m.userData.tag.visible = true; });
  };

  G.updateWorld = function (dt, time, field, phase) {
    clockTime = time;
    if (G.ohYeahT > 0) G.ohYeahT -= dt;
    if (G.shortcutT > 0) G.shortcutT -= dt;
    if (G.lakeSplashT > 0) G.lakeSplashT -= dt;
    if (G.shakeT > 0) G.shakeT -= dt;
    if (field) {
      _syncKarts(field, time, phase);
      _syncItems(field, time);
    }
    _tickExtras(dt, time, field);
    if (field) _syncComicBursts(field, dt);
    if (G.tickRealFX) G.tickRealFX(dt, time, field, phase);
    if (G._skzTick) G._skzTick(time);
    if (G.tickScenery) G.tickScenery(dt, time);
    if (G.tickTideWorld) G.tickTideWorld(dt, time);
    if (G._kitTick) G._kitTick(dt, time, field, phase);
    if (G._densityTick) G._densityTick(dt, time);
    if (G._skyStars && G._skyStars.material) {
      G._skyStars.material.opacity = 0.65 + 0.35 * Math.sin(time * 3.2);
    }
    if (G._gyStars && G._gyStars.material) {
      G._gyStars.material.opacity = 0.55 + 0.45 * Math.sin(time * 4.5);
    }
    if (G._gyFog && G._gyFog.visible) {
      G._gyFog.children.forEach(function (puff, i) {
        puff.position.y = 1.6 + Math.sin(time * 0.35 + i * 0.7) * 0.5;
        puff.rotation.y += (dt || 0.016) * 0.08;
      });
    }
    if (G._skyRoot && activeCam) G._skyRoot.position.copy(activeCam.position);
    if (camMode === "showroom") _studioCam(field, time, true);
    else if (camMode === "studio" || phase === "title") _studioCam(field, time, false);
    else if (camMode === "lineup" || camMode === "freeze") { /* camera already set */ }
    else _chaseCam(field, dt, phase === "countdown" && time < 0.05);
    if (padGroup) padGroup.visible = false;
  };

  G.renderFrame = function (phase, field, race, time) {
    if (G._hideHud && hctx && hud) {
      hctx.setTransform(1, 0, 0, 1, 0, 0);
      hctx.clearRect(0, 0, hud.width, hud.height);
    }
    if (G.setDriverPose) {
      const lounge = (phase === "title" || phase === "finish") && camMode !== "freeze";
      /* frameArtCompare sets freeze + lounge explicitly */
      if (camMode !== "freeze") G.setDriverPose(lounge ? "lounge" : "cab");
    }
    if (phase === "title" && camMode === "chase") G.setCamMode("studio");
    if (phase !== "title" && (camMode === "studio") && camMode !== "showroom" && camMode !== "lineup") G.setCamMode("chase");
    if (phase !== "title" && camMode === "studio") G.setCamMode("chase");
    if (field && field.player) G.caAmount = 0;
    G._posterLook = (phase === "title" && camMode !== "lineup" && camMode !== "showroom" && camMode !== "freeze");
    if (G._skyRoot && activeCam) G._skyRoot.position.copy(activeCam.position);
    if (G.celSkyTick) G.celSkyTick(field, phase);
    if (G.tickRealSky) G.tickRealSky(clockTime);
    if (G.tickWater) G.tickWater(clockTime || time || 0);
    if (G.celPass) G.celPass(scene);
    if (G.renderPost) G.renderPost(renderer, scene, activeCam);
    else renderer.render(scene, activeCam);
    const ctx = hctx;
    const L = G.hudLayout();
    const dpr = L.dpr || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, hud.width, hud.height);
    /* Leave letterboxes transparent so the 3D title/race view shows through.
       Uniform 16:9 HUD so portrait no longer stretches the menu or buttons. */
    ctx.setTransform(dpr * L.s, 0, 0, dpr * L.s, dpr * L.ox, dpr * L.oy);
    ctx.imageSmoothingEnabled = false;
    if (camMode === "freeze" || G._hideHud) {
      /* photo / scenery plates — no HUD, no touch chrome, no speed lines */
      if (G.ohYeahT > 0) drawOhYeah(ctx, G.ohYeahT);
      if (G.shortcutT > 0) drawShortcut(ctx, G.shortcutT);
      G.renderCRT(ctx);
      return;
    } else if (phase === "title" && camMode !== "lineup" && camMode !== "showroom") {
      G.renderTitle(ctx, time);
    } else if (camMode === "showroom") {
      G.drawText(ctx, "COTY'S CYBERTRUCK", HW / 2, 28, "#ffd400", 3, "center", true);
      G.drawText(ctx, "THERAPY TOASTER", HW / 2, HH - 40, "#fff", 2, "center", true);
    } else if (camMode === "lineup") {
      G.drawText(ctx, "THE FIELD", HW / 2, 24, "#ffd400", 3, "center", true);
    } else {
      G.renderHUD(ctx, field, race, time);
      if (phase === "finish") G.renderFinish(ctx, field, race);
    }
    if (G.ohYeahT > 0 && camMode !== "showroom") {
      drawOhYeah(ctx, G.ohYeahT);
    }
    if (G.shortcutT > 0 && camMode !== "showroom") {
      drawShortcut(ctx, G.shortcutT);
    }
    /* comic speed lines — ink streaks from the frame edges */
    /* TKS3: realistic mode only streaks while boosting, and only at the frame
       edges (they used to cross the road and the sky at every cruise speed). */
    const realLines = G.isReal && G.isReal();
    const wantLines = field && field.player && (realLines ? field.player.boostT > 0 : (field.player.speed > 155 || field.player.boostT > 0));
    if (camMode !== "freeze" && !G._hideHud && wantLines && phase === "race") {
      const boost = field.player.boostT > 0;
      const n = realLines ? 18 : (boost ? 28 : 16);
      ctx.save();
      ctx.lineCap = "round";
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + (i * 0.37) + time * (boost ? 0.8 : 0.25);
        const r0 = (realLines ? 380 : 260) + (i * 53) % 120;
        const r1 = r0 + (boost ? (realLines ? 130 : 160) : 90);
        ctx.strokeStyle = realLines ? "rgba(255,255,255,0.32)" : (boost ? "rgba(255,255,255,0.75)" : "rgba(255,255,255,0.45)");
        ctx.lineWidth = realLines ? 2 : (boost ? 4 : 2.5);
        ctx.beginPath();
        ctx.moveTo(HW / 2 + Math.cos(a) * r0, HH / 2 + Math.sin(a) * r0);
        ctx.lineTo(HW / 2 + Math.cos(a) * r1, HH / 2 + Math.sin(a) * r1);
        ctx.stroke();
        if (boost && !realLines) {
          ctx.strokeStyle = "rgba(255, 240, 160, 0.45)";
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    G.renderTouch(ctx, phase);
    G.renderCRT(ctx);
  };

  G.renderHUD = function (ctx, field, race, t) {
    const p = field.player;
    const panel = G.inkPanel || function (c, x, y, w, h, f, s) {
      c.fillStyle = f || "rgba(10,8,12,0.82)"; c.fillRect(x, y, w, h);
      c.strokeStyle = "#0a0a0c"; c.lineWidth = 4; c.strokeRect(x, y, w, h);
    };
    panel(ctx, 12, 8, 200, 36, "rgba(12,8,14,0.88)", "#ffd400", 5);
    const nLaps = (race && race.laps) || (G.track && G.track.laps) || 3;
    G.drawText(ctx, "LAP " + Math.min(nLaps, p.laps + 1) + "/" + nLaps, 22, 16, "#ffd400", 2, "left", true);
    const place = p.place || field.karts.length;
    const suf = place === 1 ? "ST" : place === 2 ? "ND" : place === 3 ? "RD" : "TH";
    panel(ctx, HW / 2 - 70, 8, 140, 36, "rgba(12,8,14,0.88)", "#fff", 5);
    G.drawText(ctx, place + suf, HW / 2, 16, "#fff", 2, "center", true);
    panel(ctx, HW - 212, 8, 200, 36, "rgba(12,8,14,0.88)", "#ffd400", 5);
    G.drawText(ctx, _fmtTime(race.timer), HW - 22, 16, "#ffd400", 2, "right", true);

    /* item box + roulette — comic toast stamp */
    panel(ctx, 16, 54, 160, 86, "rgba(12,8,14,0.9)", "#ffd400", 6);
    let shown = p.item;
    if (p.rouletteT > 0) {
      const names = G.ITEM_NAMES;
      shown = names[Math.floor((t * 12) % names.length)];
    }
    if (shown) {
      const label = shown === "rocket" ? "TOAST" : shown === "butter" ? "BUTTER" : "850HP";
      const sub = shown === "rocket" ? "ROCKET" : shown === "butter" ? "BLASTER" : "LIGHTBAR";
      G.drawText(ctx, label, 93, 70, "#fff", 2, "center");
      G.drawText(ctx, sub, 93, 96, "#ffd400", 2, "center");
    } else {
      G.drawText(ctx, "ITEM", 93, 84, "#666", 2, "center");
    }

    if (p.drifting || p.driftTier) {
      const cols = ["#6a6a70", "#00f0ff", "#ff8a00", "#ff2bd6"];
      const names = ["", "MINI", "SUPER", "ULTRA"];
      const dy = G.showTouch ? 100 : (HH - 70);
      panel(ctx, HW / 2 - 126, dy, 252, 20, "rgba(12,8,14,0.85)", "#0a0a0c", 4);
      ctx.fillStyle = cols[p.driftTier] || "#00f0ff";
      ctx.fillRect(HW / 2 - 120, dy + 6, G.clamp(p.driftTime / 1.28, 0, 1) * 240, 12);
      if (p.driftTier) G.drawText(ctx, names[p.driftTier], HW / 2, dy - 18, cols[p.driftTier], 2, "center", true);
    }
    if (p.boostT > 0) {
      panel(ctx, HW / 2 - 170, 52, 340, 36, "rgba(12,8,14,0.88)", "#ffd400", 5);
      const bLab = p.boostKind === "lightbar" ? "850HP LIGHTBAR"
        : p.boostKind === "ultra" ? "ULTRA BOOST"
        : p.boostKind === "super" ? "SUPER BOOST"
        : p.boostKind === "mini" ? "MINI BOOST"
        : (p.boostKind === "landing" || p.boostKind === "land" || p.boostKind === "trick") ? "NICE LANDING"
        : "BOOST";
      G.drawText(ctx, bLab, HW / 2, 60, "#ffd400", 2, "center", true);
    }
    if (race.phase === "countdown") {
      const n = race.count;
      const word = n > 0 ? String(n) : "GO!";
      ctx.save();
      ctx.translate(HW / 2, HH / 2 - 20);
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = (i % 2 === 0) ? 150 : 90;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = n > 0 ? "#ffde00" : "#00f0ff";
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = "#0a0a0c";
      ctx.stroke();
      ctx.restore();
      G.drawText(ctx, word, HW / 2, HH / 2 - 40, "#0a0a0c", 10, "center", false);
    }
    _minimap(ctx, field);
  };

  function _minimap(ctx, field) {
    const s = 150, ts = G.track.size;
    const x = HW - 170, y = G.showTouch ? 56 : (HH - 170);
    if (G.inkPanel) G.inkPanel(ctx, x - 8, y - 8, s + 16, s + 16, "rgba(12,8,14,0.9)", "#ffd400", 5);
    else { ctx.fillStyle = "rgba(5,5,8,0.7)"; ctx.fillRect(x - 4, y - 4, s + 8, s + 8); }
    if (!G._mini) {
      const mc = G.makeCanvas(s, s);
      mc.ctx.imageSmoothingEnabled = true;
      if (G.track.map) mc.ctx.drawImage(G.track.map, 0, 0, s, s);
      G._mini = mc.c;
    }
    ctx.drawImage(G._mini, x, y, s, s);
    field.karts.forEach((k) => {
      const px = x + (k.x / ts) * s;
      const py = y + (k.y / ts) * s;
      ctx.fillStyle = k.isPlayer ? "#fff" : k.color;
      ctx.fillRect(px - 2, py - 2, 5, 5);
    });
  }

  function _fmtTime(t) {
    t = Math.max(0, t || 0);
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    const c = Math.floor((t * 100) % 100);
    return m + "'" + String(s).padStart(2, "0") + "." + String(c).padStart(2, "0");
  }

  G.renderTitle = function (ctx, t) {
    const paperTop = 150, paperBot = 200;
    /* Torn yellow-paper bands, poster style — truck in the middle stays visible. */
    function paperBand(y, h, edge) {
      ctx.save();
      ctx.fillStyle = "#e8c84a";
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(HW, y);
      ctx.lineTo(HW, y + h);
      const steps = 14;
      for (let i = 0; i <= steps; i++) {
        const x = HW - (HW * i) / steps;
        const jig = Math.sin(i * 1.7 + (edge === "top" ? 0.4 : 2.2)) * 7;
        ctx.lineTo(x, y + h + jig);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#0a0a0a";
      ctx.lineWidth = 4;
      ctx.stroke();
      /* grain */
      ctx.globalAlpha = 0.08;
      for (let i = 0; i < 80; i++) {
        ctx.fillStyle = i % 2 ? "#fff" : "#6a4a10";
        ctx.fillRect(Math.random() * HW, y + Math.random() * h, 3, 2);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }
    paperBand(-8, 132, "bot");
    paperBand(HH - 210, 220, "top");

    const drawP = G.drawPosterText || function (c, str, x, y, o) {
      G.drawText(c, str, x, y, o.fill || "#111", Math.max(2, Math.round((o.size || 32) / 16)), o.align || "center", true);
    };
    drawP(ctx, "MR. TOASTY'S  CYBERTOASTER KART", HW / 2, 18, {
      size: 28, fill: "#111111", stroke: "#111", lw: 4, align: "center", banner: false, fringe: 1.5
    });
    drawP(ctx, "WE'RE GOING CYBER", HW / 2, 52, {
      size: 62, fill: "#111111", stroke: "#0a0a0a", lw: 8, align: "center", banner: true, fringe: 3
    });

    const pulse = 0.65 + 0.35 * Math.sin(t * 6);
    const catalog = G.titleCards ? G.titleCards() : (G.TRACK_CATALOG || []);
    const sel = G.cupPick ? "grandprix" : (G.trackId || "suburb");
    const gap = catalog.length > 4 ? 10 : 14;
    const cardW = Math.min(catalog.length > 2 ? 248 : 300, Math.floor((HW - 40 - gap * (catalog.length - 1)) / catalog.length)), cardH = 62;
    const totalW = catalog.length * cardW + (catalog.length - 1) * gap;
    const x0 = HW / 2 - totalW / 2;
    const cy = HH - 176;
    if (!(G.showTouch && G.hudLayout && G.hudLayout().portrait)) catalog.forEach(function (tr, i) {
      const x = x0 + i * (cardW + gap);
      const on = tr.id === sel;
      ctx.save();
      const CARD = { graveyard: ["#c44a7a", "#f2d56a"], surfcity: ["#7ed0e8", "#b8e4f2"], town: ["#ffb347", "#f6d58a"],
        prizefloor: ["#ff7ad9", "#f0c8e8"], grandprix: ["#ffffff", "#e8e4d8"] };
      const cc = CARD[tr.id] || ["#ffe14a", "#f2d56a"];
      ctx.fillStyle = on ? cc[0] : cc[1];
      ctx.strokeStyle = "#0a0a0a";
      ctx.lineWidth = on ? 6 : 4;
      ctx.beginPath();
      ctx.rect(x, cy, cardW, cardH);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      drawP(ctx, tr.short || tr.name, x + cardW / 2, cy + 8, {
        size: cardW < 210 ? 19 : 22, fill: "#111", stroke: "#111", lw: 0, align: "center", fringe: 0, banner: true
      });
      drawP(ctx, tr.gp ? ((tr.laps || 5) + " RACES") : ((tr.laps || 3) + " LAPS"), x + cardW / 2, cy + 34, {
        size: 16, fill: "#111", stroke: "#111", lw: 0, align: "center", fringe: 0
      });
    });
    G._trackCards = catalog.map(function (tr, i) {
      return { id: tr.id, name: tr.name, short: tr.short || tr.name, x: x0 + i * (cardW + gap), y: cy, w: cardW, h: cardH };
    });
    const psW = 360, psH = 44;
    const hideTitleChrome = G.showTouch && G.hudLayout && G.hudLayout().portrait;
    if (!hideTitleChrome && pulse > 0.4) {
      ctx.fillStyle = "#ffde00";
      ctx.strokeStyle = "#0a0a0a";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.rect(HW / 2 - psW / 2, HH - 108, psW, psH);
      ctx.fill();
      ctx.stroke();
      drawP(ctx, "PRESS START", HW / 2, HH - 100, {
        size: 28, fill: "#111", stroke: "#111", lw: 0, align: "center", banner: true, fringe: 1.2
      });
    }
    const hint = G.drawPosterText
      ? function (s, x, y, a) { G.drawPosterText(ctx, s, x, y, { size: 16, fill: "#1a1a1a", stroke: "#1a1a1a", lw: 0, align: a || "center", fringe: 0 }); }
      : function (s, x, y, a) { G.drawText(ctx, s, x, y, "#222", 2, a || "center"); };
    hint("ENTER / TAP     LEFT / RIGHT  SELECT TRACK", HW / 2, HH - 54, "center");
    hint("CRT " + (G.crtOn ? "ON" : "OFF") + "  (C)   " + (G.quality === "low" ? "LOW" : "HIGH") + "  (Q)   " + ((G.isCel && G.isCel()) ? "CEL" : "REAL") + "  (V)", 24, HH - 32, "left");
    hint("CREDITS.MD", 24, HH - 14, "left");
    const current = (G.track && G.track.shortName) || "Monday Errands";
    if (G.cupPick) hint("GRAND PRIX  " + (G.TRACK_CATALOG || []).length + " RACES", HW - 24, HH - 32, "right");
    else hint(current.toUpperCase() + "  " + (((G.track && G.track.laps) || 3) + " LAPS"), HW - 24, HH - 32, "right");
  };

  G.renderFinish = function (ctx, field, race) {
    ctx.fillStyle = "rgba(8,6,10,0.72)";
    ctx.fillRect(0, 0, HW, HH);
    if (G.inkPanel) G.inkPanel(ctx, HW / 2 - 380, 28, 760, 56, "rgba(12,8,14,0.92)", "#ffd400", 7);
    const cup = G.cup;
    const head = cup ? ("GRAND PRIX " + (cup.idx + 1) + "/" + cup.order.length + (cup.idx + 1 >= cup.order.length ? " FINAL" : "")) : "COMMUTE COMPLETE";
    G.drawText(ctx, head, HW / 2, 44, "#ffd400", 4, "center", true);
    const order = field.karts.slice().sort((a, b) => a.place - b.place);
    order.forEach((k, i) => {
      const y = 120 + i * 52;
      const col = k.isPlayer ? "#fff" : k.color;
      const suf = k.place === 1 ? "ST" : k.place === 2 ? "ND" : k.place === 3 ? "RD" : "TH";
      G.drawText(ctx, k.place + suf, 120, y, "#ffd400", 3, "left");
      G.drawText(ctx, k.name, 280, y + 6, col, 2, "left");
      if (cup) {
        G.drawText(ctx, "+" + (cup.last[k.id] || 0), HW - 300, y + 6, "#00f0ff", 2, "right");
        G.drawText(ctx, (cup.pts[k.id] || 0) + " PTS", HW - 80, y + 6, "#ffd400", 2, "right");
      } else {
        G.drawText(ctx, _fmtTime(k.finishTime || race.timer), HW - 80, y + 6, "#00f0ff", 2, "right");
      }
    });
    const blink = (Math.sin(G.now() * 6) * 0.5 + 0.5) > 0.25;
    let msg = "PRESS START TO RESTART";
    if (cup) {
      if (cup.idx + 1 < cup.order.length) {
        const nx = (G.TRACK_CATALOG || []).find(function (t) { return t.id === cup.order[cup.idx + 1]; });
        msg = "PRESS START  NEXT: " + ((nx && (nx.short || nx.name)) || "").toUpperCase();
      } else {
        const champ = Object.keys(cup.pts).sort(function (a, b) { return cup.pts[b] - cup.pts[a]; })[0];
        const ck = field.karts.find(function (k) { return k.id === champ; });
        G.drawText(ctx, "CHAMPION: " + ((ck && ck.name) || champ), HW / 2, HH - 96, "#ffd400", 3, "center", true);
        msg = "PRESS START FOR TITLE";
      }
    }
    if (blink) G.drawText(ctx, msg, HW / 2, HH - 48, "#fff", 2, "center", true);
  };

  G.renderCRT = function (ctx) {
    if (!G.crtOn) return;
    ctx.fillStyle = "rgba(0,0,0,0.10)";
    for (let y = 0; y < HH; y += 3) ctx.fillRect(0, y, HW, 1);
    const g = ctx.createRadialGradient(HW / 2, HH / 2, 120, HW / 2, HH / 2, 800);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.35)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, HW, HH);
  };

  G.renderTouch = function (ctx, phase) {
    const L = G.hudLayout();
    const W = L.cssW, H = L.cssH, dpr = L.dpr || 1;
    const pad = Math.max(12, Math.min(W, H) * 0.03);
    const minS = 52;
    const portrait = !!L.portrait;
    const btns = [];
    function add(id, x, y, w, h, label, lit, extra) {
      const b = Object.assign({ id, x, y, w, h, label, lit: !!lit }, extra || {});
      btns.push(b);
      return b;
    }
    function mapHud(hx, hy, hw, hh) {
      return { x: L.ox + hx * L.s, y: L.oy + hy * L.s, w: hw * L.s, h: hh * L.s };
    }
    if (phase === "title" || phase === "finish") {
      const cards = G._trackCards || [];
      if (phase === "title") {
        if (portrait) {
          const rowH = Math.max(minS, 58);
          const startH = Math.max(56, 60);
          const gap = 8;
          const rowY = H - pad - startH - gap - rowH;
          const catalog = G.titleCards ? G.titleCards() : (G.TRACK_CATALOG || cards);
          const nAll = Math.max(1, catalog.length || 3);
          const rows = nAll > 3 ? 2 : 1;
          const n = Math.ceil(nAll / rows);
          const cw = Math.min(160, (W - pad * 2 - gap * (n - 1)) / n);
          const total = n * cw + (n - 1) * gap;
          const x0 = (W - total) / 2;
          const selId = G.cupPick ? "grandprix" : (G.trackId || "suburb");
          catalog.forEach(function (tr, i) {
            const on = (tr.id || tr.trackId) === selId;
            const r = Math.floor(i / n), c = i % n;
            add("track", x0 + c * (cw + gap), rowY - (rows - 1 - r) * (rowH + gap), cw, rowH, (tr.short || tr.name || tr.id || "").toString(), on, { trackId: tr.id });
          });
          add("start", W / 2 - 140, H - pad - startH, 280, startH, phase === "finish" ? "RESTART" : "PRESS START", true);
        } else {
          cards.forEach(function (tr) {
            const m = mapHud(tr.x, tr.y, tr.w, tr.h);
            m.h = Math.max(m.h, minS);
            m.y = Math.min(m.y, H - m.h - 70);
            add("track", m.x, m.y, m.w, m.h, tr.short || tr.name || tr.id, tr.id === (G.cupPick ? "grandprix" : (G.trackId || "suburb")), { trackId: tr.id });
          });
          const st = mapHud(HW / 2 - 180, HH - 118, 360, 56);
          st.h = Math.max(st.h, 56);
          st.w = Math.max(st.w, 240);
          st.x = (W - st.w) / 2;
          st.y = Math.min(Math.max(st.y, 8), H - st.h - pad);
          add("start", st.x, st.y, st.w, st.h, "PRESS START", true);
        }
        add("crt", pad, pad, Math.max(88, 44), Math.max(44, 44), "CRT " + (G.crtOn ? "ON" : "OFF"), !!G.crtOn);
        add("style", pad + 100, pad, Math.max(88, 44), Math.max(44, 44), (G.isCel && G.isCel()) ? "CEL" : "REAL", true);
      } else {
        add("start", W / 2 - 140, H - pad - 60, 280, 60, "RESTART", true);
      }
    } else {
      const bs = portrait ? 64 : 56;
      const gap = 10;
      const steerH = bs + 8, steerW = bs + 8;
      add("left", pad, H - pad - steerH, steerW, steerH, "<", G.input.down("left"));
      add("right", pad + steerW + gap, H - pad - steerH, steerW, steerH, ">", G.input.down("right"));
      add("tilt", pad, H - pad - steerH - gap - 44, 108, 44, G.tiltSteer ? "TILT ON" : "TILT OFF", !!G.tiltSteer);
      const accW = Math.max(bs * 2 + gap, 128);
      const accH = Math.max(bs + 12, 68);
      add("accel", W - pad - accW, H - pad - accH, accW, accH, "GAS", G.input.down("accel"));
      const colW = (accW - gap) / 2;
      const rowY = H - pad - accH - gap - bs;
      add("brake", W - pad - accW, rowY, colW, bs, "BRK", G.input.down("brake"));
      add("drift", W - pad - colW, rowY, colW, bs, "DRIFT", G.input.down("drift"));
      add("item", W - pad - accW, rowY - gap - bs, accW, bs, "ITEM", G.input.down("item"));
    }
    G.touchButtons = btns;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;

    if (portrait && G.showTouch && phase !== "title") {
      ctx.fillStyle = "rgba(8,6,10,0.45)";
      ctx.fillRect(0, 0, W, 28);
      ctx.font = "600 13px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffe48a";
      ctx.fillText("Rotate your phone for a wider view", W / 2, 14);
    }

    if (G.showTouch && !G.touchHelp) {
      btns.forEach(function (b) {
        if (b.id === "helpok") return;
        ctx.fillStyle = b.lit ? "rgba(255,212,0,0.42)" : "rgba(10,10,14,0.62)";
        ctx.beginPath();
        const r = 10;
        ctx.moveTo(b.x + r, b.y);
        ctx.arcTo(b.x + b.w, b.y, b.x + b.w, b.y + b.h, r);
        ctx.arcTo(b.x + b.w, b.y + b.h, b.x, b.y + b.h, r);
        ctx.arcTo(b.x, b.y + b.h, b.x, b.y, r);
        ctx.arcTo(b.x, b.y, b.x + b.w, b.y, r);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = b.lit ? "#ffd400" : "rgba(255,255,255,0.35)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = b.lit ? "#111" : "#f2f2f2";
        ctx.font = "700 " + Math.max(14, Math.min(18, b.h * 0.32)) + "px Trebuchet MS, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(b.label || "", b.x + b.w / 2, b.y + b.h / 2 + 1);
      });
    }

    if (G.showTouch && G.touchHelp) {
      ctx.fillStyle = "rgba(6,4,8,0.72)";
      ctx.fillRect(0, 0, W, H);
      const pw = Math.min(420, W - 24), ph = Math.min(360, H - 24);
      const px = (W - pw) / 2, py = (H - ph) / 2;
      ctx.fillStyle = "#f2ce3a";
      ctx.strokeStyle = "#111";
      ctx.lineWidth = 5;
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeRect(px, py, pw, ph);
      ctx.fillStyle = "#111";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.font = "800 26px Trebuchet MS, Impact, sans-serif";
      ctx.fillText("HOW TO PLAY", W / 2, py + 16);
      ctx.font = "600 15px Trebuchet MS, sans-serif";
      ctx.textAlign = "left";
      const lines = [
        "Steer with the arrows on the left.",
        "Or tap TILT to steer by tilting the phone.",
        "Hold GAS to go, BRK to slow down.",
        "Hold DRIFT plus a direction for a turbo.",
        "Tap ITEM when you have a pickup.",
        "Tap a track, then PRESS START.",
      ];
      lines.forEach(function (line, i) {
        ctx.fillText(line, px + 24, py + 60 + i * 28);
      });
      const okW = 180, okH = 52;
      const okX = W / 2 - okW / 2, okY = py + ph - okH - 18;
      add("helpok", 0, 0, W, H, "GOT IT", true);
      add("helpok", okX, okY, okW, okH, "GOT IT", true);
      ctx.fillStyle = "#111";
      ctx.fillRect(okX, okY, okW, okH);
      ctx.strokeStyle = "#111";
      ctx.strokeRect(okX, okY, okW, okH);
      ctx.fillStyle = "#f2ce3a";
      ctx.font = "800 20px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("GOT IT", W / 2, okY + okH / 2 + 1);
    }
    ctx.restore();
    G.touchButtons = btns;
  };

  G.getCamMode = function () { return camMode; };

  function drawOhYeah(ctx, t) {
    /* punch-scale: overshoot then settle. t starts ~1.25 and counts down */
    const u = G.clamp(t / 1.25, 0, 1);
    const punch = u > 0.88 ? (1.06 + (1 - u) * 0.7) : (1.0 + Math.sin(u * 9) * 0.03);
    const cx = HW / 2, cy = HH * 0.26;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(punch, punch);
    /* burst starburst */
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
      const r = (i % 2 === 0) ? 210 : 118;
      const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.52;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = "#ffde00";
    ctx.fill();
    ctx.lineWidth = 12;
    ctx.strokeStyle = "#111";
    ctx.stroke();
    const msg = "OH YEAH!!!!";
    ctx.font = "bold 72px Impact, Haettenschweiler, Arial Black, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.miterLimit = 2;
    ctx.lineWidth = 16;
    ctx.strokeStyle = "#110800";
    ctx.strokeText(msg, 0, 0);
    ctx.fillStyle = "#ffe000";
    ctx.fillText(msg, 0, 0);
    ctx.restore();
  }

  function drawShortcut(ctx, t) {
    const u = G.clamp(t / 1.4, 0, 1);
    const punch = u > 0.86 ? (1.08 + (1 - u) * 0.8) : (1.0 + Math.sin(u * 10) * 0.04);
    const cx = HW / 2, cy = HH * 0.38;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(punch, punch);
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 - Math.PI / 2;
      const r = (i % 2 === 0) ? 200 : 108;
      const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.5;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = "#7ad8ff";
    ctx.fill();
    ctx.lineWidth = 12;
    ctx.strokeStyle = "#111";
    ctx.stroke();
    const msg = "SHORTCUT!";
    ctx.font = "bold 70px Impact, Haettenschweiler, Arial Black, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.miterLimit = 2;
    ctx.lineWidth = 16;
    ctx.strokeStyle = "#081018";
    ctx.strokeText(msg, 0, 0);
    ctx.fillStyle = "#fff6b0";
    ctx.fillText(msg, 0, 0);
    ctx.restore();
  }

  let dustPool = [], smokePool = [], skidPool = [], fireflies = null, lampLights = [];
  let comicBurstPool = [];
  let contactShadows = new Map();

  function _initExtras(mats) {
    /* dust puffs / tire smoke — soft sprites in real, spheres in cel */
    const realFX = G.isReal && G.isReal();
    const puffGeo = realFX
      ? new (THREE().PlaneGeometry)(1, 1)
      : new (THREE().SphereGeometry)(1.2, 16, 12);
    const dustMat = realFX
      ? new (THREE().MeshBasicMaterial)({
          map: G.makeSandPuffTex ? G.makeSandPuffTex() : null,
          color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false,
          side: THREE().DoubleSide, fog: false, toneMapped: false,
        })
      : new (THREE().MeshToonMaterial)({ color: 0xf4ead2, gradientMap: G.celRamp ? G.celRamp() : null });
    const dustN = realFX ? (G.quality === "low" ? 20 : 48) : 24;
    for (let i = 0; i < dustN; i++) {
      const m = new (THREE().Mesh)(puffGeo, dustMat.clone ? dustMat.clone() : dustMat);
      m.visible = false;
      m.userData.life = 0;
      m.userData.billboard = realFX;
      m.frustumCulled = false;
      scene.add(m);
      dustPool.push(m);
    }
    /* tire smoke */
    const smMat = realFX
      ? new (THREE().MeshBasicMaterial)({
          map: G.makeSmokeSpriteTex ? G.makeSmokeSpriteTex() : null,
          color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false,
          side: THREE().DoubleSide, fog: false, toneMapped: false,
        })
      : new (THREE().MeshToonMaterial)({ color: 0xffffff, gradientMap: G.celRamp ? G.celRamp() : null });
    const smokeN = realFX ? (G.quality === "low" ? 24 : 72) : 28;
    for (let i = 0; i < smokeN; i++) {
      const m = new (THREE().Mesh)(puffGeo, smMat.clone ? smMat.clone() : smMat);
      m.visible = false;
      m.userData.life = 0;
      m.userData.billboard = realFX;
      m.frustumCulled = false;
      scene.add(m);
      smokePool.push(m);
    }
    /* glowing skid marks */
    const skidMat = new (THREE().MeshStandardMaterial)({
      color: 0x2a2e52, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.8, transparent: true, opacity: 0.5, depthWrite: false,
    });
    for (let i = 0; i < 40; i++) {
      const m = new (THREE().Mesh)(new (THREE().PlaneGeometry)(1.1, 3.4), skidMat.clone());
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      m.userData.life = 0;
      m.receiveShadow = true;
      scene.add(m);
      skidPool.push(m);
    }
    /* fireflies / glitch sparkles */
    const n = 160;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const Tck = G.track;
    for (let i = 0; i < n; i++) {
      pos[i * 3] = Math.random() * Tck.size;
      pos[i * 3 + 1] = 2 + Math.random() * 10;
      pos[i * 3 + 2] = Math.random() * Tck.size;
      const c = i % 3 === 0 ? [1, 0.83, 0.2] : (i % 3 === 1 ? [0, 0.94, 1] : [1, 0.17, 0.84]);
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    }
    const fg = new (THREE().BufferGeometry)();
    fg.setAttribute("position", new (THREE().BufferAttribute)(pos, 3));
    fg.setAttribute("color", new (THREE().BufferAttribute)(col, 3));
    fireflies = new (THREE().Points)(fg, new (THREE().PointsMaterial)({
      size: 2.2, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, sizeAttenuation: false,
    }));
    scene.add(fireflies);
    G._fireflies = fireflies;
    if (G.isReal && G.isReal()) fireflies.visible = false;
    if (G._sparkles) G._sparkles.visible = !(G.isReal && G.isReal());
    /* comic burst sprites for drift sparks, item hits, crumbs */
    const starGeo = G.makeStarGeometry ? G.makeStarGeometry() : new (THREE().PlaneGeometry)(1, 1);
    const burstN = 80;
    for (let i = 0; i < burstN; i++) {
      const mat = new (THREE().MeshBasicMaterial)({
        color: 0xffd400, transparent: true, opacity: 0.95, depthWrite: false, side: THREE().DoubleSide, fog: false,
      });
      const m = new (THREE().Mesh)(starGeo, mat);
      m.visible = false;
      m.userData.noOutline = true;
      m.frustumCulled = false;
      scene.add(m);
      comicBurstPool.push(m);
    }
  }

  G.splashPuddle = function (wx, wz, scale) {
    const n = G.quality === "low" ? 4 : 10;
    G.spawnDust(wx, 1.4, wz, n);
    if (G.field && G.burstAt) G.burstAt(G.field, wx, wz, "splash", Math.ceil(6 * (scale || 1)));
  };

  G.spawnDust = function (wx, wy, wz, n) {
    let used = 0;
    dustPool.forEach((m) => {
      if (used >= (n || 10) || m.userData.life > 0) return;
      m.visible = true;
      m.position.set(wx + G.rand(-2, 2), (wy || 2) + G.rand(0, 2), wz + G.rand(-2, 2));
      m.scale.setScalar(0.8);
      m.userData.life = G.rand(0.4, 0.9);
      m.userData.age = 0;
      m.userData.vy = G.rand(2, 8);
      if (m.material) m.material.opacity = 0.5;
      used++;
    });
  };

  G.spawnSmoke = function (k) {
    if (G.quality === "low" && !(G.isReal && G.isReal())) return;
    const realFX = G.isReal && G.isReal();
    const want = realFX ? 3 : 1;
    let used = 0;
    for (let i = 0; i < smokePool.length && used < want; i++) {
      const m = smokePool[i];
      if (m.userData.life > 0) continue;
      m.visible = true;
      const back = 3.2 + used * 0.4;
      const side = (used - 1) * 1.1;
      const ca = Math.cos(k.ang), sa = Math.sin(k.ang);
      m.position.set(k.x - ca * back + sa * side + G.rand(-0.6, 0.6), 0.7 + used * 0.15, k.y - sa * back - ca * side + G.rand(-0.6, 0.6));
      m.scale.setScalar(realFX ? 2.8 + used * 0.5 : 0.6);
      m.userData.life = realFX ? 1.35 : 0.7;
      m.userData.age = 0;
      m.userData.vy = realFX ? 2.2 : 3;
      if (m.material) m.material.opacity = realFX ? 0.72 : 0.42;
      used++;
    }
  };

  G.spawnSkid = function (k) {
    if (G.quality === "low") return;
    for (let i = 0; i < skidPool.length; i++) {
      const m = skidPool[i];
      if (m.userData.life > 0) continue;
      m.visible = true;
      m.position.set(k.x, 0.07, k.y);
      m.rotation.z = -k.ang;
      m.userData.life = 1.8;
      if (m.material) { m.material.opacity = 0.45; }
      break;
    }
  };

  function _tickExtras(dt, time, field) {
    const cam = activeCam;
    dustPool.forEach((m) => {
      if (m.userData.life <= 0) { m.visible = false; return; }
      m.userData.life -= dt;
      m.position.y += (m.userData.vy || 0) * dt;
      m.userData.age = (m.userData.age || 0) + dt;
      const sc = _puffScale(m.userData.age, m.userData.age + m.userData.life) * (m.userData.billboard ? 3.2 : 1.3);
      m.scale.setScalar(sc);
      if (m.material && m.userData.billboard) m.material.opacity = Math.max(0, 0.7 * (m.userData.life / 0.9));
      if (m.userData.billboard && cam) m.lookAt(cam.position);
      if (m.userData.life <= 0) m.visible = false;
    });
    smokePool.forEach((m) => {
      if (m.userData.life <= 0) { m.visible = false; return; }
      m.userData.life -= dt;
      m.position.y += (m.userData.vy || 2.5) * dt;
      m.userData.age = (m.userData.age || 0) + dt;
      const life0 = m.userData.billboard ? 1.35 : 0.7;
      const sc = _puffScale(m.userData.age, life0) * (m.userData.billboard ? 5.5 : 0.95);
      m.scale.setScalar(sc);
      if (m.material && m.userData.billboard) m.material.opacity = Math.max(0, 0.75 * (m.userData.life / life0));
      if (m.userData.billboard && cam) m.lookAt(cam.position);
      if (m.userData.life <= 0) m.visible = false;
    });
    skidPool.forEach((m) => {
      if (m.userData.life <= 0) { m.visible = false; return; }
      m.userData.life -= dt;
      if (m.material) {
        m.material.opacity = Math.max(0, m.userData.life * 0.25);
      }
      if (m.userData.life <= 0) m.visible = false;
    });
    if (fireflies && fireflies.geometry && G.quality !== "low" && !(G.isReal && G.isReal() && G.timeOfDay === "day")) {
      const pos = fireflies.geometry.attributes.position;
      const arr = pos.array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] += Math.sin(time * 2 + i) * 0.015;
      }
      pos.needsUpdate = true;
      fireflies.visible = true;
    } else if (fireflies) fireflies.visible = !(G.isReal && G.isReal()) && G.quality !== "low";
    if (field && field.karts) {
      field.karts.forEach((k) => {
        if (k.drifting && k.speed > 70) {
          const realFX = G.isReal && G.isReal();
          if (Math.random() < dt * (realFX ? 48 : 22)) G.spawnSmoke(k);
          if (Math.random() < dt * 12) G.spawnSkid(k);
          if (!realFX && Math.random() < dt * (28 + k.driftTier * 22)) _spawnDriftSpark(k);
        }
        if (k._offRoad && k.speed > 40 && Math.random() < dt * (G.isReal && G.isReal() ? 36 : 24)) {
          G.spawnDust(k.x, (k.alt || 0) + 1.4, k.y, G.isReal && G.isReal() ? 14 : 8);
        }
        if (G.track && G.track.isPuddle && G.track.isPuddle(k.x, k.y) && k.speed > 50 && Math.random() < dt * 16) {
          if (G.splashPuddle) G.splashPuddle(k.x, k.y, 0.55);
        }
        if (k._bumped) {
          G.spawnDust(k.x, (k.alt || 0) + 2, k.y, 10);
          k._bumped = 0;
        }
      });
    }
    if (G.dealershipGroup && G.dealershipGroup.userData.tubeMan) {
      const tube = G.dealershipGroup.userData.tubeMan;
      tube.rotation.z = Math.sin(time * 3.2) * 0.28;
      tube.rotation.x = Math.sin(time * 2.1) * 0.08;
      tube.children.forEach((ch, i) => {
        if (ch.userData && ch.userData.wobble != null) ch.rotation.z = Math.sin(time * 4 + i) * 0.2;
      });
    }
  }

  function _puffScale(age, total) {
    const u = Math.min(1, age / Math.max(0.05, total));
    /* pop up fast, hold, shrink away — cartoon puff, no alpha fade */
    return u < 0.25 ? 0.4 + (u / 0.25) * 0.8 : 1.2 * (1 - (u - 0.25) / 0.75) + 0.05;
  }

  /* Drift sparks: little star pops at the rear wheels, color = drift tier. */
  const DRIFT_SPARK_COLS = [0xffffff, 0x2ee6ff, 0xff9a1a, 0xff3fd2];
  let driftSparkPool = null;
  function _spawnDriftSpark(k) {
    if (G.quality === "low") return;
    if (!driftSparkPool) {
      driftSparkPool = [];
      const geo = G.makeStarGeometry ? G.makeStarGeometry() : new (THREE().PlaneGeometry)(1, 1);
      for (let i = 0; i < 64; i++) {
        const m = new (THREE().Mesh)(geo, new (THREE().MeshBasicMaterial)({ color: 0xffffff, side: THREE().DoubleSide, fog: false }));
        m.visible = false; m.userData.life = 0; m.userData.noOutline = true; m.frustumCulled = false;
        scene.add(m);
        driftSparkPool.push(m);
      }
    }
    const m = driftSparkPool.find((x) => x.userData.life <= 0);
    if (!m) return;
    const side = Math.random() < 0.5 ? -1 : 1;
    const ca = Math.cos(k.ang), sa = Math.sin(k.ang);
    const back = k.isPlayer ? 9 : 7, w = k.isPlayer ? 4.6 : 3.6;
    m.position.set(k.x - ca * back - sa * w * side, 1.2, k.y - sa * back + ca * w * side);
    m.userData.v = [-ca * 14 + (Math.random() - 0.5) * 18 - sa * side * 10, 10 + Math.random() * 10, -sa * 14 + (Math.random() - 0.5) * 18 + ca * side * 10];
    m.userData.life = 0.42; m.userData.max = 0.42;
    m.material.color.setHex(DRIFT_SPARK_COLS[Math.min(3, k.driftTier)]);
    m.visible = true;
  }
  function _tickDriftSparks(dt) {
    if (!driftSparkPool) return;
    driftSparkPool.forEach((m) => {
      if (m.userData.life <= 0) { m.visible = false; return; }
      m.userData.life -= dt;
      const v = m.userData.v;
      m.position.x += v[0] * dt; m.position.y += v[1] * dt; m.position.z += v[2] * dt;
      v[1] -= 40 * dt;
      m.scale.setScalar(0.9 + 1.7 * (m.userData.life / m.userData.max));
      if (activeCam) m.lookAt(activeCam.position);
      if (m.userData.life <= 0) m.visible = false;
    });
  }

  function _syncComicBursts(field, dt) {
    _tickDriftSparks(dt || 0.016);
    const parts = field.particles || [];
    const cam = activeCam;
    const cols = {
      spark: 0xffd400, glitch: 0x00f0ff, glow: 0xfff4a0,
      crumb: 0xe0a050, butter: 0xffe860, dirt: 0xf0e2b8, jam: 0xff3040, splash: 0x7ad8ff,
    };
    const max = G.quality === "low" ? 24 : comicBurstPool.length;
    /* TKS3: realistic mode draws sparks/embers as glowing particles (67-real-fx.js);
       comic stars stay for hits, butter, jam and splashes. */
    const realB = G.isReal && G.isReal();
    let i = 0;
    for (let j = 0; j < parts.length && i < max; j++) {
      const p = parts[j];
      if (realB && (p.kind === "spark" || p.kind === "glitch" || p.kind === "crumb")) continue;
      const m = comicBurstPool[i++];
      m.visible = true;
      m.position.set(p.x, p.z || 3, p.y);
      const s = 0.7 + (p.life / (p.max || 0.6)) * 1.6;
      m.scale.setScalar(s);
      const hex = cols[p.kind] || 0xffd400;
      if (m.material && m.material.color) m.material.color.setHex(hex);
      if (m.material) m.material.opacity = Math.max(0.15, p.life / (p.max || 0.6));
      if (cam) m.lookAt(cam.position);
    }
    for (; i < comicBurstPool.length; i++) comicBurstPool[i].visible = false;
  }

  G._setQualityExtras = function (q) {
    if (fireflies) fireflies.visible = !(G.isReal && G.isReal()) && q !== "low";
    if (G.renderer) {
      const pr = q === "high" ? Math.min(window.devicePixelRatio || 1, 1.75) : 1;
      G.renderer.setPixelRatio(pr);
    }
    if (G.setInkVisible) G.setInkVisible(!(G.isReal && G.isReal()) && q !== "low");
    /* karts keep their bold hull outline even in Q-low (cheap, keeps the cartoon read) */
    if (!(G.isReal && G.isReal()) && q === "low") kartMeshes.forEach((m) => m.traverse((o) => { if (o.userData && o.userData.isOutline) o.visible = true; }));
    if (G._realGrass) G._realGrass.visible = (G.isReal && G.isReal());
    if (G._gyInk) G._gyInk.visible = q !== "low";
    if (G._gyFog) G._gyFog.visible = q !== "low";
    if (G._gyDense) G._gyDense.visible = q !== "low";
    if (G._gyLanternLights) {
      G._gyLanternLights.forEach(function (l) { l.visible = q !== "low"; l.intensity = q !== "low" ? 5.5 : 0; });
    }
    if (G._comicClouds) G._comicClouds.visible = !(G.isReal && G.isReal()) && q !== "low";
  };

  /* 8-angle orbit contact sheet of Coty's truck as a data URL */
  G.debugOrbitDataURL = function () {
    const p = G.field && G.field.player;
    if (!p || !renderer) return "";
    const prevMode = camMode;
    const cw = renderer.domElement.width, ch = renderer.domElement.height;
    const tileW = 640, tileH = 360;
    const sheet = document.createElement("canvas");
    sheet.width = tileW * 4;
    sheet.height = tileH * 2;
    const sctx = sheet.getContext("2d");
    kartMeshes.forEach((m, id) => { m.visible = id === "toasty"; });
    const labels = ["Front", "Front 3/4", "Right", "Rear 3/4", "Rear", "Rear 3/4 L", "Left", "Front 3/4 L"];
    const yaw0 = p.ang;
    /* 8 yaws around the truck, slight elevation. i=0 is in front (shows the fascia). */
    for (let i = 0; i < 8; i++) {
      const yaw = yaw0 + (i * Math.PI) / 4;
      const dist = 32, h = 8.2;
      const cx = p.x + Math.cos(yaw) * dist;
      const cz = p.y + Math.sin(yaw) * dist;
      if (G.freezeCam) G.freezeCam([cx, h, cz], [p.x, 2.8, p.y]);
      if (G._skyRoot && activeCam) G._skyRoot.position.copy(activeCam.position);
      renderer.setRenderTarget(null);
      renderer.render(scene, activeCam);
      const col = i % 4, row = (i / 4) | 0;
      sctx.drawImage(renderer.domElement, 0, 0, cw, ch, col * tileW, row * tileH, tileW, tileH);
      sctx.fillStyle = "rgba(0,0,0,0.55)";
      sctx.fillRect(col * tileW, row * tileH, 200, 28);
      sctx.fillStyle = "#ffd400";
      sctx.font = "16px monospace";
      sctx.fillText(labels[i], col * tileW + 10, row * tileH + 20);
    }
    kartMeshes.forEach((m) => { m.visible = true; });
    if (G.thawCam) G.thawCam();
    camMode = prevMode === "freeze" ? "showroom" : (prevMode || "showroom");
    if (G.setCamMode) G.setCamMode(camMode === "freeze" ? "showroom" : camMode);
    return sheet.toDataURL("image/png");
  };

  G.setDriverPose = function (mode) {
    if (!kartMeshes) return;
    const m = kartMeshes.get("toasty") || kartMeshes.get("player");
    if (!m) {
      kartMeshes.forEach(function (mesh) {
        if (mesh.userData && mesh.userData.loungeDriver) applyPose(mesh, mode);
      });
      return;
    }
    applyPose(m, mode);
    function applyPose(mesh, mode) {
      if (mesh.userData.cabDriver) mesh.userData.cabDriver.visible = mode !== "lounge";
      if (mesh.userData.loungeDriver) mesh.userData.loungeDriver.visible = mode === "lounge";
    }
  };

  G.frameArtCompare = function () {
    /* Same front-right 3/4 as ref/model-ref.png, parked in Skullz Graveyard dirt. */
    if (G.selectTrack && G.trackId !== "graveyard") G.selectTrack("graveyard");
    const p = G.field && G.field.player;
    const T = G.track;
    if (!p || !T) return;
    G.ohYeahT = 0;
    G.shakeT = 0;
    const pt = T.pointAt(T.total * 0.58);
    const off = 115;
    p.x = pt.x - pt.dy * off;
    p.y = pt.y + pt.dx * off;
    p.ang = Math.atan2(pt.dy, pt.dx) + 0.2;
    p.speed = 0; p.vx = 0; p.vy = 0; p.alt = 0; p.steer = 0;
    G.field.karts.forEach(function (k) {
      if (k === p) return;
      k.x = p.x - 400; k.y = p.y - 400; k.speed = 0;
    });
    if (kartMeshes && kartMeshes.forEach) {
      kartMeshes.forEach(function (m, id) { m.visible = (id === "toasty"); });
    }
    if (G.setDriverPose) G.setDriverPose("lounge");
    if (G._startCheckers) G._startCheckers.visible = false;
    if (G.updateWorld) G.updateWorld(0, 0, G.field, "title");
    /* Elevated front-right 3/4: hood toward lower-right, rear to the left, like the art. */
    const yaw = p.ang + 0.88;
    const d = 30, h = 8.4;
    const cam = [p.x + Math.cos(yaw) * d, h, p.y + Math.sin(yaw) * d];
    const look = [p.x + Math.cos(p.ang) * 2.0, 3.8, p.y + Math.sin(p.ang) * 2.0];
    if (G.hideInstancesNear) G.hideInstancesNear([cam], 14);
    if (scene) {
      scene.traverse(function (m) {
        if (m.userData && m.userData.trackRibbon) m.visible = false;
      });
    }
    G.freezeCam(cam, look);
  };

  G.hideInstancesNear = function (points, radius) {
    if (!scene || !window.THREE) return;
    const THREE = window.THREE;
    const r2 = (radius || 18) * (radius || 18);
    const pos = new (THREE.Vector3)();
    const dummy = new (THREE.Object3D)();
    scene.traverse(function (m) {
      if (!m.isInstancedMesh) return;
      if (m.userData.keepForPhoto) return;
      if (!m.userData._photoSaved) {
        const saved = [];
        for (let i = 0; i < m.count; i++) {
          const mx = new (THREE.Matrix4)();
          m.getMatrixAt(i, mx);
          saved.push(mx.clone());
        }
        m.userData._photoSaved = saved;
      }
      const saved = m.userData._photoSaved;
      for (let i = 0; i < m.count; i++) {
        dummy.matrix.copy(saved[i]);
        dummy.matrix.decompose(pos, dummy.quaternion, dummy.scale);
        let hide = false;
        for (let p = 0; p < points.length; p++) {
          const dx = pos.x - points[p][0], dz = pos.z - points[p][2];
          if (dx * dx + dz * dz < r2) { hide = true; break; }
        }
        if (hide) {
          dummy.position.copy(pos);
          dummy.position.y = -250;
          dummy.updateMatrix();
          m.setMatrixAt(i, dummy.matrix);
        } else {
          m.setMatrixAt(i, saved[i]);
        }
      }
      m.instanceMatrix.needsUpdate = true;
    });
    G._photoHidden = true;
  };

  G.restoreInstancesAfterPhoto = function () {
    if (!scene || !G._photoHidden) return;
    const THREE = window.THREE;
    scene.traverse(function (m) {
      if (!m.isInstancedMesh || !m.userData._photoSaved) return;
      for (let i = 0; i < m.count; i++) m.setMatrixAt(i, m.userData._photoSaved[i]);
      m.instanceMatrix.needsUpdate = true;
      m.userData._photoSaved = null;
    });
    G._photoHidden = false;
  };

  G.frameRear = function () {
    if (G.setDriverPose) G.setDriverPose("cab");
    if (G.frameCompare) G.frameCompare("rear");
  };

  /* Style2 poster side view: nose to the right, camera on the driver side. */
  G.frameStyle2Compare = function () {
    const p = G.field && G.field.player;
    if (!p) return;
    G.ohYeahT = 0;
    G.shakeT = 0;
    if (kartMeshes && kartMeshes.forEach) {
      kartMeshes.forEach(function (m, id) { m.visible = (id === "toasty"); });
    }
    if (G.setDriverPose) G.setDriverPose("cab");
    if (G.updateWorld) G.updateWorld(0, 0, G.field, "title");
    /* Slight rear-quarter side so the turbine faces read, nose still to the right. */
    const sideAng = p.ang - Math.PI / 2 + 0.42;
    const d = 25, h = 5.1;
    G.freezeCam(
      [p.x + Math.cos(sideAng) * d, h, p.y + Math.sin(sideAng) * d],
      [p.x + Math.cos(p.ang) * 2.0, 3.05, p.y + Math.sin(p.ang) * 2.0]
    );
  };

  /* Close rear 3/4 matching Coty's truck photo (slightly toward the passenger / image-left). */
  G.frameRearCompare = function () {
    const p = G.field && G.field.player;
    if (!p) return;
    if (G.setDriverPose) G.setDriverPose("cab");
    G.ohYeahT = 0;
    G.shakeT = 0;
    if (kartMeshes && kartMeshes.forEach) {
      kartMeshes.forEach(function (m, id) { m.visible = (id === "toasty"); });
    }
    if (G.updateWorld) G.updateWorld(0, 0, G.field, "race");
    const yaw = p.ang + Math.PI + 0.16;
    const d = 28, h = 6.6;
    G.freezeCam(
      [p.x + Math.cos(yaw) * d, h, p.y + Math.sin(yaw) * d],
      [p.x, 3.2, p.y]
    );
  };

  G.frameGraveyardWide = function () {
    const T = G.track;
    if (!T) return;
    G.ohYeahT = 0;
    G.shakeT = 0;
    const crypt = (T.props || []).find(function (p) { return p.kind === "crypt"; });
    const look = crypt || T.pointAt(T.total * 0.75);
    /* Lower, closer establishing shot: dense stones in the foreground, crypt as a landmark */
    G.freezeCam([look.x + 95, 36, look.y + 145], [look.x - 8, 10, look.y - 25]);
  };

  G.frameScenery = function () {
    const T = G.track;
    const cx = T.size / 2, cz = T.size / 2;
    G._sceneryShot = true;
    /* Elevated look toward the coast: ferris, lighthouse, ocean, palms */
    G.freezeCam([cx - 120, 48, cz + 480], [cx + 160, 10, cz + 1500]);
  };

  G.frameCompare = function (which) {
    const p = G.field && G.field.player;
    if (!p) return;
    G.ohYeahT = 0;
    G.shakeT = 0;
    if (kartMeshes && kartMeshes.forEach) {
      kartMeshes.forEach(function (m, id) { m.visible = (id === "toasty"); });
    }
    if (which === "front34") {
      const yaw = p.ang + 0.55;
      const d = 28, h = 8.2;
      G.freezeCam(
        [p.x + Math.cos(yaw) * d, h, p.y + Math.sin(yaw) * d],
        [p.x + Math.cos(p.ang) * 1.0, 3.6, p.y + Math.sin(p.ang) * 1.0]
      );
    } else if (which === "rear") {
      const yaw = p.ang + Math.PI + 0.08;
      const d = 26, h = 6.2;
      G.freezeCam(
        [p.x + Math.cos(yaw) * d, h, p.y + Math.sin(yaw) * d],
        [p.x, 2.5, p.y]
      );
    } else if (which === "night") {
      const yaw = p.ang + 0.22;
      const d = 20, h = 3.9;
      G.freezeCam(
        [p.x + Math.cos(yaw) * d, h, p.y + Math.sin(yaw) * d],
        [p.x + Math.cos(p.ang) * 4, 1.8, p.y + Math.sin(p.ang) * 4]
      );
      G._nightPhoto = true;
      if (G._sun) G._sun.intensity = 0.08;
      if (G._fill) G._fill.intensity = 0.12;
      if (G._key) G._key.intensity = 0.05;
      if (typeof hemi !== "undefined" && hemi) hemi.intensity = 0.12;
      if (G._amb) G._amb.intensity = 0.18;
    }
  };

  G.restoreAfterCompare = function () {
    if (G.restoreInstancesAfterPhoto) G.restoreInstancesAfterPhoto();
    if (scene) {
      scene.traverse(function (m) {
        if (m.userData && m.userData.trackRibbon) m.visible = true;
      });
    }
    if (G.thawCam) G.thawCam();
    if (G.setCamMode) G.setCamMode("studio");
    if (kartMeshes && kartMeshes.forEach) kartMeshes.forEach(function (m) { m.visible = true; });
    if (G._startCheckers) G._startCheckers.visible = true;
    if (G._nightPhoto) {
      G._nightPhoto = false;
      if (G._sun) G._sun.intensity = 2.2;
      if (G._fill) G._fill.intensity = 0.9;
      if (G._key) G._key.intensity = 0.75;
      if (typeof hemi !== "undefined" && hemi) hemi.intensity = 1.2;
      if (G._amb) G._amb.intensity = 1.15;
    }
  };




})(window.TK = window.TK || {});
