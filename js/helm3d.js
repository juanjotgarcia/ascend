/* GALEO — the small 3D engine that draws the helmets (v1.27.0).

   Why not Three.js: it would add about 700 KB to draw one helmet. This file does only what a helmet needs, with WebGL 2,
   and nothing is downloaded: every shape is built here from a few numbers (a sphere, a profile turned around an axis, a
   tube, a rounded box, any surface).

   How a frame is made: a helmet is one mesh cut into parts (js/helmets.js). Each part has a number and its own position,
   rotation and size, so the graphics card moves everything in a single draw. One shadow map, one key light, a soft
   studio reflection for metal, and soft lights that shine through (halos). Units are meters; y is up, +z faces you. */
const Helm3D = (() => {
  /* ---------- Vectors and rotations (quaternions as [x, y, z, w]) ---------- */
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]), norm = a => mul(a, 1 / (len(a) || 1));
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const qMul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qInv = q => [-q[0], -q[1], -q[2], q[3]];
  const qRot = (q, v) => { const t = mul(cross(q, v), 2); return add(add(v, mul(t, q[3])), cross(q, t)); };
  const qAx = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
  const ID = [0, 0, 0, 1];
  /* pitch: bend forward · yaw: turn towards +x · roll: lean */
  const qEul = (p, y = 0, r = 0) => qMul(qMul(qAx(0, 1, 0, y), qAx(1, 0, 0, p)), qAx(0, 0, 1, r));
  function qBasis(x, y, z) {   // three perpendicular axes → rotation
    const t = x[0] + y[1] + z[2];
    if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
    if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
    if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
    const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
  }
  /* A rotation whose y axis is `y`, with z as close as possible to `hint` */
  function qAim(y, hint) {
    let z = sub(hint, mul(y, dot(hint, y)));
    if (len(z) < 1e-4) { z = sub([0, 0, 1], mul(y, y[2])); if (len(z) < 1e-4) z = [1, 0, 0]; }
    z = norm(z); return qBasis(cross(y, z), y, z);
  }

  const PARTS = 28;   // most moving parts a helmet can have

  /* ---------- Shapes ---------- */
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  /* Materials: [color, metal 0–1, roughness 0–1, tint (1 = the palette's accent), glow]. helmets.js adds its own */
  const MATS = {};
  const STRIDE = 28, DETAIL = .74;   // DETAIL: how finely round things are cut.
  const fine = (n, min = 6) => Math.max(min, Math.round(n * DETAIL));
  /* Builds shapes straight into the buffer the graphics card reads: no objects per point, so a helmet is ready within a
     few frames on a budget phone. begin(o) works out one matrix per shape, vert() only multiplies. */
  class Geo {
    constructor() { this.n = 0; this.idx = []; this.room(3000); }
    room(n) { const b = new ArrayBuffer(n * STRIDE), old = this.u8; this.cap = n; this.f = new Float32Array(b); this.i8 = new Int8Array(b); this.u8 = new Uint8Array(b); if (old) this.u8.set(old); }
    /* o: m material · b moving part (a number) · at, q, s place the shape */
    begin(o) {
      const s = o.s || [1, 1, 1], q = o.q || ID, X = qRot(q, [1, 0, 0]), Y = qRot(q, [0, 1, 0]), Z = qRot(q, [0, 0, 1]), t = o.at || [0, 0, 0], m = MATS[o.m], c = rgb(m[0]);
      this.M = [X[0] * s[0], Y[0] * s[1], Z[0] * s[2], t[0], X[1] * s[0], Y[1] * s[1], Z[1] * s[2], t[1], X[2] * s[0], Y[2] * s[1], Z[2] * s[2], t[2]];
      this.N = [X[0] / s[0], Y[0] / s[1], Z[0] / s[2], X[1] / s[0], Y[1] / s[1], Z[1] / s[2], X[2] / s[0], Y[2] / s[1], Z[2] / s[2]];
      this.look = [...c, m[3] || 0, m[1], m[2], m[4] || 0, 0].map(x => Math.round(x * 255)); this.part = o.b || 0; return this;
    }
    vert(x, y, z, nx, ny, nz) {
      if (this.n >= this.cap) this.room(this.cap * 2);
      const { M, N, f, i8, u8, look } = this, i = this.n, o = i * STRIDE, k = o >> 2, px = M[0] * x + M[1] * y + M[2] * z + M[3], py = M[4] * x + M[5] * y + M[6] * z + M[7];
      f[k] = px; f[k + 1] = py; f[k + 2] = M[8] * x + M[9] * y + M[10] * z + M[11];
      const a = N[0] * nx + N[1] * ny + N[2] * nz, b = N[3] * nx + N[4] * ny + N[5] * nz, c = N[6] * nx + N[7] * ny + N[8] * nz, l = 127 / (Math.sqrt(a * a + b * b + c * c) || 1);
      i8[o + 12] = Math.round(a * l); i8[o + 13] = Math.round(b * l); i8[o + 14] = Math.round(c * l);
      for (let j = 0; j < 8; j++) u8[o + 16 + j] = look[j];
      u8[o + 24] = this.part;
      return this.n++;
    }
    /* Does this triangle face the same way as its normals? (0: it has no area) */
    side(a, b, c) {
      const { f, i8 } = this; a *= 7; b *= 7; c *= 7;
      const ux = f[b] - f[a], uy = f[b + 1] - f[a + 1], uz = f[b + 2] - f[a + 2], vx = f[c] - f[a], vy = f[c + 1] - f[a + 1], vz = f[c + 2] - f[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      return x * x + y * y + z * z < 1e-14 ? 0 : x * (i8[a * 4 + 12] + i8[b * 4 + 12] + i8[c * 4 + 12]) + y * (i8[a * 4 + 13] + i8[b * 4 + 13] + i8[c * 4 + 13]) + z * (i8[a * 4 + 14] + i8[b * 4 + 14] + i8[c * 4 + 14]);
    }
    /* Joins (nu + 1) × (nv + 1) points that were just added. Fronts face out, whatever way the shape was turned */
    weave(at, nu, nv) {
      const w = nu + 1; let s = 0; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i += 3) { const k = at + j * w + i; s += Math.sign(this.side(k, k + 1, k + w)); }
      const I = this.idx; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = at + j * w + i; if (s >= 0) I.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); else I.push(k, k + w, k + 1, k + 1, k + w, k + w + 1); }
      return this;
    }
    tri(a, b, c) { if (this.side(a, b, c) < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c); return this; }
    /* Any surface f(u, v) → point; the normals come from its slope */
    surf(nu, nv, f, o) {
      nu = fine(nu, 5); nv = fine(nv, 4); this.begin(o); const at = this.n, w = nu + 1, P = [], e = 1e-3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv));
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const k = j * w + i, p = P[k], u = i / nu, v = j / nv, inU = i && i < nu, inV = j && j < nv;
        const a = inU ? P[k + 1] : f(Math.min(1, u + e), v), b = inU ? P[k - 1] : f(Math.max(0, u - e), v), c = inV ? P[k + w] : f(u, Math.min(1, v + e)), d = inV ? P[k - w] : f(u, Math.max(0, v - e));
        let ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2]; const vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2];
        let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
        if (x * x + y * y + z * z < 1e-22) { const v2 = v < .5 ? v + .03 : v - .03, a2 = f(Math.min(1, u + .02), v2), b2 = f(Math.max(0, u - .02), v2); ux = a2[0] - b2[0]; uy = a2[1] - b2[1]; uz = a2[2] - b2[2]; x = uy * vz - uz * vy; y = uz * vx - ux * vz; z = ux * vy - uy * vx; }   // a pole
        this.vert(p[0], p[1], p[2], x, y, z);
      }
      return this.weave(at, nu, nv);
    }
    /* A profile [[radius, y], …] turned around y. null starts a new piece with a hard edge. arc: part of the turn, in radians from +z */
    lathe(pts, o) {
      const seg = fine(o.seg || 24, 8), [a0, a1] = o.arc || [0, Math.PI * 2], S_ = [], C_ = []; this.begin(o);
      for (let i = 0; i <= seg; i++) { const t = a0 + (a1 - a0) * i / seg; S_.push(Math.sin(t)); C_.push(Math.cos(t)); }
      let from = 0;
      for (let to = 0; to <= pts.length; to++) {
        if (to < pts.length && pts[to]) continue;
        const rows = to - from, at = this.n;
        if (rows > 1) {
          for (let r = 0; r < rows; r++) {
            const p = pts[from + r], a = pts[from + Math.max(0, r - 1)], b = pts[from + Math.min(rows - 1, r + 1)], nr = b[1] - a[1], ny = a[0] - b[0];
            for (let i = 0; i <= seg; i++) this.vert(p[0] * S_[i], p[1] + (o.wave ? o.wave(a0 + (a1 - a0) * i / seg, r) : 0), p[0] * C_[i], nr * S_[i], ny, nr * C_[i]);
          }
          this.weave(at, seg, rows - 1);
        }
        from = to + 1;
      }
      return this;
    }
    ball(r, o) { const n = fine(o.n || 12, 5), pts = []; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + Math.PI * i / n; pts.push([i && i < n ? Math.cos(a) : 1e-4, Math.sin(a)]); } return this.lathe(pts, { seg: o.seg || 20, ...o, s: Array.isArray(r) ? r : [r, r, r] }); }
    /* From y = 0 to y = L, with round ends */
    capsule(r1, r2, L, o) { const pts = [], n = 4; for (let i = 0; i <= n; i++) { const a = Math.PI / 2 * (1 - i / n); pts.push([Math.max(1e-4, r1 * Math.cos(a)), -r1 * Math.sin(a)]); }
      for (let i = 0; i <= n; i++) { const a = Math.PI / 2 * i / n; pts.push([Math.max(1e-4, r2 * Math.cos(a)), L + r2 * Math.sin(a)]); } return this.lathe(pts, { seg: r1 > .03 ? 18 : 11, ...o }); }
    rod(a, b, r, o) { const d = sub(b, a); return this.capsule(r, o.r2 || r, len(d), { ...o, at: a, q: qAim(norm(d), [0, 0, 1]) }); }
    ring(R, r, o) {
      const nu = fine(o.seg || 28, 8), nv = r < .012 ? 5 : fine(o.n || 8, 6), [a0, a1] = o.arc || [0, Math.PI * 2]; this.begin(o); const at = this.n;
      for (let j = 0; j <= nv; j++) { const p = j / nv * Math.PI * 2, c = Math.cos(p), s = Math.sin(p), k = R + r * c; for (let i = 0; i <= nu; i++) { const t = a0 + (a1 - a0) * i / nu, S_ = Math.sin(t), C_ = Math.cos(t); this.vert(k * S_, r * s, k * C_, c * S_, s, c * C_); } }
      return this.weave(at, nu, nv);
    }
    box(w, h, d, r, o) {   // a box with round edges
      const m = 2, hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r, rows = []; this.begin(o);
      for (const sy of [-1, 1]) for (let j = 0; j <= m; j++) { const f = (sy < 0 ? -1 + j / m : j / m) * Math.PI / 2, row = [];
        for (let k = 0; k < 4; k++) for (let i = 0; i <= m; i++) { const t = (k + i / m) * Math.PI / 2, x = Math.cos(f) * Math.sin(t), y = Math.sin(f), z = Math.cos(f) * Math.cos(t);
          row.push(this.vert(x * r + (k < 2 ? hx : -hx), y * r + sy * hy, z * r + (k === 0 || k === 3 ? hz : -hz), x, y, z)); }
        rows.push(row); }
      const W_ = rows[0].length;
      for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < W_; i++) { const a = rows[j][i], b = rows[j][(i + 1) % W_], c = rows[j + 1][i], e = rows[j + 1][(i + 1) % W_]; this.tri(a, b, c); this.tri(b, e, c); }
      for (const row of [rows[0], rows[rows.length - 1]]) { const c = [0, m + 1, 2 * m + 2, 3 * m + 3].map(i => row[i]); this.tri(c[0], c[1], c[2]); this.tri(c[0], c[2], c[3]); }
      return this;
    }
    pack() { return { buf: this.u8.buffer.slice(0, this.n * STRIDE), idx: new Uint16Array(this.idx) }; }
  }

  /* ---------- Drawing ---------- */
  const HEAD = '#version 300 es\nprecision highp float;precision highp int;';
  const MOVE = `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aC;layout(location=3) in vec4 aM;layout(location=4) in float aB;
uniform vec4 uB[${PARTS * 3}];
vec3 mv(vec4 v){int b=int(aB+.5)*3;return vec3(dot(uB[b],v),dot(uB[b+1],v),dot(uB[b+2],v));}`;
  const VS = HEAD + MOVE + `uniform mat4 uVP,uSM;out vec3 vP,vN;out vec4 vC;out vec3 vM;out vec4 vS;
void main(){vec3 p=mv(vec4(aP,1.));vN=mv(vec4(aN,0.));vP=p;vC=vec4(pow(aC.rgb,vec3(2.2)),aC.a);vM=aM.xyz;vS=uSM*vec4(p+normalize(vN)*.008,1.);gl_Position=uVP*vec4(p,1.);}`;
  const FS = HEAD + `precision highp sampler2DShadow;in vec3 vP,vN;in vec4 vC;in vec3 vM;in vec4 vS;out vec4 o;
uniform vec3 uEye,uKey,uKeyC,uSky,uGround,uRim,uAcc;uniform sampler2DShadow uShadow;
float sh(){vec3 p=vS.xyz*.5+.5;float s=0.,t=1./float(textureSize(uShadow,0).x);
for(int i=0;i<4;i++){vec2 d=vec2(float(i%2)-.5,float(i/2)-.5);s+=texture(uShadow,vec3(p.xy+d*t*2.2,p.z-.002));}return s*.25;}
vec3 env(vec3 r,float g){vec3 c=mix(uGround*.5,uSky*1.1,smoothstep(-.25,.85,r.y));float w=.1+g*.55;
c+=uKeyC*.95*smoothstep(.86-w,.86+w*.4,dot(r,normalize(uKey+vec3(0.,.15,0.))));c+=(uRim+.25*uKeyC)*.8*smoothstep(.8-w,.8+w*.4,dot(r,normalize(vec3(.75,.25,-.5))));
c+=(uSky*.9+uKeyC*.16)*smoothstep(-.35,.95,dot(r,normalize(uEye)));c*=1.-.45*smoothstep(.3+g*.5,0.,abs(r.y+.22));return c;}
void main(){vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 V=normalize(uEye-vP),L=uKey,H=normalize(L+V);
vec3 base=vC.a>.5?uAcc*vC.rgb:vC.rgb;float metal=vM.x,ro=max(.07,vM.y),nv=max(dot(N,V),.001),nl=dot(N,L),s=sh();
float wrap=.28*(1.-metal);float d=clamp((nl+wrap)/(1.+wrap),0.,1.)*mix(1.,s,smoothstep(-.1,.15,nl));
vec3 amb=mix(uGround,uSky,N.y*.5+.5);vec3 f0=mix(vec3(.04),base,metal),F=f0+(max(vec3(1.-ro),f0)-f0)*pow(1.-nv,5.);
float a=ro*ro,nh=max(dot(N,H),0.),k=nh*nh*(a*a-1.)+1.,D=a*a/(3.1416*k*k),G=.25/mix(nv*max(nl,.05),1.,a*.5+.2);
vec3 c=base*(1.-metal)*(amb+uKeyC*d)+uKeyC*F*min(D*G,6.)*clamp(nl,0.,1.)*s+env(reflect(-V,N),ro)*F*mix(.75,1.,s);
float back=clamp(dot(N,normalize(vec3(.7,.35,-.75))),0.,1.);c+=uRim*(back*.35*(base*.7+.12)+pow(1.-nv,3.)*(.35+.65*back)*.55);
c+=base*vM.z*1.6;c=max(c*.98,0.);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);}`;
  const VS0 = HEAD + MOVE + 'uniform mat4 uVP;void main(){gl_Position=uVP*vec4(mv(vec4(aP,1.)),1.);}';
  const FS0 = HEAD + 'out vec4 o;void main(){o=vec4(1.);}';
  const VSG = HEAD + 'uniform mat4 uVP;uniform vec4 uG;uniform vec3 uX,uY;out vec2 q;void main(){q=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;gl_Position=uVP*vec4(uG.xyz+(uX*q.x+uY*q.y)*uG.w,1.);}';
  const FSG = HEAD + 'in vec2 q;uniform vec3 uC;out vec4 o;void main(){float d=max(0.,1.-length(q));o=vec4(uC*(d*d*d*.55+d*d*.12),0.);o.a=max(o.r,max(o.g,o.b));}';   // a soft light

  const persp = (fov, asp, n, f) => { const t = 1 / Math.tan(fov / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; };
  const m4 = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const look = (e, t) => { const z = norm(sub(e, t)), x = norm(cross([0, 1, 0], z)), y = cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]; };

  class Renderer {
    constructor(canvas, shadow = 1024) {
      const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
      if (!gl) throw new Error('WebGL 2 is not available');
      this.gl = gl; this.canvas = canvas; this.size = shadow; this.parts = new Map();
      this.main = this.program(VS, FS); this.depth = this.program(VS0, FS0); this.halo = this.program(VSG, FSG);
      this.rows = new Float32Array(PARTS * 12); this.none = gl.createVertexArray();
      this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT16, shadow, shadow);
      for (const [k, v] of [['TEXTURE_COMPARE_MODE', 'COMPARE_REF_TO_TEXTURE'], ['TEXTURE_MIN_FILTER', 'LINEAR'], ['TEXTURE_MAG_FILTER', 'LINEAR'], ['TEXTURE_WRAP_S', 'CLAMP_TO_EDGE'], ['TEXTURE_WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl[k], gl[v]);
      this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.tex, 0);
      gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 0);
    }
    program(v, f) {
      const gl = this.gl, p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); p[t] = o; }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('shader: ' + (gl.getProgramInfoLog(p) || gl.getShaderInfoLog(p[gl.FRAGMENT_SHADER])));
      const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
      return { p, u };
    }
    upload(key, geo) {
      const gl = this.gl, old = this.parts.get(key), { buf, idx } = geo.pack(), vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer();
      if (old) { gl.deleteVertexArray(old.vao); gl.deleteBuffer(old.vb); gl.deleteBuffer(old.ib); }
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
      [[3, gl.FLOAT, false, 0], [3, gl.BYTE, true, 12], [4, gl.UNSIGNED_BYTE, true, 16], [4, gl.UNSIGNED_BYTE, true, 20], [1, gl.UNSIGNED_BYTE, false, 24]].forEach(([n, t, z, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, z, STRIDE, o); });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
      const part = { vao, vb, ib, n: idx.length }; this.parts.set(key, part); return part;
    }
    setRow(out, i, q, p, s = [1, 1, 1], c = [0, 0, 0]) {   // the matrix of: scale around c, rotate, move
      const X = qRot(q, [s[0], 0, 0]), Y = qRot(q, [0, s[1], 0]), Z = qRot(q, [0, 0, s[2]]), o = sub(add(p, qRot(q, c)), add(add(mul(X, c[0]), mul(Y, c[1])), mul(Z, c[2])));
      for (let r = 0; r < 3; r++) { const k = i * 12 + r * 4; out[k] = X[r]; out[k + 1] = Y[r]; out[k + 2] = Z[r]; out[k + 3] = o[r]; }
    }
    setRow(i, q, p, s, c) {   // the matrix of part i: size around c, turn, move
      const out = this.rows, X = qRot(q, [s[0], 0, 0]), Y = qRot(q, [0, s[1], 0]), Z = qRot(q, [0, 0, s[2]]), o = sub(add(p, qRot(q, c)), add(add(mul(X, c[0]), mul(Y, c[1])), mul(Z, c[2])));
      for (let r = 0; r < 3; r++) { const k = i * 12 + r * 4; out[k] = X[r]; out[k + 1] = Y[r]; out[k + 2] = Z[r]; out[k + 3] = o[r]; }
    }
    /* f: { key (which mesh), w, h, fov, eye, target, light, keyC, sky, ground, rim, acc, halos: [{ p, r, c }] } */
    draw(f) {
      const gl = this.gl, part = this.parts.get(f.key); if (!part || gl.isContextLost()) return;
      const V = look(f.eye, f.target), VP = m4(persp(f.fov, f.w / f.h, .5, 8), V), r = .72;
      const SM = m4([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -1, 0, 0, 0, -2, 1], look(add(f.target, mul(f.light, 2)), f.target));
      const all = P => { gl.uniform4fv(P.u.uB, this.rows); gl.bindVertexArray(part.vao); gl.drawElements(gl.TRIANGLES, part.n, gl.UNSIGNED_SHORT, 0); };
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.size, this.size); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.depth.p); gl.uniformMatrix4fv(this.depth.u.uVP, false, SM);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4); all(this.depth); gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, f.w, f.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(this.main.p);
      const u = this.main.u; gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uSM, false, SM);
      for (const [n, v] of [['uEye', f.eye], ['uKey', f.light], ['uKeyC', f.keyC], ['uSky', f.sky], ['uGround', f.ground], ['uRim', f.rim], ['uAcc', f.acc]]) gl.uniform3fv(u[n], v);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(u.uShadow, 0);
      all(this.main);
      if (f.halos.length) {
        gl.useProgram(this.halo.p); gl.bindVertexArray(this.none); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        gl.uniformMatrix4fv(this.halo.u.uVP, false, VP); gl.uniform3fv(this.halo.u.uX, [V[0], V[4], V[8]]); gl.uniform3fv(this.halo.u.uY, [V[1], V[5], V[9]]);
        for (const h of f.halos) { gl.uniform4fv(this.halo.u.uG, [...h.p, h.r]); gl.uniform3fv(this.halo.u.uC, h.c); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
        gl.depthMask(true); gl.disable(gl.BLEND);
      }
    }
    drop(key) { const gl = this.gl, p = this.parts.get(key); if (p) { gl.deleteVertexArray(p.vao); gl.deleteBuffer(p.vb); gl.deleteBuffer(p.ib); this.parts.delete(key); } }
    free() { const x = this.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
  }
  return { add, sub, mul, dot, cross, len, norm, mix, qMul, qRot, qAx, qEul, qAim, ID, MATS, rgb, Geo, Renderer };
})();
