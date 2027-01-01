// The table of the game as layers, drawn by the code of film.html (opened with ?shot&game). See layers.mjs.
// Every layer is drawn once for each light alone, in raw light: js/scene.js adds the lights up again and plays with them.
//   F the filament of the lamp · C the lit city and the cool panes · N the night · R the glowing tubes · A the spark of the lever
const U = 22, EYE = [0, -U, 0.05], S2 = () => ({ X: [1, 0, 0], Y: [0, 0, 1], Z: [0, -1, 0] });   // the lamp and the room: straight ahead
const EL = 24 * Math.PI / 180, MT = mp(0, 0.8, 0.45), MC = mp(0, 0.8 - 24 * Math.cos(EL), 0.45 + 24 * Math.sin(EL)), viewM = () => { const v = look(MC, MT); return { X: [v[0], v[4], v[8]], Y: [v[1], v[5], v[9]], Z: [v[2], v[6], v[10]] }; };
const BOX = { w: 8.2 * K, h: 6.6 * K };                                                      // #machine in css/style.css
const part = (x0, y0, x1, y1) => [(x0 - 0.5) * BOX.w, (0.5 - y1) * BOX.h, (x1 - 0.5) * BOX.w, (0.5 - y0) * BOX.h]; // a part of it: left, top, right, bottom
const RECT = { dim: [-3.1, -5.3, 3.1, 3.1], back: [-10, -9, 17, 4.2], tall: [-5.4, -9, 5.4, 4.2], face: [-1.25, -0.55, 1.25, 1.35], mac: part(-0.4, -0.2, 1.4, 1), lev: part(0.3, -0.03, 0.7, 0.72), shade: part(0.25, 0.25, 0.75, 0.85) };
const ANG = [0, 9, 18, 28, 38, 48, 58, 66, -8, -16, -24, -32, -40, -47, -52];                     // the lever: + towards the player, - towards the lamp
const COMPA = prog(VS_Q, H0 + `uniform sampler2D uCol,uVol;uniform float uHz;in vec2 vUV;out vec4 o;void main(){vec4 v=texture(uVol,vUV),c=texture(uCol,vUV);if(!(c.r+c.g+c.b<1e4))c=vec4(0.);o=vec4(c.rgb*mix(1.,v.a,uHz)+v.rgb*c.a*uHz,c.a);}`);
const UVP = prog(VS_Q, H0 + `in vec2 vUV;out vec4 o;void main(){o=vec4(vUV,1.,0.);}`), CITYT = prog(VS_CITY, FS_CITY.replace('o=vec4(c,1.)', 'o=vec4(c*vC.z,1.)'));
const COIL = { // the faces of tools/render/lamps.py
  calm() { face({ eye: [0, 0], blink: 1, closed: 0, fear: 0, smile: 0 }); },
  sly() { for (const s of [-1, 1]) { const x = s * 0.44; coil(onFace([[x - 0.25, 0.21], [x + 0.25, 0.21]]), 0.045); stroke([[x - 0.21, 0.15], [x - 0.13, -0.1], [x + 0.13, -0.1], [x + 0.21, 0.15]], 0.036); } stroke([[-0.66, 0.27], [-0.4, -0.2], [0.4, -0.2], [0.66, 0.27]].map(([a, b]) => [a, b - 0.48]), 0.05); },
  hurt() { for (const s of [-1, 1]) for (const q of [-1, 1]) coil(onFace([[s * 0.44 - 0.18, 0.14 - q * 0.18], [s * 0.44 + 0.18, 0.14 + q * 0.18]]), 0.046); stroke([[-0.55, -0.1], [-0.37, 0.15], [-0.18, -0.15], [0, 0.15], [0.18, -0.15], [0.37, 0.15], [0.55, -0.1]].map(([a, b]) => [a, b - 0.48]), 0.05); },
  sleep() { face({ eye: [0, 0], blink: 1, closed: 1, fear: 0, smile: 1 }); }
};
const ZERO = [0, 0, 0], light = (k) => { // one light alone
  const fc = wireCol(0.78), on = (x, v) => x ? v : ZERO, F = k === 'F', C = k === 'C', N = k === 'N';
  return { uFilC: on(F, V.mul(fc, 30)), uGlow: on(F, V.mul(fc, 9)), uSunC: C ? [1.55, 0.558, 0.155] : on(N, [0.34, 0.54, 1]), uSkyC: C ? [0.42, 0.126, 0.0336] : on(N, [0.084, 0.16, 0.302]), uCityC: C ? [0.75, 0.3, 0.0825] : on(N, [0.02, 0.038, 0.072]), uAmb: C ? [0.018, 0.035, 0.042] : on(N, [0.012, 0.023, 0.034]), uPane: C ? [0.323, 0.684, 0.76] : on(N, [0.088, 0.178, 0.222]),
    uRailC: on(k === 'R', [5.2, 1.248, 0.182]), uRailOn: k === 'R' ? 1 : 0, uArcC: on(k === 'A', [34, 21, 11.6]), uStars: N ? 0.55 : 0, uFine: N ? 0.9 : 0, uSmog: C ? 1 : 0, uVolK: N ? 0.075 : 0.17, uHaze: C ? [0.012, 0.0041, 0.0011] : on(N, [0.0007, 0.0014, 0.0029]) };
};
// Draws one layer. what: back, dim, mac, lev, face, uv (what the glass lets through and bends), city, cityT
Film.layer = ({ what, lit = 'C', rect, w, h, N = 24, lens = 0, lever: ang = null, pose = 'calm' }) => {
  size(w, h); to(R.acc); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const [x0, y0, x1, y1] = rect, hw = (x1 - x0) / 2, hh = (y1 - y0) / 2, rx = (x0 + x1) / 2, ry = (y0 + y1) / 2, mach = what === 'mac' || what === 'lev', B = mach ? viewM() : S2(), f = mach ? 24 * K : U, cam0 = mach ? MC : EYE, zero = light(''), G0 = what === 'uv' ? zero : light(lit); if (lit === 'C' && (what === 'lev' || what === 'dim')) { G0.uRailC = V.mul([5.2, 1.248, 0.182], what === 'lev' ? 1.7 : 0.9); G0.uPane = V.mul(G0.uPane, 1.7); } // the tubes always glow a little on what stands behind them
  let mesh = null; if (what === 'face') { const old = G; G = new Mesh(); COIL[pose](); mesh = upload(G); G = old; }
  for (let k = 0; k < N; k++) {
    const jx = (k * 0.7548776662 + 0.25) % 1 - 0.5, jy = (k * 0.569840291 + 0.75) % 1 - 0.5, lr = Math.sqrt((k + 0.5) / N) * lens, la = k * 2.39996323, lx = Math.cos(la) * lr, ly = Math.sin(la) * lr, cam = V.add(cam0, V.add(V.mul(B.X, lx), V.mul(B.Y, ly)));
    const P = persp(1, 1, 0.5, 1500); P[0] = f / hw; P[5] = f / hh; P[8] = (rx - lx) / hw + jx * 2 / w; P[9] = (ry - ly) / hh + jy * 2 / h; const VP = mmul(P, look(cam, V.sub(cam, B.Z), B.Y)), cocK = lens * f * h / (2 * hh) * 1.5 / Math.sqrt(N), lm = leverM((ang || 0) * Math.PI / 180), dm = I4;
    const L = { uT: 2, uSeed: k + 1, uRes: [w, h], uCam: cam, uFilP: FILP, uSunD: SUND, uSunM: SUNM, uLevFM: levFM, uArcP: mp(0, 2.55, 1.15), uWin: [WIN.x, WIN.z, WIN.r, ROOM ? ROOM.pane : 0], uOff: what === 'back' ? -99 : 99, uVP: VP, uVPn: VP, uIVP: inv(VP), uLens: [cocK, f, 0.5, 1500], uPx: 2 * hh / f / h, uOwn: ZERO, uFill: ZERO, ...G0 }; if (lit === 'X') { const q = ROOM.own(k, N); Object.assign(L, { uArcP: q.at, uArcC: q.col, uOwn: q.glow, uFill: q.fill || ZERO, uSunC: q.sun || ZERO, uSkyC: q.sky || ZERO, uVolK: 0.3 }); }
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); use(PG.depth, { uMod: lm, uVP: levFM }); gl.enable(gl.POLYGON_OFFSET_FILL); to(T.levF.f); gl.clear(gl.DEPTH_BUFFER_BIT); if (ang !== null) draw(O.lever); set({ uVP: SUNM }); to(T.sunL.f); gl.clear(gl.DEPTH_BUFFER_BIT); if (ang !== null) draw(O.lever); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, T.noise); bind('uCube', T.cube, gl.TEXTURE_CUBE_MAP); bind('uSun', T.sun.t); bind('uSunL', T.sunL.t); bind('uLevF', T.levF.t); bind('uCol', null); bind('uDep', null); bind('uVol', null);
    to(R.scene); gl.clearColor(0, 0, 0, 0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); if (what === 'uv') { gl.disable(gl.DEPTH_TEST); use(UVP); quad(); gl.enable(gl.DEPTH_TEST); }
    const body = (a, b) => { gl.colorMask(false, false, false, false); use(PG.depth, { uVP: VP, uMod: I4 }); draw(O.main, a, b - a); gl.colorMask(true, true, true, true); use(PG.main, L); set({ uMod: I4, uDyn: 0, uPcf: 3 }); draw(O.main, a, b - a); };
    if (what === 'back') body(O.inner, O.main.n); if (what === 'dim' || what === 'uv') { body(0, O.dim); set({ uMod: dm, uWire: ZERO }); draw(O.wires); } if (what === 'mac') body(O.dim, O.inner);
    if (what === 'lev') { gl.colorMask(false, false, false, false); use(PG.depth, { uVP: VP, uMod: I4 }); draw(O.main, O.dim, O.inner - O.dim); gl.colorMask(true, true, true, true); use(PG.main, L); set({ uMod: lm, uDyn: 1, uPcf: 3 }); draw(O.lever); }
    if (what === 'face') { use(PG.main, { ...L, ...zero }); set({ uMod: I4, uDyn: 1, uPcf: 1, uWire: [1, 1, 1] }); draw(mesh); }
    if (what === 'back' || what === 'city' || what === 'cityT') {
      if (what !== 'back') { gl.colorMask(false, false, false, false); use(PG.depth, { uVP: VP, uMod: I4 }); draw(O.main, O.inner, O.main.n - O.inner); gl.colorMask(true, true, true, true); }
      if (what !== 'back' || !'FX'.includes(lit)) { use(what === 'cityT' ? CITYT : PG.city, L); gl.bindVertexArray(O.box.vao); gl.drawElementsInstanced(gl.TRIANGLES, O.box.n, gl.UNSIGNED_INT, 0, citizens); }
      if (what === 'back') { use(PG.sky, L); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(PG.pane, L); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND); }
    }
    if (what === 'dim' || what === 'uv') { gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE); use(PG.glass, L); set({ uMod: dm, uSide: 1 }); draw(O.glass); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.scene); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.copy); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); to(R.scene); gl.colorMask(true, true, true, false); bind('uCol', R.copy.t); set({ uSide: 0 }); draw(O.glass); gl.colorMask(true, true, true, true); }
    gl.disable(gl.DEPTH_TEST); gl.depthMask(true); const hz = lit === 'X' ? ROOM.own(k, N).hz ?? 1 : what === 'back' ? 1 : what === 'dim' || mach ? 0.6 : 0; to(R.vol); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); if (hz) { bind('uDep', R.z); use(PG.vol, L); set({ uSteps: 14 }); quad(); }
    to(R.comp); bind('uCol', R.scene.t); bind('uVol', R.vol.t); use(COMPA, { uHz: hz }); quad(); to(R.acc); gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE); gl.blendColor(0, 0, 0, 1 / N); bind('uCol', R.comp.t);
    if (lens && !mach) { bind('uDep', R.z); use(PG.dof, L); set({ uTaps: 10 }); } else use(COMPA, { uHz: 0 }); quad(); gl.disable(gl.BLEND);
  }
  if (mesh) { gl.deleteVertexArray(mesh.vao); mesh.bufs.forEach((b) => gl.deleteBuffer(b)); }
  to(R.acc); const d = new Float32Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, d); const o = new Float32Array(w * h * 4); for (let y = 0; y < h; y++) o.set(d.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  return o;
};

