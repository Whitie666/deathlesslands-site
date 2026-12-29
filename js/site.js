/* Deathless Lands animated logo: the D burns, its cracks flow, embers rise, the gem breathes and light runs over the
   steel about every 9 seconds. WebGL2, no libraries. Based on the launcher's title shader (breach.js, LFS).

   Page:   <span class="dl-logo"><img src="logo.webp" alt="Deathless Lands"></span>      (parent: position:relative)
           DLLogo.play(document.querySelector('.dl-logo img'), { title: 'dl_logo_anim.webp' })
           The img stays as the still version: reduced motion, no WebGL2, or a picture that does not load.
   Shader: DLLogo.FS draws the logo box only. in q (0..1, y down), title (premultiplied alpha, mipmaps), noise (256 x 256
           R8, repeat, DLLogo.noise()), T seconds, logo opacity 0..1. Blend ONE, ONE_MINUS_SRC_ALPHA.
           DLLogo.EMBERS draws only the embers, on a box that is DLLogo.PAD larger on each side. */
(function (root) {
'use strict';
const PAD = [.08, .30, .02, .06]; /* left, top, right, bottom, in logo widths / heights */
const VS = `#version 300 es
in vec2 p; uniform vec4 rect; out vec2 q; void main(){ q = p; vec2 s = rect.xy + p * rect.zw; gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., 0., 1.); }`;
const FS = `#version 300 es
precision highp float; in vec2 q; uniform sampler2D title, noise; uniform float T, logo; out vec4 o;
vec4 tex(vec2 p){ return texture(title, p, -.7); }
float N(vec2 p){ return texture(noise, p).r; }
void main(){
  vec4 a = tex(q);
  float gold = smoothstep(.150, .168, q.x) * smoothstep(.895, .915, q.y);                      // the gold line under the D stays still
  float D = smoothstep(.262, .225, q.x) * (1. - gold);
  float box = smoothstep(0., .03, q.x) * smoothstep(0., .06, q.y) * smoothstep(1., .96, q.y);   // nothing may end hard at the edge
  vec2 w = vec2(q.x * 2.77, q.y);
  float n1 = N(w * vec2(.95, .55) + vec2(.13, T * .30)) - .5, n2 = N(w * vec2(2.1, 1.2) + vec2(.61, T * .62)) - .5;
  // the painted flames lick upwards, the stone does not move
  vec4 b = tex(q + vec2(n1 * .020 + n2 * .013, n2 * .034) * D);
  vec4 near = texture(title, q, 3.2); b = mix(a, b, smoothstep(.16, .34, near.r - near.b) * smoothstep(.10, .32, (b.r - b.b) / max(b.a, .04)));   // only fire wavers, never a stone edge
  float solid = smoothstep(.72, .97, max(a.a, b.a));
  float hot = smoothstep(.22, .62, a.r - a.b) * smoothstep(.25, .6, a.r);
  // lava creeps down through the cracks
  float run = N(w * vec2(1.3, .75) + vec2(n1 * .10, -T * .045)) - .5;
  vec4 fire = b * clamp(.82 + 1.5 * (n1 * .6 + n2 * .7), .25, 1.55);
  vec4 core = vec4(a.rgb * max(.55, 1. + hot * (run * 2.1 + n2 * .7 + .08 * sin(T * 2.3))), a.a);
  core.rgb += vec3(1., .45, .10) * hot * smoothstep(.10, .34, run) * .42 * a.a;
  float warm = smoothstep(.10, .40, a.r - a.b) * smoothstep(.36, .24, q.x) * (1. - D);         // firelight on the E
  a = mix(a, mix(fire, core, solid), D); a.rgb *= 1. + warm * .9 * (n2 + n1 * .5);
  // new flames climb out of the hottest cracks
  if (D > .01) {
    float up = 0.; float sway = (N(vec2(w.x * .8, w.y * .9 + T * .55)) - .5) * .040;
    for (int i = 0; i < 22; i++) { float k = float(i) / 22.; vec4 s = texture(title, q + vec2(sway * k, k * .150), 2.6);
      up += smoothstep(.42, .80, s.r) * smoothstep(.24, .52, s.r - s.b) * (1. - k); }
    up = min(1., up * .17);
    float tongue = N(w * vec2(2.3, .85) + vec2(sway * 2., T * .80)) * .62 + N(w * vec2(4.6, 1.9) + vec2(.4, T * 1.35)) * .38;
    float f = smoothstep(.0, .62, up * 1.12 - (1. - tongue) * .98) * D * box;
    vec3 c = mix(mix(vec3(.62, .06, .01), vec3(1., .38, .05), smoothstep(0., .5, f)), vec3(1., .84, .40), smoothstep(.5, 1., f));
    a = vec4(a.rgb * (1. - f * .30) + c * f * mix(.80, .38, hot * a.a), max(a.a, f * .75));   // less on top of flames that are already painted
  }
  // the gem breathes
  vec2 g = (w - vec2(.516 * 2.77, .815)) / vec2(.085, .080); float r2 = dot(g, g), br = .5 + .5 * sin(T * 1.4);
  float gem = smoothstep(.03, .25, a.b - a.g) * smoothstep(1., .35, r2);
  a.rgb *= 1. + gem * (br * 1.0 - .10);
  a.rgb += vec3(.50, .20, 1.) * exp(-r2 * 1.7) * .26 * br * (1. - gem * .5);
  // light runs over the steel and the gold
  float x = q.x + (q.y - .5) * .13, pos = mix(.16, 1.20, clamp(mod(T + 5.5, 9.) / 1.7, 0., 1.));
  float band = exp(-pow((x - pos) / .040, 2.)) * smoothstep(.225, .27, q.x), lum = dot(a.rgb, vec3(.3, .59, .11));
  a.rgb += a.rgb * band * (.7 + 3.0 * lum);
  o = vec4(min(a.rgb, 1.), clamp(a.a, 0., 1.)) * logo;
}`;
const EMBERS = `#version 300 es
precision highp float; in vec2 q; uniform sampler2D noise; uniform vec4 pad; uniform float T, logo; out vec4 o;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main(){
  vec2 u = q * vec2(1. + pad.x + pad.z, 1. + pad.y + pad.w) - pad.xy, w = vec2(u.x * 2.77, u.y); vec3 c = vec3(0.);
  if (u.x < .30) {
    float zone = smoothstep(-pad.x, -.02, u.x) * smoothstep(.29, .20, u.x) * smoothstep(-pad.y, .05, u.y) * smoothstep(1.02, .80, u.y);
    for (int i = 0; i < 3; i++) { float k = float(i), s = 6.5 + k * 3.; vec2 e = w * s;
      e.x += sin(T * .6 + w.y * 4. + k * 2.) * .3; float col = floor(e.x); e.y += T * (1.0 + k * .5) + h(vec2(col, k)) * 9.;
      vec2 id = vec2(col, floor(e.y)); float r = h(id + k * 17.);
      if (r > .70) { vec2 z = (fract(e) - vec2(.25) - .5 * vec2(h(id + 3.), h(id + 9.))) * vec2(1., .55); float R = .030 + .035 * h(id + 5.), d = length(z);
        float life = .55 + .45 * sin(T * 8. + r * 90.);
        c += (vec3(1., .80, .42) * smoothstep(R, R * .35, d) + vec3(1., .30, .05) * smoothstep(R * 3.5, 0., d) * .35) * life; } }
    c *= zone;
  }
  o = vec4(min(c, 1.), max(c.r, c.g) * .6) * logo;
}`;
/* tiling smooth noise, the same as the launcher's */
function noise() {
  const N = 256, out = new Uint8Array(N * N), acc = new Float32Array(N * N); let amp = 1, sum = 0, seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let cells = 8; cells <= 64; cells *= 2) {
    const g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = rnd(); const k = cells / N;
    for (let y = 0; y < N; y++) { const fy = y * k, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), a = (y0 % cells) * cells, b = ((y0 + 1) % cells) * cells;
      for (let x = 0; x < N; x++) { const fx = x * k, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % cells;
        const u = g[a + x0] + (g[a + x1] - g[a + x0]) * sx, v = g[b + x0] + (g[b + x1] - g[b + x0]) * sx; acc[y * N + x] += (u + (v - u) * sy) * amp; } }
    sum += amp; amp *= .5; }
  for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(255, ((acc[i] / sum - .5) * 1.7 + .5) * 255));
  return out;
}
function play(img, opt) {
  if (!img || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' }); if (!gl) return null;
  let raf = 0, seen = true, dead = false, asleep = false, last = 0, T = 0, A, B;
  const stop = () => { dead = true; cancelAnimationFrame(raf); cv.remove(); img.style.opacity = ''; };
  const W = 1 + PAD[0] + PAD[2], H = 1 + PAD[1] + PAD[3];
  const size = () => { const w = img.offsetWidth, h = img.offsetHeight, d = Math.min(2, devicePixelRatio || 1); if (!w) return;
    cv.style.cssText = `position:absolute;pointer-events:none;max-width:none;left:${img.offsetLeft - w * PAD[0]}px;top:${img.offsetTop - h * PAD[1]}px;width:${w * W}px;height:${h * H}px`;
    const cw = Math.round(Math.min(w * W * d, 1600)), ch = Math.round(cw * (h * H) / (w * W)); if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; } gl.viewport(0, 0, cw, ch); };
  const program = fs => { const p = gl.createProgram();
    for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); gl.useProgram(p); return { p, u: n => gl.getUniformLocation(p, n) }; };
  const paint = () => { gl.clear(gl.COLOR_BUFFER_BIT); for (const x of [A, B]) { gl.useProgram(x.p); gl.uniform1f(x.T, T); gl.uniform1f(x.o, x === B ? Math.min(1, T / 2) : 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } };
  const tick = now => { raf = 0; if (dead) return; if (seen && !asleep && !document.hidden) raf = requestAnimationFrame(tick); const dt = now - last; if (dt < 30) return; last = now; T = (T + Math.min(dt, 60) / 1000) % 3600; paint(); };
  const wake = () => { if (A && !raf && !dead && seen && !asleep && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const pic = new Image(); pic.onerror = stop; pic.onload = () => { try {
    A = program(FS); gl.uniform4f(A.u('rect'), PAD[0] / W, PAD[1] / H, 1 / W, 1 / H); gl.uniform1i(A.u('title'), 0); gl.uniform1i(A.u('noise'), 1);
    B = program(EMBERS); gl.uniform4f(B.u('rect'), 0, 0, 1, 1); gl.uniform4f(B.u('pad'), ...PAD); for (const x of [A, B]) { x.T = x.u('T'); x.o = x.u('logo'); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const par = (k, v) => gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, pic); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D); par(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); par(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); par(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, noise()); gl.generateMipmap(gl.TEXTURE_2D); par(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); size(); paint(); img.parentNode.appendChild(cv); img.style.opacity = 0;
    new ResizeObserver(() => { if (!dead) { size(); paint(); } }).observe(img); new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; wake(); }).observe(cv);
    document.addEventListener('visibilitychange', wake); cv.addEventListener('webglcontextlost', stop); wake();
  } catch (e) { console.warn('logo animation off:', e); stop(); } };
  pic.src = opt.title;
  return { stop, sleep(on) { asleep = on; wake(); }, seek(s) { seen = false; cancelAnimationFrame(raf); raf = 0; T = s; paint(); } };
}
root.DLLogo = { VS, FS, EMBERS, PAD, noise, play };
})(window);
/* The living Breach painting (website). Shader based on the launcher's breach.js; hue, tier and the SS fire are the site's.
   DLPaint(canvas, { scene, region:[x,y,w,h], pos:[x,y] }) -> { set({power,blue,red,ss}), flare(), sleep(on), seek(t) } */
