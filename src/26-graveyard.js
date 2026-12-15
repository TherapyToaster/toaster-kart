/* Skullz Graveyard props: dense instanced RIP stones, crypt, trees, fences, lanterns, fog. */
(function (G) {
  function THREE() { return window.THREE; }
  function box() { return G._mdl.box.apply(null, arguments); }
  function cyl() { return G._mdl.cyl.apply(null, arguments); }

  function toon(hex, extras) {
    return new (THREE().MeshToonMaterial)(Object.assign({
      color: hex, gradientMap: G._toonGrad || null,
    }, extras || {}));
  }

  function mergeGeos(list) {
    let nVert = 0;
    list.forEach(function (g) {
      if (!g.attributes.normal) g.computeVertexNormals();
      nVert += g.attributes.position.count;
    });
    const pos = new Float32Array(nVert * 3);
    const nrm = new Float32Array(nVert * 3);
    const idx = [];
    let vo = 0;
    list.forEach(function (g) {
      pos.set(g.attributes.position.array, vo * 3);
      nrm.set(g.attributes.normal.array, vo * 3);
      if (g.index) {
        const ia = g.index.array;
        for (let i = 0; i < ia.length; i++) idx.push(ia[i] + vo);
      } else {
        for (let i = 0; i < g.attributes.position.count; i++) idx.push(vo + i);
      }
      vo += g.attributes.position.count;
    });
    const out = new (THREE().BufferGeometry)();
    out.setAttribute("position", new (THREE().BufferAttribute)(pos, 3));
    out.setAttribute("normal", new (THREE().BufferAttribute)(nrm, 3));
    out.setIndex(idx);
    out.computeBoundingBox();
    out.computeBoundingSphere();
    return out;
  }

  function geoBox(sx, sy, sz, x, y, z, rx, ry, rz) {
    const g = new (THREE().BoxGeometry)(sx, sy, sz);
    const e = new (THREE().Euler)(rx || 0, ry || 0, rz || 0);
    const m = new (THREE().Matrix4)();
    m.makeRotationFromEuler(e);
    m.setPosition(x || 0, y || 0, z || 0);
    g.applyMatrix4(m);
    return g;
  }

  function geoCyl(rTop, rBot, h, segs, x, y, z, rx, ry, rz) {
    const g = new (THREE().CylinderGeometry)(rTop, rBot, h, segs || 8);
    const e = new (THREE().Euler)(rx || 0, ry || 0, rz || 0);
    const m = new (THREE().Matrix4)();
    m.makeRotationFromEuler(e);
    m.setPosition(x || 0, y || 0, z || 0);
    g.applyMatrix4(m);
    return g;
  }

  function inflateGeo(geo, width) {
    const g = geo.clone();
    const pos = g.attributes.position, nrm = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(i,
        pos.getX(i) + nrm.getX(i) * width,
        pos.getY(i) + nrm.getY(i) * width,
        pos.getZ(i) + nrm.getZ(i) * width);
    }
    pos.needsUpdate = true;
    return g;
  }

  function ripLetterGeos(y, z, s) {
    s = s || 1;
    const d = 0.14;
    const geos = [];
    /* R */
    const rx = -0.92 * s;
    geos.push(geoBox(0.18 * s, 1.2 * s, d, rx - 0.22 * s, y, z));
    geos.push(geoBox(0.5 * s, 0.16 * s, d, rx + 0.08 * s, y + 0.52 * s, z));
    geos.push(geoBox(0.16 * s, 0.5 * s, d, rx + 0.28 * s, y + 0.28 * s, z));
    geos.push(geoBox(0.5 * s, 0.16 * s, d, rx + 0.08 * s, y + 0.04 * s, z));
    geos.push(geoBox(0.18 * s, 0.55 * s, d, rx + 0.22 * s, y - 0.34 * s, z, 0, 0, 0.55));
    /* I */
    geos.push(geoBox(0.18 * s, 1.2 * s, d, 0, y, z));
    geos.push(geoBox(0.42 * s, 0.14 * s, d, 0, y + 0.55 * s, z));
    geos.push(geoBox(0.42 * s, 0.14 * s, d, 0, y - 0.55 * s, z));
    /* P */
    const px = 0.92 * s;
    geos.push(geoBox(0.18 * s, 1.2 * s, d, px - 0.22 * s, y, z));
    geos.push(geoBox(0.5 * s, 0.16 * s, d, px + 0.08 * s, y + 0.52 * s, z));
    geos.push(geoBox(0.16 * s, 0.55 * s, d, px + 0.28 * s, y + 0.28 * s, z));
    geos.push(geoBox(0.5 * s, 0.16 * s, d, px + 0.08 * s, y + 0.02 * s, z));
    return geos;
  }

  /* Chunky rounded cartoon stones (lean comes from each instance / prop). */
  function geoXform(g, x, y, z, sx, sy, sz) {
    const m = new (THREE().Matrix4)().makeScale(sx || 1, sy || 1, sz || 1);
    m.setPosition(x || 0, y || 0, z || 0);
    g.applyMatrix4(m);
    return g;
  }
  function stoneBodyGeo(style) {
    const w = 4.6, h = 7.4, d = 1.7;
    const parts = [];
    /* fat plinth on every stone */
    parts.push(geoBox(w + 1.2, 0.9, d + 1.0, 0, 0.45, 0));
    if (style === 0) {
      /* classic round-top, extra thick */
      parts.push(geoBox(w, h - w * 0.5, d, 0, 0.9 + (h - w * 0.5) * 0.5, 0));
      parts.push(geoCyl(w * 0.5, w * 0.5, d, 20, 0, 0.9 + h - w * 0.5, 0, Math.PI / 2, 0, 0));
    } else if (style === 1) {
      /* pill / capsule stone */
      const cap = new (THREE().CapsuleGeometry)(w * 0.5, h - w, 8, 18);
      parts.push(geoXform(cap, 0, 0.9 + h * 0.5, 0, 1, 1, d / w));
    } else if (style === 2) {
      /* chunky cross with round ends */
      parts.push(geoBox(1.9, h, d, 0, 0.9 + h * 0.5, 0));
      parts.push(geoBox(w * 1.05, 1.9, d, 0, 0.9 + h * 0.7, 0));
      parts.push(geoCyl(0.95, 0.95, d, 14, -w * 0.525, 0.9 + h * 0.7, 0, Math.PI / 2, 0, 0));
      parts.push(geoCyl(0.95, 0.95, d, 14, w * 0.525, 0.9 + h * 0.7, 0, Math.PI / 2, 0, 0));
      parts.push(geoCyl(0.95, 0.95, d, 14, 0, 0.9 + h, 0, Math.PI / 2, 0, 0));
    } else {
      /* wide squashed arch with rounded shoulders */
      const ww = w * 1.25, hh = h * 0.72;
      parts.push(geoBox(ww, hh, d, 0, 0.9 + hh * 0.5, 0));
      const arch = new (THREE().CylinderGeometry)(ww * 0.5, ww * 0.5, d, 22);
      arch.rotateX(Math.PI / 2);
      parts.push(geoXform(arch, 0, 0.9 + hh, 0, 1, 0.45, 1));
    }
    return mergeGeos(parts);
  }

  function stoneRipGeo(style) {
    const h = 7.4, d = 1.7;
    const letterY = style === 2 ? 0.9 + h * 0.42 : (style === 3 ? 0.9 + h * 0.4 : 0.9 + h * 0.5);
    const parts = ripLetterGeos(letterY, d * 0.55, 1);
    parts.push(geoCyl(0.55, 0.42, 0.1, 8, 0, letterY - 1.45, d * 0.55, Math.PI / 2, 0, 0));
    return mergeGeos(parts);
  }

  /* Family-friendly cartoon tombstone with readable RIP lettering */
  G.buildTombstone = function (mats, seed) {
    const g = new (THREE().Group)();
    const rnd = G.seeded(700 + (seed || 0));
    const style = (seed || 0) % 4;
    const pal = [0xbcaee0, 0xa999d2, 0xc8baea, 0x9f90c8];
    const stone = toon(pal[style]);
    const dark = toon(0x5e4c8a);
    const body = new (THREE().Mesh)(stoneBodyGeo(style), stone);
    body.castShadow = true;
    g.add(body);
    const rip = new (THREE().Mesh)(stoneRipGeo(style), dark);
    rip.userData.noOutline = true;
    g.add(rip);
    const s = 0.85 + rnd() * 0.3;
    g.scale.set(s, s * (0.9 + rnd() * 0.2), s);
    /* varied cartoon lean: some upright, some really wonky */
    const lean = [0.05, 0.18, 0.32, -0.12][(seed || 0) % 4] * (rnd() < 0.5 ? -1 : 1);
    g.rotation.order = "YXZ";
    g.rotation.y = rnd() * Math.PI * 2;
    g.rotation.z = lean;
    g.rotation.x = (rnd() - 0.5) * 0.24;
    if (G.applyInk) G.applyInk(g, 0.16);
    return g;
  };

  /* Friendly mausoleum — a landmark nod to Mr. Toasty's Crypt */
  G.buildCrypt = function (mats) {
    const g = new (THREE().Group)();
    const stone = toon(0xb4a6dc);
    const trim = toon(0x7a6aa4);
    const gold = toon(0xffd400);
    const wood = toon(0x5a3a28);
    /* larger body so it reads as a landmark even before prop scale */
    g.add(box(40, 22, 30, stone, 0, 11, 0));
    g.add(box(44, 1.6, 34, trim, 0, 22.2, 0));
    const ped = new (THREE().Mesh)(new (THREE().ConeGeometry)(24, 9, 4), stone);
    ped.position.set(0, 27.4, 0);
    ped.rotation.y = Math.PI / 4;
    g.add(ped);
    [-12, 12].forEach(function (x) {
      g.add(cyl(1.4, 1.4, 18, 8, stone, x, 9, 15.4));
      g.add(box(3.2, 0.9, 3.2, trim, x, 18.4, 15.4));
    });
    /* arched doorway */
    g.add(box(11, 13, 0.6, wood, 0, 6.6, 15.5));
    const arch = cyl(5.6, 5.6, 0.7, 12, wood, 0, 13.4, 15.5, Math.PI / 2, 0, 0);
    g.add(arch);
    g.add(box(12.4, 0.7, 0.8, trim, 0, 16.4, 15.7));
    /* steps up to the door */
    g.add(box(16, 0.7, 5, trim, 0, 0.7, 19));
    g.add(box(14, 0.7, 3.6, trim, 0, 1.4, 18.2));
    g.add(box(12, 0.7, 2.4, trim, 0, 2.1, 17.4));
    /* slit windows */
    [-1, 1].forEach(function (s) {
      g.add(box(3.2, 5.5, 0.3, toon(0x6a5a78), s * 16, 10, 15.2));
      g.add(box(3.6, 0.3, 0.35, trim, s * 16, 13, 15.25));
    });
    /* toast emblem over the door */
    g.add(box(3.0, 3.0, 0.3, gold, 0, 19.6, 15.9));
    /* mound / plinth */
    g.add(box(48, 1.4, 38, trim, 0, 0.6, 0));
    /* short iron fence around the plinth */
    const iron = toon(0x6a5a78);
    for (let i = 0; i < 14; i++) {
      const x = -22 + i * 3.4;
      g.add(box(0.18, 3.2, 0.18, iron, x, 2.4, 19.6));
    }
    g.add(box(48, 0.16, 0.16, iron, 0, 3.9, 19.6));
    /* BIG sign on posts, in front of the door, facing +Z (toward the track) */
    const { c: sc, ctx: sctx } = G.makeCanvas(1024, 256);
    sctx.fillStyle = "#2a1c14";
    sctx.fillRect(0, 0, 1024, 256);
    sctx.strokeStyle = "#ffd400";
    sctx.lineWidth = 14;
    sctx.strokeRect(18, 18, 988, 220);
    sctx.fillStyle = "#1a100c";
    sctx.font = "bold 110px sans-serif";
    sctx.textAlign = "center";
    sctx.textBaseline = "middle";
    sctx.fillText("TOASTY'S CRYPT", 512, 134);
    sctx.fillStyle = "#ffd400";
    sctx.fillText("TOASTY'S CRYPT", 512, 128);
    const signMat = toon(0xffffff, { map: G.texLinear(sc) });
    g.add(box(0.7, 12, 0.7, wood, -12, 6, 22));
    g.add(box(0.7, 12, 0.7, wood,  12, 6, 22));
    const sign = box(26, 6.2, 0.45, signMat, 0, 11.6, 22.2);
    sign.userData.noOutline = true;
    g.add(sign);
    g.add(box(26.6, 0.4, 0.55, trim, 0, 14.85, 22.2));
    g.add(box(26.6, 0.4, 0.55, trim, 0, 8.35, 22.2));
    g.userData.noName = true;
    if (G.applyInk) G.applyInk(g, 0.16);
    return g;
  };

  G.buildBareTree = function (mats, seed) {
    const g = new (THREE().Group)();
    const rnd = G.seeded(900 + (seed || 0));
    const bark = toon(0x8a5a6e);
    const h = 16 + rnd() * 10;
    g.add(cyl(1.15, 2.0, h, 10, bark, 0, h * 0.5, 0));
    function limb(y, ang, len, thick, tilt) {
      const arm = cyl(thick * 0.6, thick, len, 8, bark, 0, 0, 0);
      arm.position.set(0, y, 0);
      arm.rotation.z = tilt;
      arm.rotation.y = ang;
      arm.translateY(len * 0.5);
      g.add(arm);
      /* a little twig at the end */
      if (len > 4) {
        const tw = cyl(thick * 0.3, thick * 0.55, len * 0.55, 6, bark, 0, 0, 0);
        tw.position.copy(arm.position);
        tw.rotation.copy(arm.rotation);
        tw.rotateZ(0.7 * ((ang % 2) ? 1 : -1));
        tw.translateY(len * 0.7);
        g.add(tw);
      }
    }
    const n = 6 + ((seed || 0) % 3);
    for (let i = 0; i < n; i++) {
      limb(h * (0.4 + i * 0.08), i * 1.15 + rnd() * 0.8, 5 + rnd() * 4, 0.85, 0.75 + rnd() * 0.55);
    }
    if (G.applyInk) G.applyInk(g, 0.1);
    return g;
  };

  function treeBodyGeo(seed) {
    const rnd = G.seeded(900 + (seed || 0));
    const h = 16 + (seed % 5) * 1.6;
    const parts = [geoCyl(1.15, 2.0, h, 10, 0, h * 0.5, 0)];
    const n = 6 + (seed % 3);
    for (let i = 0; i < n; i++) {
      const y = h * (0.4 + i * 0.08);
      const ang = i * 1.15 + rnd() * 0.8;
      const len = 5 + rnd() * 4;
      const thick = 0.85;
      const tilt = 0.75 + rnd() * 0.55;
      /* approximate limb: rotate then translate */
      const arm = new (THREE().CylinderGeometry)(thick * 0.55, thick, len, 8);
      const e = new (THREE().Euler)(0, ang, tilt);
      const m = new (THREE().Matrix4)();
      m.makeRotationFromEuler(e);
      const off = new (THREE().Vector3)(0, len * 0.5, 0).applyEuler(e);
      m.setPosition(off.x, y + off.y, off.z);
      arm.applyMatrix4(m);
      parts.push(arm);
    }
    return mergeGeos(parts);
  }

  G.buildBrokenFence = function (mats, len) {
    const g = new (THREE().Group)();
    const wood = toon(0x6a4a30);
    const dark = toon(0x3a2818);
    const L = len || 16;
    const posts = Math.max(3, (L / 4) | 0);
    for (let i = 0; i < posts; i++) {
      const x = -L / 2 + (i / (posts - 1)) * L;
      const broken = (i % 3 === 1);
      const h = broken ? 2.2 + (i % 2) * 1.1 : 4.8;
      g.add(box(0.38, h, 0.38, wood, x, h * 0.5, 0));
      if (!broken && i < posts - 1) {
        const x2 = -L / 2 + ((i + 1) / (posts - 1)) * L;
        g.add(box(Math.abs(x2 - x), 0.3, 0.2, dark, (x + x2) / 2, 3.3, 0));
        if (i % 2 === 0) g.add(box(Math.abs(x2 - x) * 0.7, 0.3, 0.2, dark, (x + x2) / 2, 1.7, 0));
      }
    }
    g.rotation.y = 0;
    if (G.applyInk) G.applyInk(g, 0.1);
    return g;
  };

  function fenceBodyGeo() {
    const L = 16;
    const posts = 4;
    const parts = [];
    for (let i = 0; i < posts; i++) {
      const x = -L / 2 + (i / (posts - 1)) * L;
      const broken = (i % 3 === 1);
      const h = broken ? 2.4 + (i % 2) * 1.0 : 4.8;
      parts.push(geoBox(0.38, h, 0.38, x, h * 0.5, 0));
      if (!broken && i < posts - 1) {
        const x2 = -L / 2 + ((i + 1) / (posts - 1)) * L;
        parts.push(geoBox(Math.abs(x2 - x), 0.3, 0.2, (x + x2) / 2, 3.3, 0));
        if (i % 2 === 0) parts.push(geoBox(Math.abs(x2 - x) * 0.7, 0.3, 0.2, (x + x2) / 2, 1.7, 0));
      }
    }
    return mergeGeos(parts);
  }

  function grassBodyGeo() {
    const parts = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const h = 1.1 + (i % 3) * 0.45;
      parts.push(geoBox(0.12, h, 0.45, Math.cos(a) * 0.35, h * 0.5, Math.sin(a) * 0.35, 0, a, 0.18 * ((i % 2) ? 1 : -1)));
    }
    return mergeGeos(parts);
  }

  function rockBodyGeo(seed) {
    const g = new (THREE().DodecahedronGeometry)(0.7 + (seed % 3) * 0.15, 0);
    const m = new (THREE().Matrix4)();
    m.makeScale(1.2 + (seed % 2) * 0.4, 0.45 + (seed % 3) * 0.12, 0.9 + (seed % 2) * 0.3);
    m.setPosition(0, 0.28, 0);
    g.applyMatrix4(m);
    g.computeVertexNormals();
    return g;
  }

  /* Cute jack-o'-lantern toast on a stake — smiling, no gore */
  G.buildToastLantern = function (mats, seed) {
    const g = new (THREE().Group)();
    const crust = toon(0xc06a18, { emissive: 0x6a3008, emissiveIntensity: 0.35 });
    const slice = toon(0xffb030, { emissive: 0xff7a10, emissiveIntensity: 0.85 });
    const ink = toon(0x5a4a38);
    g.add(box(0.22, 2.8, 0.22, toon(0x4a3018), 0, 1.4, 0));
    g.add(box(2.3, 2.5, 0.7, crust, 0, 3.6, 0));
    g.add(box(1.9, 2.1, 0.5, slice, 0, 3.6, 0.12));
    /* triangle eyes + smile */
    const e1 = new (THREE().Mesh)(new (THREE().ConeGeometry)(0.22, 0.38, 3), ink);
    e1.position.set(-0.42, 3.85, 0.42); e1.rotation.x = Math.PI;
    const e2 = e1.clone(); e2.position.x = 0.42;
    e1.userData.noOutline = e2.userData.noOutline = true;
    g.add(e1, e2);
    const smile = cyl(0.5, 0.5, 0.1, 10, ink, 0, 3.25, 0.42, Math.PI / 2, 0, 0);
    smile.scale.set(1, 0.35, 1);
    smile.userData.noOutline = true;
    g.add(smile);
    const aura = new (THREE().Mesh)(
      new (THREE().SphereGeometry)(1.6, 8, 6),
      new (THREE().MeshBasicMaterial)({ color: 0xff8a20, transparent: true, opacity: 0.28, depthWrite: false })
    );
    aura.position.set(0, 3.6, 0);
    aura.userData.noOutline = true;
    g.add(aura);
    const glow = new (THREE().PointLight)(0xff8a20, 5.5, 42, 2);
    glow.position.set(0, 3.6, 0);
    g.add(glow);
    g.userData.lanternLight = glow;
    if (G.applyInk) G.applyInk(g, 0.08);
    return g;
  };

  G.buildJumpRamp = function (mats) {
    const g = new (THREE().Group)();
    const wood = toon(0x8a6a40);
    const dark = toon(0x4a3420);
    const W = 22, L = 28, H = 6;
    g.add(box(W, 0.4, L, wood, 0, 0.2, L * 0.5, -Math.atan2(H, L), 0, 0));
    g.children[0].position.y = H * 0.5;
    g.children[0].rotation.x = -Math.atan2(H, L);
    g.add(box(0.5, H, L, dark, -W / 2, H * 0.4, L * 0.5));
    g.add(box(0.5, H, L, dark,  W / 2, H * 0.4, L * 0.5));
    const chev = box(8, 0.12, 3, toon(0x00f0ff, { emissive: 0x00f0ff, emissiveIntensity: 0.6 }), 0, H * 0.55, L * 0.55, -Math.atan2(H, L), 0, 0);
    chev.userData.noOutline = true;
    g.add(chev);
    if (G.applyInk) G.applyInk(g, 0.1);
    return g;
  };

  G.makeRampChevronTexture = function () {
    const { c, ctx } = G.makeCanvas(256, 512);
    ctx.fillStyle = "#f3e6c0";
    ctx.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 8; i++) {
      const y = 12 + i * 62;
      ctx.fillStyle = (i % 2 === 0) ? "#ffd400" : "#16120c";
      ctx.beginPath();
      ctx.moveTo(128, y);
      ctx.lineTo(244, y + 50);
      ctx.lineTo(128, y + 28);
      ctx.lineTo(12, y + 50);
      ctx.closePath();
      ctx.fill();
      ctx.lineJoin = "round";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#110800";
      ctx.stroke();
    }
    const tx = G.texLinear(c);
    tx.wrapS = tx.wrapT = THREE().RepeatWrapping;
    tx.colorSpace = THREE().SRGBColorSpace;
    return tx;
  };

  /* Open sloped launch wedge: light deck, chevrons on the driving surface,
     thin triangular sides, no box walls. Same L/H as before so the jump is unchanged. */
  G.buildLaunchRamp = function (mats) {
    const g = new (THREE().Group)();
    const cream = toon(0xf3e6c0);
    const creamDk = toon(0xd8c49a);
    const wood = toon(0xc4a06a);
    const W = 24, L = 34, H = 8.2, kickL = 4.2;
    const ang = Math.atan2(H, L);
    const deck = box(W, 0.42, L, cream, 0, H * 0.5, L * 0.5, -ang, 0, 0);
    g.add(deck);
    const chevTex = G.makeRampChevronTexture();
    const chevMat = new (THREE().MeshBasicMaterial)({
      map: chevTex, color: 0xffffff, fog: true, toneMapped: false,
    });
    const chev = new (THREE().Mesh)(new (THREE().PlaneGeometry)(W - 0.7, L - 0.8), chevMat);
    chev.rotation.x = -Math.PI / 2;
    chev.position.y = 0.22;
    chev.userData.noOutline = true;
    deck.add(chev);
    /* Slight kicker: same cream deck, a little steeper, chevrons continue. */
    const kAng = ang + 0.28;
    const kicker = box(W, 0.42, kickL, cream, 0, H + Math.sin(kAng) * kickL * 0.45, L + Math.cos(kAng) * kickL * 0.15, -kAng, 0, 0);
    g.add(kicker);
    const kChev = new (THREE().Mesh)(new (THREE().PlaneGeometry)(W - 0.7, kickL - 0.3), chevMat);
    kChev.rotation.x = -Math.PI / 2;
    kChev.position.y = 0.22;
    kChev.userData.noOutline = true;
    kicker.add(kChev);
    /* Open wedge profile: thin triangular sides, not box walls. */
    function wedgeWall(x) {
      const geo = new (THREE().BufferGeometry)();
      const hw = 0.12;
      const pos = new Float32Array([
        x - hw, 0, 0,  x - hw, 0, L,  x - hw, H, L,
        x + hw, 0, 0,  x + hw, H, L,  x + hw, 0, L,
        x - hw, 0, 0,  x + hw, 0, 0,  x + hw, 0, L,
        x - hw, 0, 0,  x + hw, 0, L,  x - hw, 0, L,
        x - hw, 0, L,  x + hw, 0, L,  x + hw, H, L,
        x - hw, 0, L,  x + hw, H, L,  x - hw, H, L,
        x - hw, 0, 0,  x - hw, H, L,  x + hw, H, L,
        x - hw, 0, 0,  x + hw, H, L,  x + hw, 0, 0,
      ]);
      geo.setAttribute("position", new (THREE().Float32BufferAttribute)(pos, 3));
      geo.computeVertexNormals();
      const m = new (THREE().Mesh)(geo, creamDk);
      m.castShadow = false;
      return m;
    }
    g.add(wedgeWall(-W / 2));
    g.add(wedgeWall(W / 2));
    /* Low curb along each deck edge so the slope still reads, without blocking the view. */
    [-1, 1].forEach(function (s) {
      g.add(box(0.22, 0.28, L, creamDk, s * (W / 2 - 0.08), H * 0.5 + 0.22, L * 0.5, -ang, 0, 0));
    });
    /* Slim posts under the high end only. */
    for (let i = 0; i < 2; i++) {
      const z = 18 + i * 10;
      const y = 0.35 + (z / L) * H * 0.78;
      g.add(box(0.42, y, 0.42, wood, -W / 2 + 1.6, y * 0.5, z));
      g.add(box(0.42, y, 0.42, wood,  W / 2 - 1.6, y * 0.5, z));
    }
    if (G.applyInk) G.applyInk(g, 0.12);
    return g;
  };

  function addInstanced(root, geo, mat, xforms, inkGroup, inkWidth) {
    if (!xforms.length) return null;
    const mesh = new (THREE().InstancedMesh)(geo, mat, xforms.length);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    const dummy = new (THREE().Object3D)();
    for (let i = 0; i < xforms.length; i++) {
      const t = xforms[i];
      dummy.position.set(t.x, t.y || 0, t.z);
      dummy.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0);
      dummy.scale.set(t.sx || 1, t.sy || t.sx || 1, t.sz || t.sx || 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    root.add(mesh);
    if (inkGroup && inkWidth) {
      const inkMat = new (THREE().MeshBasicMaterial)({
        color: 0x0c0a10, side: THREE().BackSide, fog: false, toneMapped: false,
      });
      const ink = new (THREE().InstancedMesh)(inflateGeo(geo, inkWidth), inkMat, xforms.length);
      ink.castShadow = false;
      ink.receiveShadow = false;
      ink.frustumCulled = false;
      ink.instanceMatrix.copy(mesh.instanceMatrix);
      ink.instanceMatrix.needsUpdate = true;
      ink.userData.isOutline = true;
      inkGroup.add(ink);
    }
    return mesh;
  }

  G.populateGraveyardHorizon = function (root, mats, Tck) {
    const cx = Tck.size / 2, cz = Tck.size / 2;
    const low = G.quality === "low";
    const roadHalf = (Tck.roadW || 88) / 2;
    G._beacons = G._beacons || [];
    G._ferris = G._ferris || [];
    G._palms = G._palms || [];

    const inkGroup = new (THREE().Group)();
    inkGroup.visible = !low;
    root.add(inkGroup);
    G._gyInk = inkGroup;

    const dense = new (THREE().Group)();
    dense.visible = !low;
    root.add(dense);
    G._gyDense = dense;

    const fogGroup = new (THREE().Group)();
    fogGroup.visible = !low;
    root.add(fogGroup);
    G._gyFog = fogGroup;

    function distToRoad(x, z) {
      const s = Tck.nearestS(x, z);
      const p = Tck.pointAt(s);
      return { dist: Math.hypot(x - p.x, z - p.y), p: p, s: s };
    }
    function offRoad(x, z, margin) {
      return distToRoad(x, z).dist > roadHalf + (margin || 8);
    }
    function along(pct, side, dist) {
      const p = Tck.pointAt(((pct % 1) + 1) % 1 * Tck.total);
      return {
        x: p.x - p.dy * side * dist,
        z: p.y + p.dx * side * dist,
        heading: Math.atan2(p.dx, p.dy),
        face: Math.atan2((p.x - (p.x - p.dy * side * dist)), (p.y - (p.y + p.dx * side * dist))),
      };
    }

    /* ---- rolling purple hills: near the loop + far horizon ---- */
    const hillMat = toon(0x7c58aa);
    const hills = [];
    const nearN = 12;
    const rndH = G.seeded(4242);
    for (let i = 0; i < nearN; i++) {
      const pct = (i + 0.25) / nearN;
      const side = i % 2 ? 1 : -1;
      const dist = 160 + (i % 5) * 36;
      const a = along(pct, side, dist);
      if (!offRoad(a.x, a.z, 70)) continue;
      const R = 90 + (i % 4) * 28;
      const sy = 0.30 + (i % 3) * 0.04;
      const hill = new (THREE().Mesh)(new (THREE().SphereGeometry)(R, 10, 7), hillMat);
      hill.scale.y = sy;
      const peak = 8 + (i % 4) * 3;
      hill.position.set(a.x, -R * sy + peak, a.z);
      hill.receiveShadow = false;
      hill.castShadow = false;
      root.add(hill);
      hills.push({ x: a.x, z: a.z, R: R, sy: sy, y: hill.position.y, peak: peak });
    }
    /* far horizon ring */
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const r = 1080 + (i % 3) * 160;
      const R = 200 + (i % 4) * 40;
      const hill = new (THREE().Mesh)(new (THREE().SphereGeometry)(R, 10, 7), hillMat);
      hill.scale.y = 0.28;
      hill.position.set(cx + Math.cos(a) * r, -20, cz + Math.sin(a) * r);
      root.add(hill);
      hills.push({ x: hill.position.x, z: hill.position.z, R: R, sy: 0.28, y: -20, peak: -20 + R * 0.28 });
    }

    /* crypt mound (landmark rise) */
    const cryptP = (Tck.props || []).find(function (p) { return p.kind === "crypt"; });
    if (cryptP) {
      const R = 48;
      const mound = new (THREE().Mesh)(new (THREE().SphereGeometry)(R, 12, 8), hillMat);
      mound.scale.y = 0.22;
      mound.position.set(cryptP.x, -R * 0.22 + 6, cryptP.y);
      root.add(mound);
    }

    /* ---- instanced tombstones ---- */
    const stoneMat = [
      toon(0xbcaee0), toon(0xa999d2), toon(0xc8baea), toon(0x9f90c8),
    ];
    const stoneGeos = [0, 1, 2, 3].map(stoneBodyGeo);
    const ripGeos = [0, 1, 2, 3].map(stoneRipGeo);
    const ripMat = toon(0x5e4c8a);
    const buckets = [[], [], [], []];
    const rndS = G.seeded(777);

    function pushStone(x, z, scale, ry, rz, style) {
      if (x < 40 || z < 40 || x > Tck.size - 40 || z > Tck.size - 40) return;
      if (!offRoad(x, z, 10)) return;
      const st = style == null ? (Math.abs((x * 13 + z * 7) | 0) % 4) : style;
      buckets[st].push({
        x: x, y: 0, z: z,
        ry: ry == null ? rndS() * Math.PI * 2 : ry,
        rz: rz || (rndS() - 0.5) * 0.6,
        rx: (rndS() - 0.5) * 0.22,
        sx: scale, sy: scale, sz: scale,
      });
    }

    /* dense clusters lining both track edges */
    const clusters = 52;
    for (let i = 0; i < clusters; i++) {
      const pct = (i + 0.12) / clusters;
      const side = i % 2 ? 1 : -1;
      const base = 56 + (i % 4) * 8;
      const n = 6 + (i % 4);
      for (let j = 0; j < n; j++) {
        const a = along(pct + (j - n / 2) * 0.0035, side, base + (j % 5) * 7 + rndS() * 5);
        const faceOrRand = (j % 3 === 0) ? rndS() * Math.PI * 2 : a.face + (rndS() - 0.5) * 0.4;
        pushStone(a.x, a.z, 1.7 + (j % 5) * 0.28 + rndS() * 0.15, faceOrRand, 0, (i + j) % 4);
      }
    }
    /* infield + outfield scatter */
    for (let i = 0; i < 230; i++) {
      const pct = (i * 0.017 + 0.05) % 1;
      const side = i % 2 ? 1 : -1;
      const dist = 95 + (i % 11) * 16 + rndS() * 10;
      const a = along(pct, side, dist);
      pushStone(a.x + (rndS() - 0.5) * 18, a.z + (rndS() - 0.5) * 18, 1.3 + (i % 6) * 0.2, null, 0, i % 4);
    }
    /* stones on the hills */
    hills.forEach(function (h, hi) {
      const n = hi < nearN ? 10 : 6;
      for (let k = 0; k < n; k++) {
        const ang = (k / n) * Math.PI * 2 + hi * 0.4;
        const rr = h.R * (0.35 + (k % 4) * 0.12);
        const x = h.x + Math.cos(ang) * rr;
        const z = h.z + Math.sin(ang) * rr;
        const dx = x - h.x, dz = z - h.z;
        const horiz = Math.hypot(dx, dz);
        const surface = h.y + h.sy * Math.sqrt(Math.max(0, h.R * h.R - horiz * horiz));
        if (!offRoad(x, z, 12)) continue;
        buckets[k % 4].push({
          x: x, y: Math.max(0, surface), z: z,
          ry: ang + Math.PI,
          rz: (k % 2 ? 0.08 : -0.08),
          sx: 1.8 + (k % 3) * 0.35, sy: 1.8 + (k % 3) * 0.35, sz: 1.8 + (k % 3) * 0.35,
        });
      }
    });

    for (let s = 0; s < 4; s++) {
      addInstanced(root, stoneGeos[s], stoneMat[s], buckets[s], inkGroup, 0.14);
      addInstanced(root, ripGeos[s], ripMat, buckets[s], null, 0);
    }

    /* ---- broken fences along the borders ---- */
    const fenceX = [];
    for (let i = 0; i < 70; i++) {
      const pct = (i + 0.3) / 70;
      const side = i % 2 ? 1 : -1;
      const a = along(pct, side, 54);
      if (!offRoad(a.x, a.z, 4)) continue;
      fenceX.push({
        x: a.x, y: 0, z: a.z,
        ry: a.heading + Math.PI / 2,
        sx: 1, sy: (i % 5 === 2) ? 0.7 : 1, sz: 1,
      });
    }
    addInstanced(root, fenceBodyGeo(), toon(0x6a4a30), fenceX, inkGroup, 0.08);

    /* ---- grass tufts + small rocks (base + extra dense layer) ---- */
    const grassMat = toon(0x9c78cc);
    const rockMat = toon(0x6e5c96);
    const grassA = [], grassB = [], rockA = [], rockB = [];
    for (let i = 0; i < 1400; i++) {
      const pct = (i * 0.0073 + 0.02) % 1;
      const side = i % 2 ? 1 : -1;
      const dist = 50 + (i % 17) * 9 + (i * 3 % 11);
      const a = along(pct, side, dist);
      const x = a.x + (rndS() - 0.5) * 14;
      const z = a.z + (rndS() - 0.5) * 14;
      if (!offRoad(x, z, 3)) continue;
      const item = { x: x, y: 0, z: z, ry: rndS() * Math.PI * 2, sx: 0.8 + rndS() * 0.8, sy: 0.8 + rndS() * 1.1, sz: 0.8 + rndS() * 0.8 };
      if (i % 3 !== 0) {
        (i < 700 ? grassA : grassB).push(item);
      } else {
        item.sx = 0.9 + rndS() * 1.4;
        item.sy = 0.7 + rndS() * 0.5;
        item.sz = 0.9 + rndS() * 1.1;
        (i < 700 ? rockA : rockB).push(item);
      }
    }
    /* extra rocks on hills */
    hills.forEach(function (h, hi) {
      if (hi >= nearN) return;
      for (let k = 0; k < 14; k++) {
        const ang = rndS() * Math.PI * 2;
        const rr = h.R * (0.2 + rndS() * 0.5);
        const x = h.x + Math.cos(ang) * rr;
        const z = h.z + Math.sin(ang) * rr;
        const horiz = Math.hypot(x - h.x, z - h.z);
        const surface = h.y + h.sy * Math.sqrt(Math.max(0, h.R * h.R - horiz * horiz));
        rockA.push({ x: x, y: Math.max(0, surface), z: z, ry: ang, sx: 1.2 + rndS(), sy: 0.7, sz: 1.1 + rndS() });
      }
    });
    const grassMeshA = addInstanced(root, grassBodyGeo(), grassMat, grassA, null, 0);
    if (grassMeshA) grassMeshA.userData.keepForPhoto = true;
    addInstanced(root, rockBodyGeo(0), rockMat, rockA, null, 0);
    const grassMeshB = addInstanced(dense, grassBodyGeo(), grassMat, grassB, null, 0);
    if (grassMeshB) grassMeshB.userData.keepForPhoto = true;
    addInstanced(dense, rockBodyGeo(1), rockMat, rockB, null, 0);

    /* ---- bare twisty trees ---- */
    const bark = toon(0x8a5a6e);
    const treeBuckets = [[], [], []];
    for (let i = 0; i < 80; i++) {
      const pct = (i + 0.4) / 64;
      const side = i % 2 ? -1 : 1;
      const a = along(pct, side, 110 + (i % 7) * 16);
      if (!offRoad(a.x, a.z, 16)) continue;
      treeBuckets[i % 3].push({
        x: a.x, y: 0, z: a.z,
        ry: rndS() * Math.PI * 2,
        sx: 1.15 + (i % 4) * 0.18, sy: 1.15 + (i % 5) * 0.15, sz: 1.15 + (i % 4) * 0.18,
      });
    }
    for (let t = 0; t < 3; t++) {
      addInstanced(root, treeBodyGeo(t), bark, treeBuckets[t], inkGroup, 0.1);
    }

    /* ---- friendly toast lanterns along the edges ---- */
    G._gyLanternLights = [];
    const lanN = 12;
    for (let i = 0; i < lanN; i++) {
      const pct = (i + 0.5) / lanN;
      const side = i % 2 ? 1 : -1;
      const a = along(pct, side, 62);
      if (!offRoad(a.x, a.z, 6)) continue;
      const lan = G.buildToastLantern(mats, i);
      lan.position.set(a.x, 0, a.z);
      lan.rotation.y = a.face;
      lan.scale.setScalar(2.3);
      root.add(lan);
      if (lan.userData.lanternLight) G._gyLanternLights.push(lan.userData.lanternLight);
    }
    if (cryptP) {
      [-1, 1].forEach(function (s, i) {
        const lan = G.buildToastLantern(mats, 80 + i);
        lan.position.set(cryptP.x + s * 28, 1.2, cryptP.y + 18);
        lan.scale.setScalar(2.6);
        root.add(lan);
        if (lan.userData.lanternLight) G._gyLanternLights.push(lan.userData.lanternLight);
      });
    }

    /* ---- wispy ground fog ---- */
    const fogMat = new (THREE().MeshToonMaterial)({
      color: 0xf0d0e0, gradientMap: G._toonGrad || null,
      transparent: true, opacity: 0.32, depthWrite: false, fog: false,
    });
    for (let i = 0; i < 40; i++) {
      const pct = (i + 0.2) / 40;
      const side = i % 2 ? 1 : -1;
      const a = along(pct, side, 70 + (i % 6) * 18);
      const puff = new (THREE().Mesh)(new (THREE().SphereGeometry)(16, 8, 6), fogMat);
      puff.scale.set(1.8 + (i % 3) * 0.6, 0.22 + (i % 4) * 0.05, 1.2 + (i % 3) * 0.4);
      /* Polish v0.6.4: check the puff's whole footprint (centre plus its largest
         horizontal radius) against every stretch of road, not just its centre.
         Slide it straight away from the nearest road until the footprint clears
         the road edge; if no room is found, hide the puff. */
      let fogHide = false;
      {
        const fr = 16 * Math.max(1.8 + (i % 3) * 0.6, 1.2 + (i % 3) * 0.4) + 3;
        const need = (Tck.roadW || 88) / 2 + fr;
        const path = Tck.path;
        const nearest = function (x, z) {
          let bd = 1e15, bp = path[0];
          for (let k = 0; k < path.length; k++) {
            const q = path[k], d = (q.x - x) * (q.x - x) + (q.y - z) * (q.y - z);
            if (d < bd) { bd = d; bp = q; }
          }
          return { d: Math.sqrt(bd), q: bp };
        };
        let ok = false;
        for (let it = 0; it < 24; it++) {
          const n = nearest(a.x, a.z);
          if (n.d >= need) { ok = true; break; }
          let ox = a.x - n.q.x, oz = a.z - n.q.y;
          const dd = Math.hypot(ox, oz);
          if (dd < 0.01) { ox = -n.q.dy; oz = n.q.dx; } else { ox /= dd; oz /= dd; }
          const push = need - n.d + 0.5;
          a.x += ox * push; a.z += oz * push;
        }
        if (!ok) ok = nearest(a.x, a.z).d >= need;
        /* hide only if the footprint still reaches the road; missing the small margin is fine */
        fogHide = !ok && nearest(a.x, a.z).d < need - 3;
      }
      puff.position.set(a.x, 1.6, a.z);
      puff.renderOrder = 2;
      puff.visible = !fogHide;
      fogGroup.add(puff);
    }

    /* stylized clouds live on the shared comic sky (G._comicClouds) */
    /* extra sparkly stars in the graveyard sky */
    const n = 180;
    const sp = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, b = 0.25 + Math.random() * 1.0;
      const r = 650;
      sp[i * 3] = Math.cos(a) * Math.cos(b) * r;
      sp[i * 3 + 1] = Math.sin(b) * r;
      sp[i * 3 + 2] = Math.sin(a) * Math.cos(b) * r;
    }
    const sg = new (THREE().BufferGeometry)();
    sg.setAttribute("position", new (THREE().BufferAttribute)(sp, 3));
    const stars = new (THREE().Points)(sg, new (THREE().PointsMaterial)({
      color: 0xfff4c8, size: 2.4, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.95,
    }));
    if (G._skyRoot) G._skyRoot.add(stars);
    else root.add(stars);
    G._gyStars = stars;
  };
})(window.TK = window.TK || {});