// The plates that carry the words and the buttons: the same painted steel, close to us, under one warm light from above and the cool panes.
const PLATE = prog(VS_MAIN, FS_MAIN.replace('uniform vec3 uWire,uOwn;', 'uniform vec3 uWire,uOwn,uPaint;').replace('vM==0?vec3(.062,.092,.098)', 'vM==0?uPaint').replace('float ch=smoothstep(.60,.64,', 'float ch=smoothstep(.63,.67,').replace('rust=smoothstep(.54,.72,', 'rust=.45*smoothstep(.54,.72,'));
const PLATES = { metal() { box(0, 0.3, 0, 12, 0.6, 12, M.steel, 0.02, null, 0.4); }, red() { box(0, 0.35, 0, 4, 0.7, 1.6, M.steel, 0.15, null, 0.2); }, dark() { box(0, 0.35, 0, 4, 0.7, 1.6, M.steel, 0.15, null, 0.2); },
  plaque() { box(0, 0.35, 0, 6.1, 0.7, 6.1, M.steel, 0.13, null, 0.3); for (const a of [-1, 1]) for (const b of [-1, 1]) ball(a * 2.66, 0.0, b * 2.66, 0.13, M.bolt, [1, 0.7, 1], 14); },
  hole() { const r = 0.40; box(0, 0.9, 0, 6, 0.2, 6, M.black, 0.01); for (const q of [-1, 1]) { box(q * 2.9, 0.25, 0, r * 2, 0.7, 6.9, M.steel, 0.1, null, 0.3); box(0, 0.25, q * 2.9, 6.9, 0.7, r * 2, M.steel, 0.1, null, 0.3); } } };