(function (root) {
'use strict';
const AS = 1672 / 941;
const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FS = `#version 300 es
precision highp float; uniform sampler2D scene, noise; uniform vec2 res, off, isz, par; uniform float T, power, blue, red, ss, flareT, flareA; out vec4 o;
const float BX = .6507, FOOT = .555;
const vec3 ROCK[7] = vec3[7](vec3(.256,.611,.036), vec3(.425,.701,.034), vec3(.4677,.659,.015), vec3(.492,.719,.015), vec3(.5365,.546,.012), vec3(.821,.656,.030), vec3(.222,.508,.015));
const vec3 CANDLE[5] = vec3[5](vec3(.2255,.842,1.), vec3(.6597,.765,.42), vec3(.6965,.785,.62), vec3(.7673,.683,.40), vec3(.7230,.6245,.26));
float n(vec2 p){ return texture(noise, p).r; }
void main(){
  vec2 s = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y), uv = (s - off) / isz; float asp = isz.x / isz.y;
  uv += par * mix(.30, 1.5, smoothstep(.48, 1., uv.y));
  vec2 fd = vec2((uv.x - BX) * asp, uv.y - FOOT + .06); float fr = length(fd), ringR = flareT * 1.1;
  float ring = flareA * exp(-pow((fr - ringR) * 13., 2.)) * smoothstep(1.3, .1, ringR);
  uv -= normalize(fd + 1e-5) * vec2(1. / asp, 1.) * ring * .022;
  float inside = smoothstep(.020 + .080 * smoothstep(.12, .44, uv.y), .014 + .056 * smoothstep(.12, .44, uv.y), abs(uv.x - BX)) * smoothstep(.590, .545, uv.y) * smoothstep(.050, .080, uv.y);
  vec2 mv = vec2(0.);
  for (int i = 0; i < 7; i++) { float f = float(i), w = smoothstep(ROCK[i].z * 1.55, ROCK[i].z * .85, length((uv - ROCK[i].xy) * vec2(asp, 1.)));
    mv += w * vec2(cos(T * .34 + f * 1.3) * .0022, sin(T * (.5 + .07 * f) + f * 2.1) * .0066); }
  mv.x += ((n(vec2(.13, uv.y * 1.6 + T * .16)) - .5) * .0085 + (n(vec2(.71, uv.y * 4.2 + T * .42)) - .5) * .0040) * inside * smoothstep(FOOT, .40, uv.y);
  vec3 col = texture(scene, uv + mv).rgb;
  float dist = length(vec2((uv.x - BX) * asp, (uv.y - FOOT) * 1.3)), warm = smoothstep(.015, .13, col.r - col.b);
  float wet = smoothstep(.24, .66, col.b) * smoothstep(.545, .60, uv.y) * (1. - warm);
  // light runs down the path, gold runs through the cracks, clouds drift
  float run = n(vec2(uv.x * 2.3 - T * .012, dist * 2.2 - T * .24)); col *= 1. + wet * (1.25 * max(run - .5, -.14) + (power - 1.) * .5);
  col *= 1. + warm * smoothstep(.55, .62, uv.y) * (-.10 + mix(1.6, .25, smoothstep(.55, .95, col.r)) * smoothstep(.50, .82, n(vec2(dist * 1.15 + T * .10, .37 + uv.x * .15))));
  col *= 1. + (n(uv * vec2(1.1, 1.8) + vec2(T * .009, 0.)) - .5) * .60 * smoothstep(.62, .25, uv.y) * (1. - inside);
  // the Breach
  float dx = (uv.x - BX) * asp, pulse = .90 + .09 * sin(T * 1.55) + .07 * sin(T * 4.1 + 1.) * sin(T * .7);
  float flow = n(vec2((uv.x - BX) * 7. + .5, uv.y * 1.25 + T * .22)) * .65 + n(vec2((uv.x - BX) * 19., uv.y * 3.1 + T * .55)) * .55;
  vec3 fire = max(col - vec3(.09, .06, .20), 0.) * inside; col += fire * (power * pulse * (.62 + .80 * flow) - 1.);
  vec3 violet = vec3(.50, .22, 1.); float up = smoothstep(.05, .22, uv.y) * smoothstep(FOOT + .10, FOOT - .04, uv.y), glow = power * pulse;
  col += violet * (exp(-abs(dx) * 8.) * .10 + exp(-abs(dx) * 34.) * .16 * (.5 + .9 * flow)) * up * glow;
  vec2 g = vec2(dx, (uv.y - FOOT - .006) * 3.2); col += violet * exp(-dot(g, g) * 26.) * .22 * glow;
  // mist over the drop
  float band = smoothstep(.48, .66, uv.y) * smoothstep(1.02, .78, uv.y);
  float f1 = n(vec2(uv.x * .85 + T * .011, uv.y * 1.7)) * n(vec2(uv.x * 1.9 - T * .008, uv.y * 3.1 + .4)), f2 = n(vec2(uv.x * .6 - T * .017, uv.y * 1.9 + .2)) * n(vec2(uv.x * 1.4 - T * .010, uv.y * 3.6));
  vec3 mist = vec3(.17, .11, .30) + violet * exp(-abs(dx) * 3.4) * .20 * glow; col = mix(col, mist, clamp(f1 * band * 1.3, 0., 1.) * .60 * (1. - wet * .6) * (1. - warm)); col += mist * f2 * smoothstep(.66, .90, uv.y) * .30;
  // tier colour: only the violet changes, candles and gold stay
  float keep = smoothstep(.015, .13, col.r - col.b);
  col = mix(col, mix(vec3(col.r * .30, col.g + col.r * .34, col.b * 1.04), col, keep), blue);
  col = mix(col, mix(vec3(col.b * 1.04, col.g * .55 + col.r * .08, col.r * .36), col, keep), red);
  // SS: red fire climbs round the purple beam and lights the land
  if (ss > .002) {
    float ax = abs(dx), h = (FOOT + .04 - uv.y) / .47, lean = (n(vec2(.3, uv.y * .8 + T * .22)) - .5) * .09 * h;
    float t1 = n(vec2((dx + lean) * 2.6 + .2, uv.y * .75 + T * .34)), t2 = n(vec2((dx + lean * 1.5) * 6.5, uv.y * 1.7 + T * .72));
    float t3 = n(vec2(dx * 13. + t2 * .35, uv.y * 3.4 + T * 1.15)), t4 = n(vec2(dx * 29. + t3 * .30, uv.y * 7.5 + T * 1.9));
    float w = mix(.205, .055, smoothstep(0., .9, h)) * (.55 + .9 * t1), edge = 1. - ax / w;
    float f = edge * 1.05 - max(h, 0.) * .50 + (t2 - .5) * 1.05 + (t3 - .5) * .75 + (t4 - .5) * .34;
    f = clamp(f, 0., 1.15) * smoothstep(-.10, .10, h) * smoothstep(1.05, .55, h) * mix(.10, 1., smoothstep(.010, .075, ax)) * smoothstep(.31, .19, ax) * ss;
    float vein = smoothstep(.30, .72, t3 * .62 + t4 * .38), heat = f * mix(.45, 1.10, vein);
    vec3 fc = mix(vec3(.34, .0, .035), vec3(.90, .045, .025), smoothstep(.06, .46, heat)); fc = mix(fc, vec3(1., .26, .05), smoothstep(.46, .82, heat)); fc = mix(fc, vec3(1., .62, .22), smoothstep(.84, 1.15, heat));
    float veil = smoothstep(.02, .62, f); col = mix(col, col * vec3(.62, .30, .45) + fc * (.85 + .25 * pulse), veil * mix(.55, .92, vein));
    float beat = .75 + .35 * n(vec2(T * .5, .2)) + .15 * sin(T * 5.) * n(vec2(T * .7, .6));
    col += vec3(1., .10, .04) * (exp(-dist * 4.2) * .20 + wet * exp(-dist * 2.) * .30) * beat * ss * (1. - inside * .6);
    col += vec3(.8, .05, .03) * exp(-ax * 5.) * smoothstep(1.35, .2, h) * step(-.2, h) * .10 * beat * ss;
  }
  for (int i = 0; i < 5; i++) { vec2 d = (uv - CANDLE[i].xy) * vec2(asp, 1.); float f = float(i), k = CANDLE[i].z, q = dot(d, d) / (k * k);
    float fl = .72 + .5 * n(vec2(T * .55 + f * .23, f * .31)) + .14 * sin(T * 11. + f * 5.) * n(vec2(T * .9, f * .17));
    col += (vec3(1., .50, .15) * exp(-q * 260.) * .19 + vec3(1., .42, .10) * exp(-sqrt(q) * 11.) * .085) * fl * k; }
  vec3 rc = mix(mix(vec3(.72, .52, 1.), vec3(.45, .70, 1.), blue), vec3(1., .35, .25), max(red, ss * .7)); col += rc * ring * .85;
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.; o = vec4(col, 1.);
}`;
const PVS = `#version 300 es
in vec4 a; uniform vec2 res, off, isz, par; uniform float T, dpr, power, blue, red, ss, flareT, flareA; out vec3 c; out float al;
const vec2 CANDLE[6] = vec2[6](vec2(.2255,.838), vec2(.2060,.858), vec2(.2380,.860), vec2(.6597,.765), vec2(.6965,.785), vec2(.7673,.683));
void main(){ float b = step(a.w, .72), life = mix(5., 12., a.y) / mix(1., 1.7, ss), t = fract(T / life + a.z), d = fract(a.w * 7.31); vec2 u;
  if (b > .5) { u.x = .6507 + (a.x - .5) * mix(.16, .24, ss) * (1. + t * .8); u.y = mix(.565, .07, t); } else u = CANDLE[int(a.x * 5.99)] + vec2((d - .5) * .05 * t, -t * mix(.06, .24, a.y));
  u.x += sin(T * mix(.4, 1.4, a.y) + a.z * 40.) * mix(.003, .012, d) * t; u += (u - vec2(.6507, .555)) * flareA * exp(-flareT * 1.8) * b * .8;
  vec2 s = off + (u - par * (1. + d)) * isz; gl_PointSize = mix(3., 10., d * d) * dpr * mix(.62, 1.25, b) * clamp(isz.y / dpr / 900., .7, 1.4);
  al = min(1., t * 7.) * min(1., (1. - t) * 3.2) * (.55 + .45 * sin(T * mix(3., 11., a.x) + a.z * 60.)) * mix(.75, .95 * min(power, 1.4), b);
  vec3 v = mix(mix(vec3(.68, .42, 1.), vec3(.40, .66, 1.), blue), vec3(1., .30, .16), max(red, ss * step(.35, d)));
  c = mix(mix(vec3(1., .50, .16), vec3(1., .78, .42), a.y), v, b); gl_Position = vec4(s.x / res.x * 2. - 1., 1. - s.y / res.y * 2., 0., 1.); }`;
const PFS = `#version 300 es
precision mediump float; in vec3 c; in float al; out vec4 o; void main(){ float r = length(gl_PointCoord - .5) * 2.; o = vec4(c * (exp(-r * r * 9.) + .22 * exp(-r * r * 2.6) * smoothstep(1., .6, r)) * al, 0.); }`;
root.DLPaint = function (cv, opt) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' }); if (!gl) return null;
  const want = { power: 1, blue: 0, red: 0, ss: 0 }, cur = { ...want }, R = opt.region, N = 96;
  let A, B, va, vb, raf = 0, last = 0, T = 0, seen = false, asleep = false, dead = false, mx = 0, my = 0, px = 0, py = 0, fl = 99, off, isz, d;
  const size = () => { const w = cv.clientWidth, h = cv.clientHeight; if (!w) return; d = Math.min(devicePixelRatio || 1, 1.25, 1600 / w);
    cv.width = Math.round(w * d); cv.height = Math.round(h * d); const pos = opt.pos(), k = Math.max(cv.width / (R[2] * AS), cv.height / R[3]) * 1.015; /* k = painting height in pixels */
    isz = [k * AS, k]; off = [-(R[0] * k * AS) + (cv.width - R[2] * k * AS) * pos[0], -(R[1] * k) + (cv.height - R[3] * k) * pos[1]]; };
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
    gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; };
  const buf = (p, name, n, data) => { const v = gl.createVertexArray(), l = gl.getAttribLocation(p, name); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0); return v; };
  const uni = ({ p, u }) => { gl.useProgram(p); gl.uniform2f(u.res, cv.width, cv.height); gl.uniform2f(u.off, ...off); gl.uniform2f(u.isz, ...isz); gl.uniform2f(u.par, px * .006 + .003 * Math.sin(T * .13), py * .005 + .0024 * Math.sin(T * .19));
    gl.uniform1f(u.T, T); for (const k in cur) gl.uniform1f(u[k], cur[k]); gl.uniform1f(u.flareT, fl); gl.uniform1f(u.flareA, fl < 2.4 ? 1 : 0); if (u.dpr) gl.uniform1f(u.dpr, d); };
  const paint = () => { if (!A || !off) return; gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.BLEND); uni(A); gl.bindVertexArray(va); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); uni(B); gl.bindVertexArray(vb); gl.drawArrays(gl.POINTS, 0, N); };
  const on = () => A && !dead && seen && !asleep && !document.hidden;
  const tick = now => { raf = 0; if (!on()) return; raf = requestAnimationFrame(tick); const ms = now - last; if (ms < 30) return; last = now; const s = Math.min(ms, 80) / 1000; T += s; fl += s;
    const e = 1 - Math.exp(-s * 4.5); for (const k in cur) cur[k] += (want[k] - cur[k]) * e; px += (mx - px) * s * 2.2; py += (my - py) * s * 2.2; paint(); };
  const wake = () => { if (!raf && on()) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const pic = new Image(); pic.onload = () => { try { A = prog(VS, FS); B = prog(PVS, PFS); va = buf(A.p, 'p', 2, [-1, -1, 3, -1, -1, 3]); let q = 1234; vb = buf(B.p, 'a', 4, Array.from({ length: N * 4 }, () => (q = (q * 48271) % 2147483647) / 2147483647));
    const par = (k, v) => gl.texParameteri(gl.TEXTURE_2D, k, v); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, pic); gl.generateMipmap(gl.TEXTURE_2D); par(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); par(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); par(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, DLLogo.noise()); gl.generateMipmap(gl.TEXTURE_2D); par(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.useProgram(A.p); gl.uniform1i(A.u.scene, 0); gl.uniform1i(A.u.noise, 1); size(); paint(); cv.classList.add('live'); wake(); } catch (e) { console.warn('painting stays still:', e); dead = true; } };
  pic.src = opt.scene;
  new ResizeObserver(() => { if (A) { size(); paint(); } }).observe(cv); new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; wake(); }).observe(cv); document.addEventListener('visibilitychange', wake);
  cv.addEventListener('webglcontextlost', () => { dead = true; cv.classList.remove('live'); });
  if (matchMedia('(pointer:fine)').matches) addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  return { set(v) { Object.assign(want, v); if (asleep) { Object.assign(cur, v); paint(); } }, flare() { fl = 0; }, sleep(x) { asleep = x; wake(); }, seek(t) { asleep = true; T = t; fl = 99; Object.assign(cur, want); size(); paint(); } };
};
})(window);
{
/* ---- background music: on by default, remembers "off", resumes position between pages ---- */
const a = document.getElementById('dl-audio'), b = document.getElementById('dl-music');
const store = (k, v) => { try { v === undefined ? 0 : localStorage.setItem(k, v); return localStorage.getItem(k); } catch (e) { return null; } };
const sget = k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } };
const sset = (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} };
let want = store('dl-music') !== 'off';
const target = 0.35;
let fadeT;
const fade = (to, done) => { clearInterval(fadeT); fadeT = setInterval(() => {
  const d = to - a.volume; if (Math.abs(d) < 0.02) { a.volume = to; clearInterval(fadeT); done && done(); return; }
  a.volume = Math.max(0, Math.min(1, a.volume + Math.sign(d) * 0.02)); }, 40); };
