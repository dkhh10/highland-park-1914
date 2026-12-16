(() => {
  const P = (window.__pf = { frame: 0, frameT: [], ev: [], progs: new WeakSet(), used: new WeakSet(), texSeen: new WeakSet(), nProg: 0, nTex: 0 });
  const raf = window.requestAnimationFrame.bind(window);
  // One count per frame: every rAF callback of a frame gets the same timestamp t.
  let lastT = -1;
  window.requestAnimationFrame = (cb) => raf((t) => { if (t !== lastT) { lastT = t; P.frame++; P.frameT.push(t); } return cb(t); });
  const G = window.WebGL2RenderingContext && window.WebGL2RenderingContext.prototype;
  if (!G) return;
  const wrap = (name, kind, pre) => {
    const f = G[name]; if (!f) return;
    G[name] = function (...a) {
      const extra = pre ? pre(this, a) : undefined;
      if (extra === false) return f.apply(this, a);
      const t = performance.now(); const r = f.apply(this, a); const ms = performance.now() - t;
      P.ev.push({ f: P.frame, k: kind, ms: +ms.toFixed(3), x: extra === undefined ? null : extra });
      return r;
    };
  };
  wrap("linkProgram", "link", (_gl, a) => { if (!P.progs.has(a[0])) { P.progs.add(a[0]); P.nProg++; } return null; });
  wrap("compileShader", "compile");
  wrap("useProgram", "useFirst", (_gl, a) => { if (!a[0] || P.used.has(a[0])) return false; P.used.add(a[0]); return null; });
  for (const n of ["getProgramParameter", "getShaderParameter", "getProgramInfoLog", "getShaderInfoLog", "readPixels", "getError", "clientWaitSync", "getBufferSubData", "finish"]) wrap(n, "sync:" + n);
  const bytesOf = (a) => { const src = a[a.length - 1]; return src && src.byteLength ? src.byteLength : (src && src.width ? src.width * src.height * 4 : null); };
  for (const n of ["texImage2D", "texSubImage2D", "compressedTexImage2D", "compressedTexSubImage2D", "texImage3D", "texSubImage3D"]) wrap(n, "upload:" + n, (_gl, a) => bytesOf(a));
  for (const n of ["texStorage2D", "texStorage3D"]) wrap(n, "alloc:" + n, (_gl, a) => a[3] * a[4] * (a[5] || 1));
  wrap("bindTexture", "texFirst", (_gl, a) => { if (!a[1] || P.texSeen.has(a[1])) return false; P.texSeen.add(a[1]); P.nTex++; return null; });
  wrap("generateMipmap", "mipmap");
})();
