/* TKS3: Skullz Graveyard billboard showing Coty Lake's own NFT
   GLITCHED SKULLZ #014 (animated 8-frame sheet), with an on-board credit.
   Original build; credited in CREDITS.md. */
(function (G) {
  function THREE() { return window.THREE; }

  function captionTex() {
    const mc = G.makeCanvas(512, 64), c = mc.c, ctx = mc.ctx;
    ctx.fillStyle = "#0b0a0e"; ctx.fillRect(0, 0, 512, 64);
    ctx.fillStyle = "#ffd400"; ctx.font = "bold 30px monospace"; ctx.textAlign = "center";
    ctx.fillText("GLITCHED SKULLZ #014", 256, 32);
    ctx.fillStyle = "#e8e4dc"; ctx.font = "18px monospace";
    ctx.fillText("ART: COTY LAKE", 256, 56);
    const tx = G.texLinear ? G.texLinear(c) : new (THREE().CanvasTexture)(c);
    tx.colorSpace = THREE().SRGBColorSpace;
    return tx;
  }

  G.addSkullzBillboard = function (root, Tck, frac, side) {
    if (!root || !Tck || !G.SKZ014_SHEET) return null;
    const T = THREE();
    const s = (frac == null ? 0.135 : frac) * Tck.total;
    const p = Tck.pointAt(s);
    side = side || -1;
    const nx = -p.dy * side, nz = p.dx * side;           /* out from the road */
    const off = (Tck.roadW || 88) * 0.5 + 30;
    const bx = p.x + nx * off, bz = p.y + nz * off;
    const g = new T.Group();
    g.position.set(bx, 0, bz);
    /* face oncoming karts, turned ~30 degrees toward the road */
    const fx = -p.dx * 0.85 - nx * 0.5, fz = -p.dy * 0.85 - nz * 0.5;
    g.rotation.y = Math.atan2(fx, fz);

    const tex = new T.Texture();
    tex.colorSpace = T.SRGBColorSpace;
    tex.repeat.set(0.25, 0.5);
    tex.offset.set(0, 0.5);
    tex.anisotropy = 8;
    const im = new Image();
    im.onload = function () { tex.image = im; tex.needsUpdate = true; };
    im.src = G.SKZ014_SHEET;
    const W = 30, H = 30, Y0 = 12;
    const face = new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshStandardMaterial({
      map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.6, metalness: 0,
    }));
    face.position.set(0, Y0 + H / 2, 0.42);
    g.add(face);
    const steel = new T.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.55, metalness: 0.6 });
    const frame = new T.Mesh(new T.BoxGeometry(W + 1.6, H + 1.6, 0.8), steel);
    frame.position.set(0, Y0 + H / 2, 0);
    frame.castShadow = true; frame.receiveShadow = true;
    g.add(frame);
    const cap = new T.Mesh(new T.PlaneGeometry(W, W / 8), new T.MeshStandardMaterial({
      map: captionTex(), roughness: 0.7, emissive: 0xffffff, emissiveIntensity: 0.25,
    }));
    cap.position.set(0, Y0 - 2.6, 0.42);
    const capBack = new T.Mesh(new T.BoxGeometry(W + 1.6, W / 8 + 0.8, 0.6), steel);
    capBack.position.set(0, Y0 - 2.6, 0);
    g.add(cap); g.add(capBack);
    [-1, 1].forEach(function (k) {
      const post = new T.Mesh(new T.BoxGeometry(1.4, Y0 + H * 0.5, 1.4), steel);
      post.position.set(k * W * 0.32, (Y0 + H * 0.5) / 2, -0.9);
      post.castShadow = true;
      g.add(post);
    });
    /* little lamp hoods along the top, warm glow strip */
    const lampMat = new T.MeshStandardMaterial({ color: 0x111111, emissive: 0xffe2a0, emissiveIntensity: 1.6 });
    for (let i = -1; i <= 1; i++) {
      const lamp = new T.Mesh(new T.BoxGeometry(2.4, 0.6, 1.6), lampMat);
      lamp.position.set(i * 9, Y0 + H + 1.4, 1.4);
      g.add(lamp);
    }
    g.traverse(function (o) { o.userData.noOutline = true; });
    root.add(g);
    let last = -1;
    G._skzTick = function (time) {
      const f = Math.floor((time || 0) * 4) % 8;
      if (f === last) return;
      last = f;
      tex.offset.set((f % 4) * 0.25, f < 4 ? 0.5 : 0);
    };
    return g;
  };
})(window.TK = window.TK || {});