const ui = () => { const on = want && !a.paused; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); };
const t0 = parseFloat(sget('dl-music-t') || '0');
a.addEventListener('loadedmetadata', () => { if (t0 && t0 < a.duration) a.currentTime = t0; }, { once: true });
const start = () => { if (!want || !a.paused) return; a.volume = 0; const p = a.play();
  if (p && p.then) p.then(() => { fade(target); ui(); }).catch(() => ui()); };
const kick = e => { if (e && e.target && e.target.closest && e.target.closest('#dl-music')) return; start(); };
const evs = ['pointerdown', 'keydown', 'touchstart'];
const off = () => evs.forEach(e => removeEventListener(e, kick, true));
evs.forEach(e => addEventListener(e, kick, { capture: true, passive: true }));
a.addEventListener('playing', () => { ui(); off(); });
a.addEventListener('pause', ui);
b.addEventListener('click', e => { e.stopPropagation(); want = !(want && !a.paused);
  store('dl-music', want ? 'on' : 'off');
  if (want) { start(); } else { fade(0, () => { a.pause(); ui(); }); } ui(); });
addEventListener('pagehide', () => sset('dl-music-t', String(a.currentTime || 0)));
start(); ui();
}

/* ---- pointer: a lantern that lights the page, and a burning trail (mouse only; off with Motion or reduced motion) ---- */
{
const cv = document.getElementById('dl-trail'), root = document.documentElement;
if (!matchMedia('(pointer:fine)').matches || matchMedia('(prefers-reduced-motion:reduce)').matches) cv.remove(); else {
  root.classList.add('dl-cursor');
  const c = cv.getContext('2d'), P = [], S = [], R = []; let W, H, D, raf = 0, last = 0, x = -999, y = -999, lx = -999, ly = -999, sx = 0, sy = 0, seen = 0, warm = 0, hot = false, lit = 0, tw = 0;
  /* above pop-ups too: they live in the browser's top layer, so the canvas joins them there */
  const top = () => { if (!cv.showPopover) return; try { if (cv.matches(':popover-open')) cv.hidePopover(); cv.showPopover(); } catch (e) {} };
  if (cv.showPopover) { cv.setAttribute('popover', 'manual'); top(); new MutationObserver(m => { if (m.some(q => q.target.open)) top(); }).observe(document.body, { subtree: true, attributeFilter: ['open'] }); }
  const size = () => { D = Math.min(1.5, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * D; cv.height = H * D; }; size(); addEventListener('resize', size);
  const glow = stops => { const k = document.createElement('canvas'), n = 128; k.width = k.height = n; const g = k.getContext('2d'), q = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); stops.forEach(([o, col]) => q.addColorStop(o, col)); g.fillStyle = q; g.fillRect(0, 0, n, n); return k; };
  const LAMP = glow([[0, 'rgba(255,214,160,.30)'], [.12, 'rgba(226,170,235,.20)'], [.40, 'rgba(140,84,240,.10)'], [.72, 'rgba(110,60,210,.03)'], [1, 'rgba(90,40,190,0)']]),
    GOLD = glow([[0, 'rgba(255,206,130,.34)'], [.2, 'rgba(255,160,80,.15)'], [.55, 'rgba(190,90,200,.05)'], [1, 'rgba(120,50,190,0)']]),
    FIRE = glow([[0, 'rgba(255,236,190,.95)'], [.22, 'rgba(255,150,60,.60)'], [.55, 'rgba(230,60,50,.20)'], [1, 'rgba(160,30,80,0)']]),
    SOUL = glow([[0, 'rgba(225,190,255,.80)'], [.28, 'rgba(160,90,255,.42)'], [.65, 'rgba(100,40,220,.12)'], [1, 'rgba(80,20,190,0)']]);
  const put = (k, a, px, py, r) => { c.globalAlpha = a; c.drawImage(k, px - r, py - r, r * 2, r * 2); };
  const spark = (px, py, vx, vy, big) => { if (S.length < 150) S.push({ x: px, y: py, vx, vy, l: 1, d: .9 + Math.random() * 1.5, r: (.7 + Math.random() * 1.5) * (big ? 1.4 : 1), g: Math.random() < .62, w: Math.random() * 9 }); };
  const still = () => root.classList.contains('still');
  const wake = () => { if (!raf && !still()) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  /* surfaces that catch the light */
  const lamps = [...document.querySelectorAll('.glass:not(.mb):not(.x):not(.dl-music),.pic,.shots button')].map(el => { const g = document.createElement('span'); g.className = 'glint'; g.setAttribute('aria-hidden', 'true'); el.classList.add('lamp'); el.append(g); return el; });
  let near = 0; const shine = () => { near = 0; for (const el of lamps) { const r = el.getBoundingClientRect(), on = r.width && x > r.left - 130 && x < r.right + 130 && y > r.top - 130 && y < r.bottom + 130; el.classList.toggle('near', !!on); if (on) { el.style.setProperty('--mx', (x - r.left).toFixed(0) + 'px'); el.style.setProperty('--my', (y - r.top).toFixed(0) + 'px'); } } };
  const glance = () => { if (!near) near = requestAnimationFrame(shine); };
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; x = e.clientX; y = e.clientY; seen = performance.now(); if (lx < -900) { lx = sx = x; ly = sy = y; }
    const dx = x - lx, dy = y - ly, len = Math.hypot(dx, dy), n = Math.min(40, Math.ceil(len / 5));
    for (let i = 1; i <= n; i++) { const t = i / n; P.push({ x: lx + dx * t, y: ly + dy * t, l: 1, w: Math.random() * 9, k: Math.random() ** 2, p: Math.min(1, .35 + len / 42) }); }
    if (P.length > 260) P.splice(0, P.length - 260);
    for (let i = 0; i < len / 16; i++) if (Math.random() < .8) spark(lx + dx * Math.random(), ly + dy * Math.random(), dx * 2.2 * Math.random() + (Math.random() - .5) * 70, dy * 2.2 * Math.random() - 20 - Math.random() * 60);
    lx = x; ly = y; hot = !!(e.target.closest && e.target.closest('a,button,label,summary')); glance(); wake(); }, { passive: true });
  addEventListener('scroll', glance, { passive: true });
  document.addEventListener('pointerleave', () => { seen = 0; x = y = lx = ly = -999; lamps.forEach(el => el.classList.remove('near')); });
  addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || still()) return; R.push({ x: e.clientX, y: e.clientY, l: 1 }); for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283 + Math.random() * .2, v = 90 + Math.random() * 230; spark(e.clientX, e.clientY, Math.cos(a) * v, Math.sin(a) * v - 40, true); } wake(); }, { passive: true });
  function tick(now) { raf = 0; const s = Math.min(.05, Math.max(0, now - last) / 1000); last = now; c.setTransform(D, 0, 0, D, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, W, H); if (still()) return; c.globalCompositeOperation = 'lighter';
    const awake = seen && now - seen < 6000; lit += ((awake ? 1 : seen ? .55 : 0) - lit) * Math.min(1, s * 4); warm += ((hot ? 1 : 0) - warm) * Math.min(1, s * 7);
    if (seen) { sx += (x - sx) * Math.min(1, s * 11); sy += (y - sy) * Math.min(1, s * 11); }
    const fl = 1 + .05 * Math.sin(now / 170) + .04 * Math.sin(now / 61); if (lit > .01) { put(LAMP, lit, sx, sy, (330 + warm * 40) * fl); if (warm > .01) put(GOLD, warm * lit, sx, sy, 170 * fl); }
    /* the ribbon: violet soul-fire at the tail, embers at the tip, licking upwards as it burns out */
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.l -= s * (1.35 + p.k * .5); if (p.l <= 0) { P.splice(i, 1); continue; } const a = 1 - p.l; p.y -= s * (26 + 120 * p.k) * a;
      const q = Math.sin(now / 105 + p.w * .25 + p.y * .045) * (3 + 11 * p.k) * a, e = p.l * p.p; put(SOUL, e * .15, p.x + q, p.y, 7 + 21 * p.l);
      if (p.l > .22) { const f = (p.l - .22) / .78; put(FIRE, f * f * .30 * p.p + p.k * f * .30, p.x + q * .8, p.y, 3 + (7 + 5 * p.k) * f); } }
    if (awake && (tw += s) > .13) { tw = 0; spark(x + 4 + Math.random() * 6, y + 4 + Math.random() * 6, (Math.random() - .5) * 22, -26 - Math.random() * 34); }
    for (let i = S.length - 1; i >= 0; i--) { const p = S[i]; p.l -= s * p.d; if (p.l <= 0) { S.splice(i, 1); continue; } p.vx *= 1 - s * 2.4; p.vy = p.vy * (1 - s * 2.4) - s * 60; p.vx += Math.sin(now / 130 + p.w) * s * 60; const ox = p.x, oy = p.y; p.x += p.vx * s; p.y += p.vy * s;
      const f = p.l * (.7 + .3 * Math.sin(now / 38 + p.w * 7)); put(p.g ? FIRE : SOUL, f, p.x, p.y, p.r * 4.2); c.globalAlpha = f; c.strokeStyle = p.g ? '#ffd79a' : '#e4ccff'; c.lineWidth = p.r; c.beginPath(); c.moveTo(ox - p.vx * .022, oy - p.vy * .022); c.lineTo(p.x, p.y); c.stroke(); }
    for (let i = R.length - 1; i >= 0; i--) { const p = R[i]; p.l -= s * 2.1; if (p.l <= 0) { R.splice(i, 1); continue; } const k = 1 - p.l, r = 8 + 74 * (1 - Math.pow(p.l, 3)); put(FIRE, p.l * .55, p.x, p.y, 46 * p.l + 8); c.lineWidth = 3.4 * p.l; c.globalAlpha = p.l; c.strokeStyle = '#ffb765'; c.beginPath(); c.arc(p.x, p.y, r * .72, 0, 6.283); c.stroke(); c.strokeStyle = '#b98aff'; c.beginPath(); for (let j = 0; j < 4; j++) { const a = j * 1.5708 + k * .8; c[j ? 'lineTo' : 'moveTo'](p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); } c.closePath(); c.stroke(); }
    if (awake || P.length || S.length || R.length || Math.abs(lit - (seen ? .55 : 0)) > .02) raf = requestAnimationFrame(tick); }
  document.addEventListener('dl-motion', () => { if (still()) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); } else wake(); });
}
}

