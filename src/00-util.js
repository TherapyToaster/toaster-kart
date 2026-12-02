/* Mr. Toasty's CyberToaster Kart — utilities, palette, pixel font */
(function (G) {
  const TAU = Math.PI * 2;
  G.TAU = TAU;
  G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.angWrap = (a) => {
    while (a > Math.PI) a -= TAU;
    while (a < -Math.PI) a += TAU;
    return a;
  };
  G.lerpAng = (a, b, t) => a + G.angWrap(b - a) * t;
  G.dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  G.rand = (a, b) => a + Math.random() * (b - a);
  G.irand = (a, b) => (a + Math.floor(Math.random() * (b - a + 1)));
  G.pick = (arr) => arr[(Math.random() * arr.length) | 0];
  G.now = () => performance.now() / 1000;

  /* Palette — butter gold / burnt orange / black + magenta-cyan glitch */
  G.C = {
    black: "#0a0a0c",
    ink: "#050506",
    asphalt0: "#16161a",
    asphalt1: "#24242c",
    asphalt2: "#2e2e36",
    lineY: "#ffd400",
    lineW: "#e8e8f0",
    grass0: "#121c0c",
    grass1: "#1a2810",
    grass2: "#243418",
    dirt: "#2a2418",
    shoulder: "#3a3428",
    chrome0: "#e8e8f0",
    chrome1: "#b0b4bc",
    chrome2: "#6a7078",
    chrome3: "#3a3e44",
    gold: "#ffd400",
    goldD: "#c09000",
    burnt: "#ff8a00",
    burntD: "#c05010",
    mag: "#ff2bd6",
    cyan: "#00f0ff",
    pink: "#ff5aa0",
    pinkD: "#c02060",
    soda: "#ff3040",
    toast: "#e0a050",
    toastD: "#8a5a20",
    slot: "#ffb020",
    plate: "#ffd400",
    cap: "#141414",
    shade: "#ffd400",
    skin: "#f0d0a0",
    skull: "#f2e6b8",
    white: "#f4f0e8",
    fog: "#1a1020",
  };

  G.hexToU32 = (hex) => {
    const h = hex[0] === "#" ? hex.slice(1) : hex;
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return (255 << 24) | (b << 16) | (g << 8) | r;
  };
  G.rgbU32 = (r, g, b) => (255 << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
  G.u32rgb = (u) => [(u & 255), (u >> 8) & 255, (u >> 16) & 255];
  G.lerpU32 = (a, b, t) => {
    const ar = a & 255, ag = (a >> 8) & 255, ab = (a >> 16) & 255;
    const br = b & 255, bg = (b >> 8) & 255, bb = (b >> 16) & 255;
    return G.rgbU32(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
  };

  /* 5x7 pixel font, bits top-to-bottom then left-to-right (5 columns) */
  const FONT = {
    " ": 0,
    A: 0x1f1151f, B: 0x0f1548f, C: 0x114517, D: 0x0f1448f, E: 0x115547,
    F: 0x115541, G: 0x1d4517, H: 0x1f1111f, I: 0x114457f, J: 0x1f4410,
    K: 0x1152a11, L: 0x104447, M: 0x1f1a11f, N: 0x1f1241f, O: 0x0e1448e,
    P: 0x031548f, Q: 0x1e1648e, R: 0x135548f, S: 0x0d15416, T: 0x011457f,
    U: 0x1f1041f, V: 0x0e1081f, W: 0x1f1511f, X: 0x11b2a11, Y: 0x0112a1f,
    Z: 0x1135471, "0": 0x0e1648e, "1": 0x10445f, "2": 0x1155471, "3": 0x0d1548a,
    "4": 0x1f1111c, "5": 0x0d1544f, "6": 0x0d15486, "7": 0x0114701, "8": 0x0d1548a,
    "9": 0x0e1548a, ".": 0x00400, ",": 0x00840, "!": 0x00145f, "?": 0x0315402,
    ":": 0x0008a00, "-": 0x0011100, "+": 0x0045d00, "'": 0x00003, "/": 0x013520,
    "#": 0x0afabfa, "&": 0x195548a, "*": 0x0052a00, "(": 0x114406, ")": 0x0114511,
    "%": 0x1212a43, "@": 0x0c552e, "=": 0x00a2a80,
  };
  /* The bit packing above is error-prone. Use explicit column arrays instead. */
  const F = {};
  function def(ch, cols) { F[ch] = cols; }
  def(" ", [0, 0, 0, 0, 0]);
  def("A", [0x3e, 0x11, 0x11, 0x11, 0x3e]);
  def("B", [0x3f, 0x25, 0x25, 0x25, 0x1a]);
  def("C", [0x1e, 0x21, 0x21, 0x21, 0x12]);
  def("D", [0x3f, 0x21, 0x21, 0x21, 0x1e]);
  def("E", [0x3f, 0x25, 0x25, 0x25, 0x21]);
  def("F", [0x3f, 0x05, 0x05, 0x05, 0x01]);
  def("G", [0x1e, 0x21, 0x25, 0x25, 0x3a]);
  def("H", [0x3f, 0x04, 0x04, 0x04, 0x3f]);
  def("I", [0x21, 0x21, 0x3f, 0x21, 0x21]);
  def("J", [0x10, 0x20, 0x20, 0x20, 0x1f]);
  def("K", [0x3f, 0x04, 0x0a, 0x11, 0x21]);
  def("L", [0x3f, 0x20, 0x20, 0x20, 0x20]);
  def("M", [0x3f, 0x02, 0x04, 0x02, 0x3f]);
  def("N", [0x3f, 0x02, 0x04, 0x08, 0x3f]);
  def("O", [0x1e, 0x21, 0x21, 0x21, 0x1e]);
  def("P", [0x3f, 0x09, 0x09, 0x09, 0x06]);
  def("Q", [0x1e, 0x21, 0x29, 0x11, 0x2e]);
  def("R", [0x3f, 0x09, 0x19, 0x29, 0x26]);
  def("S", [0x26, 0x25, 0x25, 0x25, 0x19]);
  def("T", [0x01, 0x01, 0x3f, 0x01, 0x01]);
  def("U", [0x1f, 0x20, 0x20, 0x20, 0x1f]);
  def("V", [0x0f, 0x10, 0x20, 0x10, 0x0f]);
  def("W", [0x3f, 0x10, 0x0c, 0x10, 0x3f]);
  def("X", [0x21, 0x12, 0x0c, 0x12, 0x21]);
  def("Y", [0x03, 0x04, 0x38, 0x04, 0x03]);
  def("Z", [0x21, 0x31, 0x29, 0x25, 0x23]);
  def("0", [0x1e, 0x31, 0x29, 0x25, 0x1e]);
  def("1", [0x22, 0x21, 0x3f, 0x20, 0x20]);
  def("2", [0x32, 0x29, 0x29, 0x29, 0x26]);
  def("3", [0x12, 0x21, 0x25, 0x25, 0x1a]);
  def("4", [0x0c, 0x0a, 0x09, 0x3f, 0x08]);
  def("5", [0x17, 0x25, 0x25, 0x25, 0x19]);
  def("6", [0x1e, 0x25, 0x25, 0x25, 0x18]);
  def("7", [0x01, 0x39, 0x05, 0x03, 0x01]);
  def("8", [0x1a, 0x25, 0x25, 0x25, 0x1a]);
  def("9", [0x06, 0x29, 0x29, 0x29, 0x1e]);
  def(".", [0x00, 0x00, 0x20, 0x00, 0x00]);
  def(",", [0x00, 0x40, 0x20, 0x00, 0x00]);
  def("!", [0x00, 0x00, 0x2f, 0x00, 0x00]);
  def("?", [0x02, 0x01, 0x29, 0x05, 0x02]);
  def(":", [0x00, 0x00, 0x0a, 0x00, 0x00]);
  def("-", [0x04, 0x04, 0x04, 0x04, 0x04]);
  def("+", [0x04, 0x04, 0x1f, 0x04, 0x04]);
  def("'", [0x00, 0x00, 0x03, 0x00, 0x00]);
  def("/", [0x20, 0x10, 0x08, 0x04, 0x02]);
  def("#", [0x0a, 0x3f, 0x0a, 0x3f, 0x0a]);
  def("&", [0x1a, 0x25, 0x2d, 0x12, 0x28]);
  def("*", [0x00, 0x0a, 0x04, 0x0a, 0x00]);
  def("(", [0x00, 0x1e, 0x21, 0x00, 0x00]);
  def(")", [0x00, 0x21, 0x1e, 0x00, 0x00]);
  def("%", [0x23, 0x13, 0x08, 0x32, 0x31]);
  def("@", [0x1e, 0x21, 0x2d, 0x15, 0x0e]);
  def("=", [0x0a, 0x0a, 0x0a, 0x0a, 0x0a]);
  def("_", [0x20, 0x20, 0x20, 0x20, 0x20]);
  def("°", [0x00, 0x02, 0x05, 0x02, 0x00]);
  G.FONT = F;

  G.drawText = (ctx, str, x, y, color, scale, align, rgbSplit) => {
    str = String(str).toUpperCase();
    scale = scale || 1;
    const w = str.length * 6 * scale - scale;
    let px = x;
    if (align === "center") px = Math.round(x - w / 2);
    else if (align === "right") px = Math.round(x - w);
    const py = Math.round(y);
    if (rgbSplit && scale >= 1) {
      ctx.globalCompositeOperation = "lighter";
      _blit(ctx, str, px - scale, py, "#ff2bd6", scale, 0.55);
      _blit(ctx, str, px + scale, py, "#00f0ff", scale, 0.55);
      ctx.globalCompositeOperation = "source-over";
    }
    _blit(ctx, str, px, py, color, scale, 1);
    return w;
  };
  function _blit(ctx, str, px, py, color, scale, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    for (let i = 0; i < str.length; i++) {
      const cols = F[str[i]] || F["?"];
      for (let c = 0; c < 5; c++) {
        const bits = cols[c] || 0;
        for (let r = 0; r < 7; r++) {
          if (bits & (1 << r)) {
            ctx.fillRect(px + i * 6 * scale + c * scale, py + r * scale, scale, scale);
          }
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  G.textWidth = (str, scale) => String(str).length * 6 * (scale || 1) - (scale || 1);

  G.makeCanvas = (w, h) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    return { c, ctx, w, h };
  };

  G.fillCircle = (ctx, x, y, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  };

  G.seeded = (s) => {
    let x = s | 0 || 1;
    return () => {
      x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
      return ((x >>> 0) % 1000000) / 1000000;
    };
  };
})(window.TK = window.TK || {});
