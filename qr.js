/* ---------------------------------------------------------------------
   qr.js: a QR code for a link, drawn as SVG, with nothing fetched.

   The Help button's "On my iPad" shows a code to scan for the shortcut
   sheet. It is made here rather than by an outside QR service because the
   school may block that service, because offline mode has to keep working,
   and because the link has to be wherever this copy of the site is served
   from, which only the page itself knows.

   Byte mode, error correction level M, versions 1 to 10: up to 213 bytes,
   far more than any link the hub makes. The method is the one in ISO 18004,
   written the way Project Nayuki's reference encoder does it.

     window.hubQR.svg("https://...")  ->  "<svg ...>...</svg>"
   --------------------------------------------------------------------- */
(function(){
  "use strict";

  /* Per version, level M: error correction bytes in each block, and blocks. */
  const ECC = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
  const BLOCKS = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  const FORMAT_M = 0;            // level M's two bits in the format word

  function rawModules(v){
    let r = (16 * v + 128) * v + 64;
    if (v >= 2){
      const n = Math.floor(v / 7) + 2;
      r -= (25 * n - 10) * n - 55;
      if (v >= 7) r -= 36;
    }
    return r;
  }
  const dataBytes = (v) => Math.floor(rawModules(v) / 8) - ECC[v] * BLOCKS[v];

  /* Reed-Solomon over GF(256), generator 0x11D. */
  function gfMul(x, y){
    let z = 0;
    for (let i = 7; i >= 0; i--){
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  }
  function rsDivisor(degree){
    const r = new Array(degree).fill(0);
    r[degree - 1] = 1;
    let root = 1;
    for (let i = 0; i < degree; i++){
      for (let j = 0; j < r.length; j++){
        r[j] = gfMul(r[j], root);
        if (j + 1 < r.length) r[j] ^= r[j + 1];
      }
      root = gfMul(root, 2);
    }
    return r;
  }
  function rsRemainder(data, divisor){
    const r = divisor.map(() => 0);
    data.forEach(b => {
      const f = b ^ r.shift();
      r.push(0);
      divisor.forEach((c, i) => { r[i] ^= gfMul(c, f); });
    });
    return r;
  }

  function utf8(text){
    return Array.from(new TextEncoder().encode(String(text)));
  }

  /* Data bits: mode, length, the bytes, then padding to fill the version. */
  function codewords(bytes, v){
    const bits = [];
    const put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    put(4, 4);
    put(bytes.length, v <= 9 ? 8 : 16);
    bytes.forEach(b => put(b, 8));
    const cap = dataBytes(v) * 8;
    put(0, Math.min(4, cap - bits.length));
    put(0, (8 - bits.length % 8) % 8);
    for (let pad = 0xEC; bits.length < cap; pad ^= 0xEC ^ 0x11) put(pad, 8);
    const out = [];
    for (let i = 0; i < bits.length; i += 8){
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      out.push(b);
    }
    return out;
  }

  /* Split into blocks, add each block's correction, then interleave. */
  function withEcc(data, v){
    const nBlocks = BLOCKS[v], eccLen = ECC[v];
    const raw = Math.floor(rawModules(v) / 8);
    const nShort = nBlocks - raw % nBlocks;
    const shortLen = Math.floor(raw / nBlocks);
    const div = rsDivisor(eccLen);
    const blocks = [];
    for (let i = 0, k = 0; i < nBlocks; i++){
      const dat = data.slice(k, k + shortLen - eccLen + (i < nShort ? 0 : 1));
      k += dat.length;
      const ecc = rsRemainder(dat, div);
      if (i < nShort) dat.push(0);
      blocks.push(dat.concat(ecc));
    }
    const out = [];
    for (let i = 0; i < blocks[0].length; i++){
      blocks.forEach((blk, j) => {
        if (i !== shortLen - eccLen || j >= nShort) out.push(blk[i]);
      });
    }
    return out;
  }

  function alignPositions(v){
    if (v === 1) return [];
    const n = Math.floor(v / 7) + 2;
    const step = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2;
    const size = v * 4 + 17;
    const out = [6];
    for (let pos = size - 7; out.length < n; pos -= step) out.splice(1, 0, pos);
    return out;
  }

  const MASKS = [
    (x, y) => (x + y) % 2 === 0,
    (x, y) => y % 2 === 0,
    (x, y) => x % 3 === 0,
    (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x, y) => x * y % 2 + x * y % 3 === 0,
    (x, y) => (x * y % 2 + x * y % 3) % 2 === 0,
    (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0
  ];

  /* The grid for one version and mask. grid[y][x], true is dark. */
  function build(all, v, mask){
    const size = v * 4 + 17;
    const grid = [], fixed = [];
    for (let y = 0; y < size; y++){ grid.push(new Array(size).fill(false)); fixed.push(new Array(size).fill(false)); }
    const set = (x, y, dark) => { grid[y][x] = dark; fixed[y][x] = true; };

    for (let i = 0; i < size; i++){ set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    const finder = (cx, cy) => {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++){
        const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
        if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4);
      }
    };
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    const al = alignPositions(v), last = al.length - 1;
    al.forEach((ay, i) => al.forEach((ax, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
        set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));

    /* format word: level and mask, BCH protected, written twice */
    const fdata = (FORMAT_M << 3) | mask;
    let rem = fdata;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const fbits = ((fdata << 10) | rem) ^ 0x5412;
    const fb = (i) => ((fbits >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i++) set(8, i, fb(i));
    set(8, 7, fb(6)); set(8, 8, fb(7)); set(7, 8, fb(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, fb(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, fb(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, fb(i));
    set(8, size - 8, true);

    if (v >= 7){
      let r = v;
      for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
      const vbits = (v << 12) | r;
      for (let i = 0; i < 18; i++){
        const dark = ((vbits >>> i) & 1) !== 0;
        const a = size - 11 + i % 3, b = Math.floor(i / 3);
        set(a, b, dark); set(b, a, dark);
      }
    }

    /* the data, in the zigzag up and down pairs of columns */
    let bit = 0;
    for (let right = size - 1; right >= 1; right -= 2){
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++){
        for (let j = 0; j < 2; j++){
          const x = right - j;
          const up = ((right + 1) & 2) === 0;
          const y = up ? size - 1 - vert : vert;
          if (!fixed[y][x] && bit < all.length * 8){
            grid[y][x] = ((all[bit >>> 3] >>> (7 - (bit & 7))) & 1) !== 0;
            bit++;
          }
        }
      }
    }
    const fn = MASKS[mask];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++)
      if (!fixed[y][x] && fn(x, y)) grid[y][x] = !grid[y][x];
    return grid;
  }

  /* The standard's penalty, to pick the mask a scanner finds easiest. Any
     mask makes a code that scans; this only picks the cleanest of them. */
  function penalty(g){
    const n = g.length;
    let p = 0;
    const lineScore = (get) => {
      for (let a = 0; a < n; a++){
        let run = 1;
        for (let b = 1; b <= n; b++){
          if (b < n && get(a, b) === get(a, b - 1)) run++;
          else { if (run >= 5) p += run - 2; run = 1; }
        }
        const seq = [];
        for (let b = 0; b < n; b++) seq.push(get(a, b) ? 1 : 0);
        const s = "0000" + seq.join("") + "0000";
        for (let i = s.indexOf("1011101"); i >= 0; i = s.indexOf("1011101", i + 1)){
          if (s.slice(i - 4, i) === "0000" || s.slice(i + 7, i + 11) === "0000") p += 40;
        }
      }
    };
    lineScore((a, b) => g[a][b]);
    lineScore((a, b) => g[b][a]);
    let dark = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++){
      if (g[y][x]) dark++;
      if (x < n - 1 && y < n - 1 && g[y][x] === g[y][x + 1] && g[y][x] === g[y + 1][x] && g[y][x] === g[y + 1][x + 1]) p += 3;
    }
    p += Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
    return p;
  }

  /* opts.version and opts.mask force one, for checking against another encoder. */
  function matrix(text, opts){
    opts = opts || {};
    const bytes = utf8(text);
    let v = opts.version || 0;
    if (!v){
      for (v = 1; v <= 10; v++){
        if (4 + (v <= 9 ? 8 : 16) + bytes.length * 8 <= dataBytes(v) * 8) break;
      }
      if (v > 10) throw new Error("That link is too long for a QR code here");
    }
    const all = withEcc(codewords(bytes, v), v);
    if (opts.mask !== undefined) return build(all, v, opts.mask);
    let best = null, bestScore = Infinity;
    for (let m = 0; m < 8; m++){
      const g = build(all, v, m);
      const sc = penalty(g);
      if (sc < bestScore){ best = g; bestScore = sc; }
    }
    return best;
  }

  /* Four modules of white round it: scanners need the quiet edge. */
  function svg(text, opts){
    const g = matrix(text, opts);
    const n = g.length, q = 4, full = n + q * 2;
    let d = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++)
      if (g[y][x]) d += "M" + (x + q) + " " + (y + q) + "h1v1h-1z";
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + full + " " + full +
      '" shape-rendering="crispEdges" role="img"><rect width="' + full + '" height="' + full +
      '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }

  window.hubQR = { matrix, svg };
})();