const SK = {"Blue, tier I": "Modrá, stupeň I", "Its horde never marches on a town.": "Jej horda nikdy nevytiahne na mesto.", "Blue, tier II": "Modrá, stupeň II", "Its horde never marches on a town, so you can take your time.": "Jej horda nikdy nevytiahne na mesto, takže sa nemusíš ponáhľať.", "Blue, tier III": "Modrá, stupeň III", "If nobody clears it, there is a 5% chance that its horde marches on the nearest town.": "Ak ju nikto nevyčistí, je 5 % šanca, že jej horda vytiahne na najbližšie mesto.", "Blue, tier IV": "Modrá, stupeň IV", "Red, tier V": "Červená, stupeň V", "If nobody clears it, there is a 15% chance that its horde marches on the nearest town.": "Ak ju nikto nevyčistí, je 15 % šanca, že jej horda vytiahne na najbližšie mesto.", "Purple, rank S": "Fialová, hodnosť S", "Rare. Leave it alone and there is a 50% chance that its horde marches on the nearest town.": "Vzácna. Ak ju necháš tak, je 50 % šanca, že jej horda vytiahne na najbližšie mesto.", "Purple wrapped in red fire, rank SS": "Fialová v červenom ohni, hodnosť SS", "The rarest. Leave it alone and there is a 90% chance that its horde marches on the nearest town.": "Najvzácnejšia. Ak ju necháš tak, je 90 % šanca, že jej horda vytiahne na najbližšie mesto."};

