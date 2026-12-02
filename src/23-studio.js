/* Isolated studio renderer for truck comparison plates. Does not affect gameplay. */
(function (G) {
  function THREE() { return window.THREE; }

  let _renderer = null, _canvas = null;

  function getRenderer(w, h) {
    const T = THREE();
    if (!_canvas) {
      _canvas = document.createElement("canvas");
      _canvas.style.position = "fixed";
      _canvas.style.left = "-9999px";
      _canvas.style.top = "0";
      document.body.appendChild(_canvas);
    }
    if (!_renderer) {
      _renderer = new T.WebGLRenderer({
        canvas: _canvas, antialias: true, alpha: false, preserveDrawingBuffer: true,
        powerPreference: "low-power",
      });
      _renderer.outputColorSpace = T.SRGBColorSpace;
      _renderer.setPixelRatio(1);
      _renderer.shadowMap.enabled = true;
    }
    _renderer.setSize(w, h, false);
    _canvas.width = w;
    _canvas.height = h;
    return _renderer;
  }

  function makeStudioScene(truck) {
    const T = THREE();
    const scene = new T.Scene();
    scene.background = new T.Color(0xb8c4d0);
    scene.fog = new T.Fog(0xb8c4d0, 80, 220);

    /* Soft cyclorama: ground + curved backdrop. */
    const groundMat = new T.MeshBasicMaterial({ color: 0xcfd4da, toneMapped: false });
    const ground = new T.Mesh(new T.CircleGeometry(80, 48), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.userData.noOutline = true;
    scene.add(ground);

    /* Subtle ground grain so the truck sits on something, not a void. */
    const grit = new T.Mesh(
      new T.CircleGeometry(28, 32),
      new T.MeshBasicMaterial({ color: 0xb8bec6, toneMapped: false })
    );
    grit.rotation.x = -Math.PI / 2;
    grit.position.y = -0.01;
    grit.userData.noOutline = true;
    scene.add(grit);

    const back = new T.Mesh(
      new T.PlaneGeometry(200, 80),
      new T.MeshBasicMaterial({ color: 0xc5d0dc, toneMapped: false })
    );
    back.position.set(0, 30, -50);
    back.userData.noOutline = true;
    scene.add(back);

    /* A few lights in case any toon materials sneak in (driver uses MeshToon). */
    scene.add(new T.AmbientLight(0xfff4ea, 1.3));
    scene.add(new T.HemisphereLight(0xfff2e8, 0x8a7a88, 1.1));
    const sun = new T.DirectionalLight(0xfff8f0, 2.0);
    sun.position.set(16, 30, -18); /* from behind-right, like the rear photo */
    scene.add(sun);
    const fill = new T.DirectionalLight(0xe8eef8, 1.1);
    fill.position.set(-20, 18, 12);
    scene.add(fill);
    const rim = new T.DirectionalLight(0xfff8f0, 0.6);
    rim.position.set(8, 16, 24);
    scene.add(rim);

    scene.add(truck);
    if (G.applyInk) G.applyInk(truck, 0.22);
    if (truck.userData.groundShadow) truck.userData.groundShadow.visible = true;
    if (truck.userData.tag) truck.userData.tag.visible = false;
    return scene;
  }

  /* Camera recipes, in truck-local space (truck at origin, +Z forward, +Y up).
     Distances are in game units. */
  function cameraFor(view, aspect, dims) {
    const T = THREE();
    const L = (dims && dims.length) || 32.2;
    const H = (dims && dims.height) || 10.2;
    const W = (dims && dims.width) || 11.5;
    let fov = 38, pos, look, cam;
    look = [0, H * 0.42, 0];
    if (view === "rear34") {
      /* Match coty-truck-rear.jpg: standing eye-height (~1.7m), a little
         above the cap, looking down so the tonneau and rails are visible.
         Sticker and near wheel on the LEFT of the frame. */
      fov = 40;
      pos = [L * 0.50, H * 0.98, -L * 1.32];
      look = [0, H * 0.36, -L * 0.40];
    } else if (view === "front34") {
      /* Raised above the hood leading edge so the sloping stainless nose
         and the full-width light bar are the face, not a dark wall. */
      fov = 36;
      pos = [-L * 0.72, H * 0.70, L * 1.38];
      look = [0, H * 0.54, L * 0.32];
    } else if (view === "side") {
      /* Pure driver-side profile, nose to the right. Long lens. Mid-body
         so the tall side glass and the bigger tires both read. */
      fov = 20;
      pos = [-L * 1.90, H * 0.55, 0];
      look = [0, H * 0.48, 0];
    } else if (view === "front") {
      fov = 32;
      pos = [0, H * 0.72, L * 1.90];
      look = [0, H * 0.55, L * 0.15];
    } else if (view === "rear") {
      fov = 34;
      pos = [0, H * 0.90, -L * 1.75];
      look = [0, H * 0.38, -L * 0.15];
    } else if (view === "front34r") {
      fov = 40;
      pos = [L * 0.62, H * 0.62, L * 1.55];
      look = [0, H * 0.36, L * 0.22];
    } else {
      fov = 40;
      pos = [L * 0.58, H * 0.70, L * 1.15];
      look = [0, H * 0.38, 0];
    }
    cam = new T.PerspectiveCamera(fov, aspect, 0.3, 800);
    cam.position.set(pos[0], pos[1], pos[2]);
    cam.lookAt(look[0], look[1], look[2]);
    cam.updateProjectionMatrix();
    return cam;
  }

  G.renderTruckStudio = function (opts) {
    opts = opts || {};
    const view = opts.view || "rear34";
    const W = opts.w || 1280;
    const H = opts.h || 800;
    const mats = G.mats;
    if (!mats || !G.buildCyberToaster) return null;
    const truck = G.buildCyberToaster(mats);
    if (truck.userData.cabDriver) truck.userData.cabDriver.visible = true;
    if (truck.userData.loungeDriver) truck.userData.loungeDriver.visible = false;
    const dims = truck.userData.truckDims || {};
    const scene = makeStudioScene(truck);
    const renderer = getRenderer(W, H);
    if (view === "turntable") {
      /* 2x2: front 3/4, side, rear 3/4, rear. */
      const views = ["front34", "side", "rear34", "rear"];
      const labels = ["FRONT 3/4", "SIDE", "REAR 3/4", "REAR"];
      const hw = Math.floor(W / 2), hh = Math.floor(H / 2);
      const tmp = document.createElement("canvas");
      tmp.width = W; tmp.height = H;
      const ctx = tmp.getContext("2d");
      ctx.fillStyle = "#b8c4d0";
      ctx.fillRect(0, 0, W, H);
      views.forEach(function (v, i) {
        const cam = cameraFor(v, hw / hh, dims);
        renderer.setSize(hw, hh, false);
        renderer.setClearColor(0xb8c4d0, 1);
        renderer.render(scene, cam);
        const x = (i % 2) * hw, y = Math.floor(i / 2) * hh;
        ctx.drawImage(_canvas, x, y);
        ctx.fillStyle = "rgba(12,12,16,0.55)";
        ctx.fillRect(x + 12, y + 12, 200, 36);
        ctx.fillStyle = "#ffd400";
        ctx.font = "700 20px sans-serif";
        ctx.fillText(labels[i], x + 22, y + 38);
      });
      const url = tmp.toDataURL("image/png");
      disposeScene(scene);
      return url;
    }
    const cam = cameraFor(view, W / H, dims);
    renderer.setSize(W, H, false);
    renderer.setClearColor(0xb8c4d0, 1);
    renderer.render(scene, cam);
    const url = _canvas.toDataURL("image/png");
    disposeScene(scene);
    return url;
  };

  function disposeScene(scene) {
    scene.traverse(function (o) {
      if (o.geometry && o.geometry.dispose) o.geometry.dispose();
    });
  }

  G.truckStudioCamera = cameraFor;
})(window.TK = window.TK || {});