Film.plate = ({ kind, w, h, hw, hh, N = 16, paint = [0.062, 0.092, 0.098], at = [0, 0, 0], key = 90, pane = 1 }) => {
  size(w, h); to(R.acc); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const old = G; G = new Mesh(); PLATES[kind](); const mesh = upload(G); G = old; const mod = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...at, 1]), eye = [at[0], at[1] - 22, at[2]];
  for (let k = 0; k < N; k++) { const jx = (k * 0.7548776662 + 0.25) % 1 - 0.5, jy = (k * 0.569840291 + 0.75) % 1 - 0.5, P = persp(1, 1, 0.5, 100); P[0] = 22 / hw; P[5] = 22 / hh; P[8] = jx * 2 / w; P[9] = jy * 2 / h; const VP = mmul(P, look(eye, V.add(eye, [0, 1, 0]))), z = light('');
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, T.noise); bind('uCube', T.cube, gl.TEXTURE_CUBE_MAP); bind('uSun', T.sun.t); bind('uSunL', T.sunL.t); bind('uLevF', T.levF.t); bind('uCol', null);
    to(R.scene); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); use(PLATE, { ...z, uT: 2, uSeed: k + 1, uRes: [w, h], uCam: eye, uFilP: FILP, uSunD: SUND, uSunM: SUNM, uLevFM: levFM, uWin: [0, 0.9, 5.2, 0], uVP: VP, uMod: mod, uDyn: 0, uPcf: 1, uPaint: paint, uArcP: V.add(at, [0.5, -5, 9]), uArcC: V.mul([1, 0.5, 0.2], key), uPane: V.mul([0.34, 0.72, 0.8], pane), uAmb: [0.018, 0.035, 0.042] }); draw(mesh);
    gl.disable(gl.DEPTH_TEST); to(R.acc); gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE); gl.blendColor(0, 0, 0, 1 / N); bind('uCol', R.scene.t); use(COMPA, { uHz: 0 }); quad(); gl.disable(gl.BLEND); }
  gl.deleteVertexArray(mesh.vao); mesh.bufs.forEach((b) => gl.deleteBuffer(b)); to(R.acc); const d = new Float32Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, d); const o = new Float32Array(w * h * 4); for (let y = 0; y < h; y++) o.set(d.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); return o;
};