/* ---- v6: bar, language, pop-ups, Breach picker, living painting ---- */
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

const movers = [], still = () => document.documentElement.classList.contains('still');

/* bar */
const bar = $('.bar'), hero = $('.hero'), mb = $('.bar .mb');
const shut = () => { bar.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); };
mb.addEventListener('click', () => mb.setAttribute('aria-expanded', String(bar.classList.toggle('open'))));
$$('.bar nav a').forEach(a => a.addEventListener('click', shut));
if (hero) new IntersectionObserver(e => { const out = !e[0].isIntersecting; bar.classList.toggle('on', out); if (!out) shut(); }, { rootMargin: '-90px 0px 0px' }).observe(hero);

/* language: both texts are in the page, css shows one; the choice is kept for every page */
const root = document.documentElement, titleEn = document.title;
const lang = l => { root.classList.toggle('sk', l === 'sk'); root.lang = l; document.title = l === 'sk' ? root.dataset.skTitle : titleEn;
  for (const k of ['alt', 'aria-label', 'title']) $$(`[data-sk-${k}]`).forEach(el => { if (!el.hasAttribute(`data-en-${k}`)) el.setAttribute(`data-en-${k}`, el.getAttribute(k)); el.setAttribute(k, el.getAttribute(`data-${l}-${k}`)); });
  $$('[data-l]').forEach(b => { const on = b.dataset.l === l; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); };
lang(root.classList.contains('sk') ? 'sk' : 'en');
$$('[data-l]').forEach(b => b.addEventListener('click', () => { if (b.dataset.l === root.lang) return; lang(b.dataset.l); try { localStorage.setItem('dl.lang', b.dataset.l); } catch (e) {}
  if (/[?&]lang=/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash); document.dispatchEvent(new Event('dl-lang')); }));

/* pop-ups: native dialogs, so Esc and focus work by themselves */
$$('dialog').forEach(d => { d.addEventListener('click', e => { if (e.target === d || e.target.closest('.x')) d.close(); }); });
const pnm = $('#pnm');
if (pnm) {
  const open = () => { if (pnm.open) return; pnm.showModal(); $('.paper', pnm).scrollTop = 0; if (location.hash !== '#patchnotes') history.replaceState(null, '', '#patchnotes'); };
  $$('[data-pn]').forEach(a => a.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); shut(); open(); }));
  pnm.addEventListener('close', () => { if (location.hash === '#patchnotes') history.replaceState(null, '', location.pathname + location.search); });
  $$('.pn-toc a', pnm).forEach(a => a.addEventListener('click', e => { const t = document.getElementById(a.getAttribute('href').slice(1)); if (t) { e.preventDefault(); t.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); } }));
  if (location.hash === '#patchnotes') open();
}
const lb = $('#lb');
$$('.shots button').forEach(b => b.addEventListener('click', () => { const i = $('img', lb), s = $('img', b); i.src = b.dataset.full; i.alt = s.alt; $('p', lb).innerHTML = b.parentNode.querySelector('figcaption').innerHTML; lb.showModal(); }));

/* Breach picker */
const br = $('.breach');
if (br) {
  const T = { I: ['blue', 'Blue, tier I', 'Its horde never marches on a town.'], II: ['blue', 'Blue, tier II', 'Its horde never marches on a town, so you can take your time.'],
    III: ['blue', 'Blue, tier III', 'If nobody clears it, there is a 5% chance that its horde marches on the nearest town.'],
    IV: ['blue', 'Blue, tier IV', 'If nobody clears it, there is a 5% chance that its horde marches on the nearest town.'],
    V: ['red', 'Red, tier V', 'If nobody clears it, there is a 15% chance that its horde marches on the nearest town.'],
    S: ['purple', 'Purple, rank S', 'Rare. Leave it alone and there is a 50% chance that its horde marches on the nearest town.'],
    SS: ['ss', 'Purple wrapped in red fire, rank SS', 'The rarest. Leave it alone and there is a 90% chance that its horde marches on the nearest town.'] };
  const two = t => `<l-en lang="en">${t}</l-en><l-sk lang="sk">${SK[t]}</l-sk>`;
  const LOOK = { I: [.72, 1, 0, 0], II: [.86, 1, 0, 0], III: [1, 1, 0, 0], IV: [1.15, 1, 0, 0], V: [1.2, 0, 1, 0], S: [1.3, 0, 0, 0], SS: [1.45, 0, 0, 1] };
  const art = window.DLPaint && DLPaint($('.art canvas', br), { scene: 'img/path.webp', region: [.4187, .0213, .5024, .7864], pos: () => [.5, innerWidth <= 860 ? .35 : .5] });
  const look = t => { const [power, blue, red, ss] = LOOK[t]; art && art.set({ power, blue, red, ss }); }; look('I'); if (art) movers.push(art);
  $$('input', br).forEach(i => i.addEventListener('change', () => { const t = T[i.value]; br.dataset.c = t[0]; $('.tier-out b', br).innerHTML = two(t[1]); $('.tier-out p', br).innerHTML = two(t[2]); look(i.value); if (art && !still()) art.flare(); }));
}

/* painting and logo at the top */
if (hero) {
  const cv = $('.stage canvas'), op = () => { const p = getComputedStyle($('.stage img')).objectPosition.split(' ').map(parseFloat); return [p[0] / 100, p[1] / 100]; };
  movers.push(window.DLPaint && DLPaint(cv, { scene: 'img/path.webp', region: [0, 0, 1, 1], pos: op }), window.DLLogo && DLLogo.play($('.dl-logo img'), { title: 'img/dl_logo_anim.webp' }));
}

/* scroll: titles form out of smoke, pictures grow out of shards, rows slide in, the hero dives into the Breach */
if (!calm) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); root.classList.add('moves');
  svg.setAttribute('aria-hidden', 'true'); svg.style.cssText = 'position:absolute;width:0;height:0'; document.body.append(svg);
  const items = []; const add = (el, kind, span) => items.push({ el, kind, span, v: -1, o: -1, t: 0, u: 0 });
  $$('.home main h2, .home .say, body:not(.home) .paper h1').forEach((el, i) => { el.classList.add('forge');
    svg.insertAdjacentHTML('beforeend', `<filter id="fg${i}" x="-15%" y="-60%" width="130%" height="220%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".014 .05" numOctaves="2" seed="${i + 3}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="0"/></filter>`);
    const f = svg.lastElementChild; add(el, 'forge', .30); Object.assign(items[items.length - 1], { id: `fg${i}`, disp: f.children[1], blur: f.children[2] }); });
  $$('.home h3').forEach(el => { if (!el.closest('.region,.news,.sheet')) add(el, 'soft', .22); });
  $$('.pic, .shots button').forEach(el => add(el, 'shard', .42));
  $$('.areas, .sheet dl, .status ul, .home .news, .join ol').forEach(el => { [...el.children].forEach((c, i) => { c.classList.add('row'); c.style.setProperty('--i', i); }); add(el, 'rows', .40); });
  $$('.feats p, .sec-head p, #about p, .tiers').forEach(el => add(el, 'soft', .22));
  const col = $('.menu .col'), stage = $('.stage'), logo = $('.dl-logo'), t0 = performance.now(); let raf = 0, quiet = 0, dive = 0;
  const place = () => { const H = innerHeight; for (const it of items) { const r = it.el.getBoundingClientRect(); if (it.el.closest('.hero')) { it.t = Math.min(1, (performance.now() - t0) / 1500); it.u = Math.min(1, Math.max(0, scrollY / (H * .5))); continue; }
      const maxed = scrollY + H >= root.scrollHeight - 4; it.t = maxed ? 1 : Math.max(0, Math.min(1, (H * .97 - r.top) / (H * it.span))); it.u = it.kind === 'forge' ? Math.max(0, Math.min(1, (80 - r.top) / 80)) : 0; it.p = (r.top + r.height) / (H + r.height); it.near = r.bottom > -200 && r.top < H + 200; } };
  const step = () => { raf = 0; if (still()) return settle(); place(); let moving = performance.now() - t0 < 1700;
    for (const it of items) { const v = it.v < 0 ? it.t : it.v + (it.t - it.v) * .16, o = it.o < 0 ? it.u : it.o + (it.u - it.o) * .2; const nv = Math.abs(it.t - v) < .004 ? it.t : v, no = Math.abs(it.u - o) < .004 ? it.u : o; if (nv !== it.t || no !== it.u) moving = true;
      if (it.near !== false && it.p !== undefined && it.kind === 'shard') it.el.style.setProperty('--p', it.p.toFixed(3));
      if (nv === it.v && no === it.o) continue; it.v = nv; it.o = no; const e = 1 - Math.pow(1 - nv, 2.2);
      it.el.style.setProperty('--in', e.toFixed(3));
      if (it.disp) { const m = Math.max(1 - e, no * .9); it.el.style.setProperty('--gone', m.toFixed(3)); it.disp.setAttribute('scale', (m * 130).toFixed(1)); it.blur.setAttribute('stdDeviation', (m * 5).toFixed(2)); it.el.style.filter = m > .004 ? `url(#${it.id})` : ''; } }
    if (hero) { const s = Math.min(1, scrollY / innerHeight); dive += (s - dive) * .2; if (Math.abs(s - dive) > .002) moving = true; else dive = s;
      stage.style.transform = `scale(${(1.02 + dive * dive * .9).toFixed(4)})`; col.style.transform = `translateY(${(dive * 90).toFixed(1)}px)`; col.style.opacity = logo.style.opacity = (1 - Math.max(0, dive - .25) * 1.9).toFixed(3); }
    quiet = moving ? 0 : quiet + 1; if (quiet < 3) go(); };
  const go = () => { if (!raf) raf = requestAnimationFrame(step); };
  const settle = () => { for (const it of items) { it.v = 1; it.o = 0; it.el.style.setProperty('--in', 1); it.el.style.setProperty('--gone', 0); it.el.style.filter = ''; } if (hero) { stage.style.transform = col.style.transform = col.style.opacity = logo.style.opacity = ''; } };
  addEventListener('scroll', go, { passive: true }); addEventListener('resize', go); $$('details').forEach(d => d.addEventListener('toggle', go)); go(); document.addEventListener('dl-motion', () => { if (still()) settle(); else go(); });
  /* a new language melts into place too */
  document.addEventListener('dl-lang', () => { if (still()) return; for (const it of items) if (it.disp && it.near !== false) it.v = 0; quiet = 0; go(); });

  /* the hero sheet counts up once */
  const sheet = $('.sheet'); if (sheet) new IntersectionObserver((e, ob) => { if (!e[0].isIntersecting || still()) return; ob.disconnect();
    $$('dd', sheet).forEach(d => { const m = d.textContent.match(/^(\d+)(\+?)$/); if (!m || +m[1] < 5) return; const a = performance.now(); (function f(now) { const k = Math.min(1, Math.max(0, now - a) / 1500), q = 1 - Math.pow(1 - k, 3); d.textContent = Math.round(m[1] * q) + m[2]; if (k < 1) requestAnimationFrame(f); })(a); }); }, { threshold: .4 }).observe(sheet);

  /* embers and violet motes drift behind the whole page */
  const air = document.createElement('canvas'), c = air.getContext('2d'); air.id = 'air'; air.setAttribute('aria-hidden', 'true'); document.body.prepend(air);
  const dot = (r, g, b) => { const k = document.createElement('canvas'); k.width = k.height = 32; const x = k.getContext('2d'), q = x.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, `rgba(${r},${g},${b},1)`); q.addColorStop(.25, `rgba(${r},${g},${b},.45)`); q.addColorStop(1, `rgba(${r},${g},${b},0)`); x.fillStyle = q; x.fillRect(0, 0, 32, 32); return k; };
  const dots = [dot(176, 130, 255), dot(255, 160, 80)], M = Array.from({ length: innerWidth < 700 ? 26 : 54 }, () => ({ x: Math.random(), y: Math.random(), z: .3 + Math.random() * .7, s: Math.random() * 9, k: Math.random() < .3 ? 1 : 0 }));
  let ar = 0, al = 0, sy = scrollY; const fit = () => { air.width = innerWidth; air.height = innerHeight; }; fit(); addEventListener('resize', fit);
  const drift = now => { ar = still() || document.hidden ? 0 : requestAnimationFrame(drift); if (now - al < 32) return; const dt = Math.min(now - al, 60) / 1000; al = now; const ds = (scrollY - sy) / innerHeight; sy = scrollY; c.clearRect(0, 0, air.width, air.height);
    for (const m of M) { m.y -= dt * .022 * m.z + ds * .35 * m.z; m.x += Math.sin(now / 2600 + m.s) * .00022; m.y = ((m.y % 1.1) + 1.1) % 1.1; const r = 5 + 9 * m.z * m.z; c.globalAlpha = (.30 + .30 * Math.sin(now / 900 + m.s * 3)) * m.z; c.drawImage(dots[m.k], m.x * air.width - r, (m.y - .05) * air.height - r, r * 2, r * 2); } };
  const blow = () => { if (!ar && !still() && !document.hidden) ar = requestAnimationFrame(drift); }; blow(); document.addEventListener('visibilitychange', blow); document.addEventListener('dl-motion', blow);
}

/* one switch for all movement */
{
  const b = $('#dl-motion'), set = on => { document.documentElement.classList.toggle('still', !on); b.setAttribute('aria-pressed', String(on)); movers.forEach(m => m && m.sleep(!on)); document.dispatchEvent(new Event('dl-motion')); };
  if (calm) b.remove(); else { let s = null; try { s = localStorage.getItem('dl-motion'); } catch (e) {} if (s === 'off') set(false);
    b.addEventListener('click', () => { const on = still(); set(on); try { localStorage.setItem('dl-motion', on ? 'on' : 'off'); } catch (e) {} }); }
}
}
{
/* the site's own music is silent while the trailer plays, and comes back after it */
const v = document.querySelector('video.trailer'), m = document.getElementById('dl-audio');
if (v && m) { let back = false;
  const hush = () => { if (!m.paused) { back = true; m.pause(); } };
  v.addEventListener('play', hush);
  m.addEventListener('playing', () => { if (!v.paused && !v.ended) hush(); });
  const on = () => { if (back && !v.seeking) { back = false; m.play().catch(() => {}); } };
  v.addEventListener('pause', on); v.addEventListener('ended', on); }
}

/* ---- live: is the beta server open, and how far is the big patch. Both come from Whitie's own small Cloudflare pages. ---- */
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sk = () => document.documentElement.classList.contains('sk'), t = (en, slovak) => sk() ? slovak : en;
const get = url => fetch(url, { signal: AbortSignal.timeout(12000) }).then(r => { if (!r.ok) throw 0; return r.json(); });
const put = (e, text) => { if (e.textContent !== text) e.textContent = text; };
const make = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };

/* beta server */
const pills = $$('.srv');
let server = null;
const drawServer = () => pills.forEach(p => {
  p.dataset.s = !server ? '' : server.open ? 'open' : 'closed';
  put($('b', p), !server ? t('Beta server', 'Beta server') : server.open ? t('Beta server is open', 'Beta server je otvorený') : t('Beta server is closed', 'Beta server je zatvorený'));
  const n = server?.players || 0;
  put($('span', p), !server ? t('Its status can’t be loaded right now', 'Stav sa práve nedá načítať') : t(n + (n === 1 ? ' player' : ' players') + ' online right now', 'Práve online: ' + n + (n === 1 ? ' hráč' : n > 1 && n < 5 ? ' hráči' : ' hráčov')));
  p.hidden = false;
});
const askServer = async () => { if (document.hidden) return; try { server = await get('https://dl-status.finol258.workers.dev/api/public'); } catch (e) { server = null; } drawServer(); };
if (pills.length) { askServer(); setInterval(askServer, 45000); }

/* the big patch: the plan (what each bar means) is the same file that the private build page uses */
const box = $('#progress');
if (!box && location.hash === '#progress') location.replace('progress.html');   // links from before it had its own page
if (box) {
  let plan = null, data = null, skew = 0, near = false, busy = false, failed = false;
  const tr = s => sk() ? plan.slovak(s) : s, pct = p => Math.floor(100 * p) + '%';
  const clock = ms => new Date(ms).toLocaleString(sk() ? 'sk-SK' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const span = ms => { const m = Math.max(1, Math.round(ms / 6e4)), h = Math.floor(m / 60); return h ? h + ' h ' + m % 60 + ' min' : m + ' min'; };
  const fill = (b, p, s) => { b.classList.remove('run', 'done', 'look', 'part', 'wait'); if (s) b.classList.add(s); b.firstElementChild.style.width = 100 * p + '%'; };
  const bar = () => make('div', 'pbar', make('b'));
  const rows = (el, list, build, each) => { if (el.children.length !== list.length) el.replaceChildren(...list.map(build)); list.forEach((x, i) => each(el.children[i], x)); };
  const state = s => s === 'done' ? t('Done', 'Hotové') : s === 'look' ? t('Being fixed', 'Opravuje sa') : null;
  const draw = () => {
    const live = $('.prog-live', box);
    if (!plan || !data?.now) { if (failed) put(live, t('The live numbers can’t be loaded right now. This page keeps trying.', 'Živé čísla sa práve nedajú načítať. Stránka to skúša znova.')); return; }
    const now = Date.now() + skew, age = now - data.at, fresh = age < 18e4, w = plan.work(data.now, fresh ? now : data.at), total = Math.floor(w.total);
    live.dataset.s = fresh ? 'on' : '';
    put(live, fresh ? t('Live, straight from the PC that builds the game', 'Naživo, priamo z počítača, ktorý hru zostavuje') : t('Nothing new for ' + span(age) + '. These are the last numbers', 'Už ' + span(age) + ' nič nové. Toto sú posledné čísla'));
    put($('.prog-pct', box), total + '%');
    const all = $('.prog-all', box), run = w.steps.filter(s => s.s === 'run' && s.log).at(-1), open = w.stages.find(s => s.s === 'wait' || s.s === 'part'), broken = w.steps.filter(s => s.s === 'look');
    fill(all, w.total / 100, run && fresh ? 'run' : ''); all.setAttribute('aria-valuenow', total);
    put($('.prog-now', box), run ? t('Right now: ', 'Práve teraz: ') + [tr(run.say || run.n), run.note && tr(run.note)].filter(Boolean).join(', ') : broken.length ? t('Being fixed: ', 'Opravuje sa: ') + broken.map(s => tr(s.n)).join(', ') : open ? t('Next: ', 'Nasleduje: ') + tr(open.n) : t('Everything is built', 'Všetko je zostavené'));
    rows($('.prog-stages', box), w.stages, () => make('li', '', make('h3'), bar(), make('span', 'n'), make('ul')), (li, s) => {
      li.className = s.s; const [h, b, n, ul] = li.children;
      put(h, tr(s.n)); fill(b, s.p, s.s); put(n, s.s === 'done' ? t('Done', 'Hotové') : s.gate ? '' : pct(s.p));
      const parts = s.fixed || s.gate ? [['', tr(s.fixed || s.pub || s.gate)]] : s.steps.map(x => [x.s, tr(x.n) + (x.s === 'look' ? ', ' + state('look').toLowerCase() : x.note && (x.s === 'run' || x.s === 'part') ? ', ' + tr(x.note) : '')]);
      rows(ul, parts, () => make('li'), (e, [c, text]) => { e.className = c; put(e, text); });
    });
    put($('.prog-count', box), t(w.feats.filter(f => f.s === 'done').length + ' of ' + w.feats.length + ' are built and tested. A bar is full once the part is in the game and every automatic test has passed.',
      'Zostavených a otestovaných je ' + w.feats.filter(f => f.s === 'done').length + ' z ' + w.feats.length + '. Pásik je plný, keď je časť v hre a prešli všetky automatické testy.'));
    rows($('.prog-feats', box), w.feats, () => make('div', '', make('h3'), make('span', 'n'), bar(), make('p')), (e, f) => {
      e.className = f.s; const [h, n, b, p] = e.children; put(h, tr(f.n)); put(n, f.s === 'done' ? t('Done', 'Hotové') : pct(f.p)); fill(b, f.p, f.s); put(p, tr(f.what) + (f.s === 'done' ? '' : '. ' + tr(f.note)[0].toUpperCase() + tr(f.note).slice(1)));
    });
    rows($('.prog-worlds', box), plan.WORLDS, () => make('div', '', make('h3'), make('p'), make('p')), (e, [n, boss, enemy]) => { const [h, a, b] = e.children; put(h, n); put(a, tr(boss)); put(b, t('Enemy: ', 'Nepriateľ: ') + enemy); });
    rows($('.prog-log', box), plan.happened(w, data.now).slice(0, 20), () => make('li', '', make('span', 'when'), make('div')), (e, [ms, kind, what]) => { put(e.children[0], clock(ms));
      put(e.children[1], kind === 'tests' ? t(what[0] + ' of ' + what[1] + ' automatic tests passed', 'Prešlo ' + what[0] + ' z ' + what[1] + ' automatických testov') : kind === 'done' ? t('Finished: ', 'Hotové: ') + tr(what) : t('New work on: ', 'Nová práca: ') + tr(what)); });
    box.classList.add('ready');
  };
  const load = async () => {
    if (!near || busy || document.hidden) return; busy = true;
    try { plan ||= await import('https://dl-build.finol258.workers.dev/plan.js'); data = await get('https://dl-build.finol258.workers.dev/api/public'); skew = data.time - Date.now(); failed = false; } catch (e) { failed = true; }
    busy = false; draw();
  };
  new IntersectionObserver(e => { near = e[0].isIntersecting; load(); }, { rootMargin: '900px' }).observe(box);
  setInterval(load, 20000); document.addEventListener('visibilitychange', load); document.addEventListener('dl-lang', draw);
}
document.addEventListener('visibilitychange', askServer); document.addEventListener('dl-lang', () => { if (pills.length && !pills[0].hidden) drawServer(); });
}
