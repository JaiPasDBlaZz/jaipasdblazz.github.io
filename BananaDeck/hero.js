// Hero: the author's desk scene (glTF from Blender), drawn behind the headline.
// The whole hero takes the color of the mode, like the deck, and shapes and bananas can be
// dropped into the scene.
// Blender's window and the deck play a short story; the keys also answer to a click.
(() => {
  const THREE = window.THREE;
  const host = document.getElementById('scene'), stage = document.getElementById('stage');
  const caption = document.getElementById('caption'), toggle = document.getElementById('demo-toggle');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const say = (text, name) => I18N.put(caption, '', text, name);
  const fail = () => { stage.classList.add('failed'); say('Change mode in Blender, and the keys change with you.'); };

  const SEL = '#FF8A3D', hero = document.querySelector('.hero');
  const GROUND = { OBJECT: '#FFC145', EDIT: '#7CCBFF', SCULPT: '#FF8A70', SHADER: '#8EE08A' };
  const PAINT = ['#FFC145', '#FF8A70', '#8EE08A', '#B9A2FF', '#7CCBFF', '#FFFFFF', '#FF6FA5'];
  const O = '#F08A66', B = '#8AB6F7', G = '#C9CCD3', X = '#F26B6B';

  // ---------- Pages (15 keys): [label, icon, color, action] ----------
  const modes = [['Undo', 'undo', G], ['Object', 'cube', '#F2A65A', 'mode:OBJECT'], ['Edit', 'vert', '#7FD3F2', 'mode:EDIT'], ['Sculpt', 'clay', O, 'mode:SCULPT'], ['Save', 'save', G]];
  const page = (rows) => [['', '', G, 'toggle'], ...rows, ...modes].map(([l, icon, c, a]) => ({ l, icon, c, a: a || '' }));
  const PAGES = {
    OBJECT: page([['Move', 'move', B], ['Rotate', 'rotate', B], ['Scale', 'scale', B], ['Add', 'add', B, 'add'], ['Duplicate', 'dup', B], ['X-Ray', 'xray', B], ['Frame', 'frame', B], ['Maximize', 'full', B], ['Delete', 'del', G]]),
    EDIT: page([['Extrude', 'extrude', B], ['Inset', 'inset', B], ['Bevel', 'bevel', B], ['Loop Cut', 'loopcut', B], ['Knife', 'knife', B], ['Merge', 'merge', B], ['Edge', 'edge', B], ['Face', 'face', B], ['Delete', 'del', G]]),
    SCULPT: page([['Draw', 'draw', O, 'brush:Draw'], ['Clay Strips', 'clay', O, 'brush:Clay Strips'], ['Grab', 'grab', O, 'brush:Grab'], ['Smooth', 'smooth', O, 'brush:Smooth'], ['Size', '', B, 'val:50 px'], ['Strength', '', B, 'val:0.50'], ['Mask', 'mask', O, 'brush:Mask'], ['Inflate', 'inflate', O, 'brush:Inflate'], ['Pinch', 'pinch', O, 'brush:Pinch']]),
    SHADER: page([['Add', 'add', G], ['Link', 'node', G], ['Group', 'ngroup', G], ['Frame', 'nframe', G], ['Duplicate', 'dup', G], ['Mute', 'mute', G], ['Dissolve', 'dissolve', G], ['View all', 'frameall', G], ['Delete', 'del', G]]),
  };
  const MODE = { OBJECT: ['Object', '#F2A65A'], EDIT: ['Edit', '#7FD3F2'], SCULPT: ['Sculpt', O] };
  const S = { mode: 'OBJECT', hover: 'V3D', brush: 'Draw', stroke: 0, cx: 640, cy: 230 };

  function start() {
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    const coarse = matchMedia('(pointer: coarse)').matches;
    let sharpness = Math.min(2, devicePixelRatio || 1);
    renderer.setPixelRatio(sharpness);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.debug.checkShaderErrors = false; // the check makes the page wait for the graphics card
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    const canvas = renderer.domElement; host.appendChild(canvas);
    const scene = new THREE.Scene(); const ground = new THREE.Color(GROUND.OBJECT), goal = ground.clone();
    scene.background = ground; scene.fog = new THREE.Fog(0, 7.5, 15); scene.fog.color = ground;
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    const FONT = 'Inter, system-ui, sans-serif';
    const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };

    // ---------- Floor: Blender's grid ----------
    const FLOOR = -0.75;
    const lines = (points, color) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.5 })); scene.add(l); return l; };
    const grid = [];
    // short segments: a line that runs behind the camera is not drawn everywhere
    const cut = (f) => { const out = []; for (let t = -14; t < 14; t++) out.push(...f(t), ...f(t + 1)); return out; };
    for (let i = -28; i <= 28; i++) if (i) grid.push(...cut((t) => [t, FLOOR, i / 2]), ...cut((t) => [i / 2, FLOOR, t]));
    lines(grid, 0xffffff);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.2 }));
    shade.rotation.x = -Math.PI / 2; shade.position.y = FLOOR - 0.005; shade.receiveShadow = true; scene.add(shade);

    // Studio light: neutral, so the models read as clay renders.
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb9a6b4, 1.75));
    const lamp = new THREE.DirectionalLight(0xfff4e8, 2.1);
    lamp.position.set(5, 7, 3.5); lamp.target.position.set(0, 0.4, 0);
    lamp.castShadow = true; lamp.shadow.mapSize.setScalar(coarse ? 1024 : 2048); lamp.shadow.radius = 6; lamp.shadow.bias = -0.0005; lamp.shadow.normalBias = 0.02;
    Object.assign(lamp.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 24 });
    scene.add(lamp, lamp.target);

    // ---------- Blender's window ----------
    const SW = 1024, SH = 640, sc = document.createElement('canvas'); sc.width = 1280; sc.height = 800;
    const sx = sc.getContext('2d');
    const screenTex = new THREE.CanvasTexture(sc); screenTex.colorSpace = THREE.SRGBColorSpace; screenTex.anisotropy = 8;
    const strokePt = (p) => [450 + p * 130, 200 + Math.sin(p * Math.PI * 1.6) * 34 + p * 20];
    // Drawn again, and sent to the graphics card, only when something on it changed.
    let drawn = '';
    function drawScreen(force) {
      const state = [S.mode, S.hover, S.brush, S.stroke.toFixed(3), S.cx.toFixed(1), S.cy.toFixed(1)].join();
      if (state === drawn && !force) return;
      drawn = state;
      const ctx = sx;
      // margin: the window is drawn inside the rounded screen
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#1d1d1d'; ctx.fillRect(0, 0, sc.width, sc.height);
      ctx.setTransform(1.116, 0, 0, 1.078, 68.6, 55);
      ctx.fillStyle = '#c8c8c8'; ctx.font = '500 19px ' + FONT;
      ['File', 'Edit', 'Render', 'Window', 'Help'].reduce((x, t) => { ctx.fillText(t, x, 24); return x + ctx.measureText(t).width + 24; }, 18);
      const vy = 36, vh = 364;
      rr(ctx, 4, vy, SW - 8, vh, 10); ctx.fillStyle = '#3b3b3b'; ctx.fill();
      ctx.save(); rr(ctx, 4, vy, SW - 8, vh, 10); ctx.clip();
      ctx.strokeStyle = '#494949'; ctx.lineWidth = 1.5;
      for (let i = -14; i <= 14; i++) { ctx.beginPath(); ctx.moveTo(512 + i * 40, 190); ctx.lineTo(512 + i * 150, 420); ctx.stroke(); }
      for (let j = 0; j < 7; j++) { const y = 190 + 215 * Math.pow(j / 6, 1.7); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(SW, y); ctx.stroke(); }
      // clay ball
      const cx = 512, cy = 224, R = 122, g = ctx.createRadialGradient(cx - 42, cy - 52, 8, cx, cy, R * 1.05);
      const ramp = { SCULPT: ['#f3d3ba', '#c08b6c', '#4b3128'], WEIGHT: ['#5aa0ff', '#2a49c8', '#141c5a'] }[S.mode] || ['#e2e2e2', '#9a9a9a', '#444'];
      ramp.forEach((c, i) => g.addColorStop([0, 0.6, 1][i], c));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
      if (S.mode === 'OBJECT') { ctx.strokeStyle = SEL; ctx.lineWidth = 4; ctx.stroke(); }
      if (S.mode === 'EDIT') {
        ctx.strokeStyle = 'rgba(20,20,20,.75)'; ctx.lineWidth = 1.5;
        for (let k = 0; k <= 3; k++) for (const [a, b] of [[R, k * R / 3.2 + 1], [k * R / 3.2 + 1, R]]) { ctx.beginPath(); ctx.ellipse(cx, cy, a, b, 0, 0, 7); ctx.stroke(); }
        ctx.fillStyle = SEL; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.arc(cx + k * 38, cy - 38, 5, 0, 7); ctx.fill(); }
      }
      if (S.stroke > 0) {
        ctx.lineCap = ctx.lineJoin = 'round';
        for (const [w, col, dy] of [[24, 'rgba(90,50,35,.5)', 3], [15, '#f8dfcd', 0]]) {
          ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
          for (let i = 0; i <= 40; i++) { const [x, y] = strokePt((i / 40) * S.stroke); i ? ctx.lineTo(x, y + dy) : ctx.moveTo(x, y + dy); }
          ctx.stroke();
        }
      }
      if (S.mode === 'SCULPT' && S.hover === 'V3D') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(S.cx, S.cy, 28, 0, 7); ctx.stroke(); }
      ctx.fillStyle = '#303030'; ctx.fillRect(4, vy, SW - 8, 40);
      rr(ctx, 14, vy + 6, 186, 28, 6); ctx.fillStyle = '#545454'; ctx.fill();
      ctx.fillStyle = MODE[S.mode][1]; ctx.beginPath(); ctx.arc(31, vy + 20, 7, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '600 19px ' + FONT; ctx.fillText(MODE[S.mode][0] + ' Mode', 48, vy + 27);
      if (S.mode === 'SCULPT') { ctx.fillStyle = '#d8d8d8'; ctx.font = '500 19px ' + FONT; ctx.fillText('Brush: ' + S.brush, 220, vy + 27); }
      ctx.restore();
      // shader editor
      const ny = 404; rr(ctx, 4, ny, SW - 8, SH - ny - 4, 10); ctx.fillStyle = '#262626'; ctx.fill();
      ctx.fillStyle = '#b4b4b4'; ctx.font = '500 19px ' + FONT; ctx.fillText('Shader Editor', 20, ny + 30);
      const node = (x, y, w, h, title, col) => { rr(ctx, x, y, w, h, 9); ctx.fillStyle = '#3d3d3d'; ctx.fill(); rr(ctx, x, y, w, 32, 9); ctx.fillStyle = col; ctx.fill(); ctx.fillRect(x, y + 20, w, 12); ctx.fillStyle = '#f4f4f4'; ctx.font = '600 17px ' + FONT; ctx.fillText(title, x + 12, y + 22); };
      const link = (x1, y1, x2, y2) => { ctx.strokeStyle = '#c7c729'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.bezierCurveTo(x1 + 60, y1, x2 - 60, y2, x2, y2); ctx.stroke(); };
      link(330, 520, 430, 530); link(620, 530, 730, 510);
      node(160, 462, 170, 130, 'Image Texture', '#79461d'); node(430, 450, 190, 160, 'Principled BSDF', '#2b652b'); node(730, 468, 180, 100, 'Material Output', '#4c2431');
      // the editor under the mouse
      ctx.strokeStyle = SEL; ctx.lineWidth = 4;
      if (S.hover === 'V3D') rr(ctx, 6, vy + 2, SW - 12, vh - 4, 9); else rr(ctx, 6, ny + 2, SW - 12, SH - ny - 8, 9);
      ctx.stroke();
      if (!(S.mode === 'SCULPT' && S.hover === 'V3D')) {
        ctx.save(); ctx.translate(S.cx, S.cy); ctx.scale(1.35, 1.35); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5;
        ctx.beginPath(); [[0, 0], [0, 24], [6, 18], [11, 28], [15, 26], [10, 16], [18, 16]].forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      }
      screenTex.needsUpdate = true;
    }

    // ---------- Keys of the deck ----------
    const deck = new THREE.Group(), KS = 0.66, GAP = 0.11, COLS = 5, ROWS = 3;
    const DW = COLS * KS + (COLS - 1) * GAP + 0.34, DH = ROWS * KS + (ROWS - 1) * GAP + 0.34;
    function box(w, h, d, r) {
      const s = new THREE.Shape(), a = -w / 2, b = w / 2, e = -h / 2, f = h / 2;
      s.moveTo(a + r, e); s.lineTo(b - r, e); s.quadraticCurveTo(b, e, b, e + r); s.lineTo(b, f - r); s.quadraticCurveTo(b, f, b - r, f); s.lineTo(a + r, f); s.quadraticCurveTo(a, f, a, f - r); s.lineTo(a, e + r); s.quadraticCurveTo(a, e, a + r, e);
      const bevel = Math.min(d / 3, r * 0.6), g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 8 });
      g.center();
      const p = g.attributes.position, uv = g.attributes.uv, box = new THREE.Box3().setFromBufferAttribute(p), size = box.max.x - box.min.x;
      for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - box.min.x) / size, (p.getY(i) - box.min.y) / size);
      return g;
    }
    const keyGeo = box(KS, KS, 0.1, 0.13), side = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.9 });
    const keys = Array.from({ length: COLS * ROWS }, (_, i) => {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      const face = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 1, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1 });
      const m = new THREE.Mesh(keyGeo, [face, side]), col = i % COLS, row = Math.floor(i / COLS);
      m.position.set(-DW / 2 + 0.17 + KS / 2 + col * (KS + GAP), DH / 2 - 0.17 - KS / 2 - row * (KS + GAP), 0.06);
      m.userData = { i, col, row, c, tex, face, page: 'OBJECT', next: null, flipT: -1, pressT: -10 };
      deck.add(m); return m;
    });
    const icons = {}; const iconPath = (name) => (icons[name] ||= new Path2D(window.ICONS[name]));
    function drawKey(k) {
      const d = k.userData, e = PAGES[d.page][d.i], ctx = d.c.getContext('2d'), tab = e.a === 'toggle';
      const on = e.a === 'mode:' + S.mode || (S.mode === 'SCULPT' && e.a === 'brush:' + S.brush);
      ctx.setTransform(1.6, 0, 0, 1.6, 0, 0);
      ctx.fillStyle = tab ? MODE[S.mode][1] : on ? '#2d2a30' : '#1c1d22'; ctx.fillRect(0, 0, 160, 160);
      if (on) { ctx.strokeStyle = e.c; ctx.lineWidth = 9; rr(ctx, 8, 8, 144, 144, 28); ctx.stroke(); }
      ctx.textAlign = 'center';
      if (tab) { ctx.fillStyle = '#16120F'; ctx.font = '500 25px ' + FONT; ctx.fillText('Tab', 80, 66); ctx.font = '700 35px ' + FONT; ctx.fillText(MODE[S.mode][0], 80, 106); }
      else {
        if (e.a.startsWith('val:')) { ctx.fillStyle = e.c; ctx.font = '700 38px ' + FONT; ctx.fillText(e.a.slice(4), 80, 84, 144); }
        else { ctx.save(); ctx.translate(48, 24); ctx.scale(2.7, 2.7); ctx.strokeStyle = e.c; ctx.lineWidth = 2; ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(iconPath(e.icon)); ctx.restore(); }
        ctx.fillStyle = on ? '#fff' : '#d5d8de'; ctx.font = '600 25px ' + FONT; ctx.fillText(e.l, 80, 132, 140);
      }
      d.tex.needsUpdate = true;
    }
    const refresh = () => keys.forEach(drawKey);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.4, 48), new THREE.MeshBasicMaterial({ color: SEL, transparent: true, opacity: 0, fog: false })); ring.userData.t = -10; deck.add(ring);

    const clay = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
    // A box with round edges and smooth shading.
    function soft(w, h, d, r) {
      const g = new THREE.BoxGeometry(w, h, d, 28, 28, 28), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3(), half = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i); c.copy(v).clamp(half.clone().negate(), half); v.sub(c).normalize();
        n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
      }
      return g;
    }

    // ---------- Shapes and bananas: they fall, bump into each other and come to rest ----------
    // The banana is the author's model, colored on its vertices. This follows its curve, for the collisions.
    const bananaPoint = (a) => new THREE.Vector3(Math.sin(a) * 0.34, 0.27 - Math.cos(a) * 0.34, 0);
    let bananaGeometry = null;
    const peel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });

    let CANNON = null, world = null;
    const at = (x, y, z) => new CANNON.Vec3(x, y, z);
    // Each entry: how it looks, and the simpler volume used for the collisions.
    const ball = (body, r, x = 0, y = 0, z = 0) => body.addShape(new CANNON.Sphere(r), at(x, y, z));
    const MAKE = [
      [() => soft(0.46, 0.46, 0.46, 0.08), (b) => b.addShape(new CANNON.Box(at(0.23, 0.23, 0.23)))],
      [() => new THREE.TorusGeometry(0.2, 0.09, 24, 48).rotateX(Math.PI / 2), (b) => { for (let i = 0; i < 10; i++) ball(b, 0.09, Math.cos(i * 0.628) * 0.2, 0, Math.sin(i * 0.628) * 0.2); }],
      [() => new THREE.ConeGeometry(0.24, 0.5, 48), (b) => b.addShape(new CANNON.Cylinder(0.02, 0.24, 0.5, 12))],
      [() => new THREE.SphereGeometry(0.25, 40, 28), (b) => ball(b, 0.25)],
      [() => new THREE.CylinderGeometry(0.2, 0.2, 0.42, 40), (b) => b.addShape(new CANNON.Cylinder(0.2, 0.2, 0.42, 14))],
      [() => new THREE.IcosahedronGeometry(0.27, 0), (b, g) => {
        const p = g.attributes.position, vertices = [], faces = [];
        for (let i = 0; i < p.count; i++) { const v = at(p.getX(i), p.getY(i), p.getZ(i)); let k = vertices.findIndex((o) => o.distanceTo(v) < 1e-4); if (k < 0) k = vertices.push(v) - 1; if (i % 3) faces[faces.length - 1].push(k); else faces.push([k]); }
        b.addShape(new CANNON.ConvexPolyhedron({ vertices, faces }));
      }],
    ];
    const things = [], spot = new THREE.Vector3(); let made = 0, bananas = 0;
    function drop(x, y, z, banana) {
      if (!world) return;
      const body = new CANNON.Body({ mass: 1, linearDamping: 0.12, angularDamping: 0.3, allowSleep: true, sleepSpeedLimit: 0.12, sleepTimeLimit: 0.6 });
      let mesh;
      if (banana) {
        mesh = new THREE.Mesh(bananaGeometry, peel); bananas++;
        for (const [a, r] of [[-0.85, 0.035], [-0.55, 0.078], [-0.2, 0.1], [0.2, 0.1], [0.55, 0.085], [0.88, 0.045]]) { const p = bananaPoint(a); ball(body, r, p.x, p.y, 0); }
      } else {
        const [look, volume] = MAKE[made % MAKE.length], geo = look();
        mesh = new THREE.Mesh(geo, clay(PAINT[(made * 3 + 1) % PAINT.length])); mesh.material.flatShading = geo.type === 'IcosahedronGeometry';
        volume(body, geo); made++;
      }
      body.position.set(x, y, z);
      body.quaternion.setFromEuler((Math.random() - 0.5) * 1.6, Math.random() * 6, (Math.random() - 0.5) * 1.6);
      body.angularVelocity.set((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5);
      mesh.castShadow = mesh.receiveShadow = true; mesh.userData = { body, banana, t: now };
      world.addBody(body); scene.add(mesh); things.push(mesh);
      if (things.length > 32) { const old = things.shift(); world.removeBody(old.userData.body); scene.remove(old); if (!old.userData.banana) { old.geometry.dispose(); old.material.dispose(); } }
      if (reduce) settle();
    }
    // Without animations: straight to the moment when everything is at rest.
    function settle() { for (let i = 0; i < 240; i++) world.step(1 / 60); place(0); }
    // From nothing to a little more than its size, then its size.
    const grow = (p) => { const q = Math.min(1, p / 0.3) - 1; return Math.max(0.01, 1 + 2.7 * q ** 3 + 1.7 * q ** 2); };
    function place(dt) {
      if (dt) world.step(1 / 60, dt, 4);
      for (const m of things) {
        const b = m.userData.body;
        m.position.copy(dt ? b.interpolatedPosition : b.position); m.quaternion.copy(dt ? b.interpolatedQuaternion : b.quaternion);
        m.scale.setScalar(reduce ? 1 : grow(now - m.userData.t));
      }
    }
    // Somewhere above the floor, in the part of the hero left to the scene.
    function rain(banana, height = 3) {
      if (!view) return;
      const s = stage.getBoundingClientRect(), h = host.getBoundingClientRect();
      for (let n = 0; n < 60; n++) {
        const x = -4 + Math.random() * 4.2, z = -3 + Math.random() * 6;
        spot.set(x, FLOOR, z).project(camera);
        const px = h.left + ((spot.x + 1) / 2) * h.width, py = ((1 - spot.y) / 2) * h.height;
        if (px < s.left + 50 || px > s.right - 40 || py > h.height - 14) continue;
        drop(x, FLOOR + height, z, banana); return;
      }
    }
    // The Add key: a shape, and bananas with it.
    function add() { rain(false); rain(true, 3.8); rain(true, 4.6); }
    // Under the pointer: above the floor, or in the air. One out of two is a banana.
    let clicks = 0;
    function pop() {
      if (!view) return;
      const banana = clicks++ % 2 === 0, { origin: o, direction: d } = ray.ray, wall = ray.intersectObject(room, true)[0];
      if (wall) { const p = wall.point.addScaledVector(d, -0.45); drop(p.x, Math.max(FLOOR + 0.5, p.y), p.z, banana); return; }
      const reach = d.y < 0 ? (FLOOR + 0.15 - o.y) / d.y : Infinity, floor = o.x + d.x * reach;
      if (floor > -6) { drop(Math.min(1.2, floor), FLOOR + 0.7, o.z + d.z * reach, banana); return; }
      const t = (-2.2 - o.x) / d.x; drop(-2.2, o.y + d.y * t, o.z + d.z * t, banana);
    }
    const loadBanana = new Promise((done, failed) => new window.GLTFLoader().load('assets/banana.glb', done, undefined, failed));
    Promise.all([import('./vendor/cannon-es.min.js'), loadBanana]).then(([module, banana]) => {
      CANNON = module;
      banana.scene.traverse((o) => { if (o.isMesh) bananaGeometry = o.geometry; });
      bananaGeometry.scale(4, 4, 4); // 16 cm in Blender, four times that next to the desk
      const w = new CANNON.World({ gravity: at(0, -7.5, 0), allowSleep: true });
      w.defaultContactMaterial.friction = 0.45; w.defaultContactMaterial.restitution = 0.35; w.solver.iterations = 12;
      // The floor, and four walls out of sight that keep everything around the desk.
      for (const [x, y, z, rx, ry] of [[0, FLOOR, 0, -Math.PI / 2, 0], [1.7, 0, 0, 0, -Math.PI / 2], [-7, 0, 0, 0, Math.PI / 2], [0, 0, -5, 0, 0], [0, 0, 5, 0, Math.PI]]) {
        const b = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Plane() }); b.position.set(x, y, z); b.quaternion.setFromEuler(rx, ry, 0); w.addBody(b);
      }
      world = w;
    }).catch(() => {}); // the scene works without them

    // ---------- The desk scene ----------
    let mixer = null, view = null, room = null;
    new window.GLTFLoader().load('assets/desk.glb', (g) => {
      room = g.scene; scene.add(room);
      if (g.animations.length) { mixer = new THREE.AnimationMixer(room); g.animations.forEach((clip) => mixer.clipAction(clip).play()); }
      const own = [];
      room.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } if (o.isLight) own.push(o); });
      own.forEach((l) => l.removeFromParent());
      room.updateMatrixWorld(true);
      const cam = g.cameras[0];
      const framing = { pos: cam.getWorldPosition(new THREE.Vector3()), quat: cam.getWorldQuaternion(new THREE.Quaternion()), fov: cam.fov, aspect: cam.aspect || 16 / 9 };
      const scr = room.getObjectByName('Screen'), p = scr.geometry.attributes.position, bb = new THREE.Box3().setFromBufferAttribute(p), uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) { uv[2 * i] = (bb.max.z - p.getZ(i)) / (bb.max.z - bb.min.z); uv[2 * i + 1] = (p.getY(i) - bb.min.y) / (bb.max.y - bb.min.y); }
      scr.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      scr.material = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false, fog: false }); scr.castShadow = false;
      // the deck's top face, measured on the model: normal (0.135, 0.991, 0) through (0, 0.55, 0)
      const Z = new THREE.Vector3(0.135, 0.991, 0).normalize(), XX = new THREE.Vector3(0, 0, -1), Y = new THREE.Vector3().crossVectors(Z, XX);
      deck.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(XX, Y, Z));
      deck.position.set(0, 0.56, 0).addScaledVector(Z, 0.01); deck.scale.setScalar(1.27);
      room.getObjectByName('Stream_deck').add(deck);
      // Shaders are prepared before the first image, those of the falling things included.
      const bit = new THREE.BufferGeometry(); for (const [name, size] of [['position', 3], ['normal', 3], ['color', 4]]) bit.setAttribute(name, new THREE.Float32BufferAttribute(new Array(size * 3).fill(0), size));
      const flat = clay('#FFFFFF'); flat.flatShading = true;
      const warm = [clay('#FFFFFF'), flat, peel].map((m) => new THREE.Mesh(bit, m)); warm.forEach((m) => { m.castShadow = m.receiveShadow = true; scene.add(m); });
      renderer.compileAsync(scene, camera).catch(() => {}).then(() => {
        scene.remove(...warm); view = framing; resize();
        toggle.hidden = false; host.classList.add('on');
      });
    }, undefined, fail);

    let now = 0;
    const setPage = (p) => keys.forEach((k) => { const d = k.userData; if (d.page !== p || d.next) { d.next = p; d.flipT = now + d.col * 0.035 + d.row * 0.05; } });
    const sync = () => { const p = S.hover === 'SHADER' ? 'SHADER' : S.mode; setPage(p); goal.set(GROUND[p]); refresh(); drawScreen(); };
    const indexOf = (a) => PAGES[keys[0].userData.page].findIndex((e) => e.a === a);
    function press(i) { const k = keys[i]; if (!k) return; k.userData.pressT = now; ring.position.set(k.position.x, k.position.y, 0.13); ring.userData.t = now; }

    // ---------- Story ----------
    const LOOP = 17.5;
    const events = [
      [0.01, () => { Object.assign(S, { mode: 'OBJECT', hover: 'V3D', brush: 'Draw', stroke: 0 }); sync(); say('You are modeling: your modeling keys are ready.'); }],
      [1.4, () => { press(indexOf('mode:SCULPT')); say('Press Sculpt…'); }],
      [1.7, () => { S.mode = 'SCULPT'; sync(); say('…and your brushes are on the keys.'); }],
      [4.2, () => { press(indexOf('brush:Draw')); say('Press Draw, and paint.'); }],
      [8.3, () => { S.hover = 'SHADER'; sync(); say('Move to the Shader Editor: here are your node keys.'); }],
      [11.6, () => { S.hover = 'V3D'; sync(); say('Back to the model, back to your brushes.'); }],
      [12.8, () => { press(indexOf('mode:OBJECT')); say('Press Object to go back.'); }],
      [13.1, () => { S.mode = 'OBJECT'; sync(); }],
      [14.6, () => { press(indexOf('add')); add(); say('Press Add, and keep creating.'); }]];
    const path = [[0, 640, 230], [4.6, 450, 200], [4.8, 450, 200], [6.6, ...strokePt(1)], [7.4, ...strokePt(1)], [8.3, 560, 540], [10.8, 560, 540], [11.6, 640, 230], [LOOP, 640, 230]];
    function cursorAt(t) {
      if (t >= 4.8 && t <= 6.6) return strokePt((t - 4.8) / 1.8);
      const i = Math.max(1, path.findIndex((p) => t <= p[0])), a = path[i - 1], b = path[i], u = (t - a[0]) / (b[0] - a[0]), s = u * u * (3 - 2 * u);
      return [a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
    }
    let begin = 0, lastTl = -1, userUntil = 0;

    // ---------- Click a key, click elsewhere to drop a shape or a banana, or drag to look around ----------
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), orbit = { az: 0, el: 0, toAz: 0, toEl: 0 };
    let drag = null;
    function hit(evt) {
      const r = canvas.getBoundingClientRect();
      ndc.set(((evt.clientX - r.left) / r.width) * 2 - 1, 1 - ((evt.clientY - r.top) / r.height) * 2);
      ray.setFromCamera(ndc, camera); const h = ray.intersectObjects(keys, false)[0]; return h && h.object;
    }
    function tap(k) {
      const e = PAGES[k.userData.page][k.userData.i]; press(k.userData.i); userUntil = now + 8; S.stroke = 0;
      if (e.a.startsWith('mode:')) { Object.assign(S, { mode: e.a.slice(5), hover: 'V3D', cx: 640, cy: 230 }); sync(); say('Blender is now in ' + MODE[S.mode][0] + ' Mode, and the deck follows.'); }
      else if (e.a === 'add') { add(); say('Shapes, and bananas. Keep going!'); }
      else if (e.a === 'toggle') say('A real Tab key: Edit Mode, or your mode pie menu.');
      else if (e.a.startsWith('brush:')) { S.brush = e.a.slice(6); refresh(); drawScreen(); say('The % brush is ready.', S.brush); }
      else if (e.a.startsWith('val:')) say('%: adjust it with the mouse, like the F key.', e.l);
      else say('% runs in Blender.', e.l);
    }
    canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, az: orbit.toAz, el: orbit.toEl, moved: false, key: hit(e) }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag) { canvas.style.cursor = hit(e) ? 'pointer' : 'crosshair'; return; }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      drag.moved = true; canvas.style.cursor = 'grabbing';
      orbit.toAz = Math.max(-0.5, Math.min(0.5, drag.az - dx * 0.003)); orbit.toEl = Math.max(-0.12, Math.min(0.45, drag.el + dy * 0.003));
    });
    canvas.addEventListener('pointerup', (e) => {
      if (drag && !drag.moved) { if (drag.key) tap(drag.key); else { hit(e); if (!ray.intersectObject(room ? room.getObjectByName('Stream_deck') : deck, true).length) pop(); } }
      drag = null;
    });
    canvas.addEventListener('pointercancel', () => { drag = null; });

    // ---------- Layout: the scene is framed on #stage, and the viewport fills the hero ----------
    const PIVOT = new THREE.Vector3(0, 0.9, -0.1), UP = new THREE.Vector3(0, 1, 0), RIGHT = new THREE.Vector3(), q = new THREE.Quaternion();
    function resize() {
      const h = host.getBoundingClientRect(), s = stage.getBoundingClientRect();
      if (!h.width || !s.width || !s.height) return;
      renderer.setSize(h.width, h.height, false);
      if (!view) return;
      const asp = s.width / s.height, half = Math.tan((view.fov * Math.PI) / 360) * (matchMedia('(min-width:821px)').matches ? 0.77 : 0.93);
      camera.aspect = asp;
      camera.fov = (Math.atan(asp < view.aspect ? (half * view.aspect) / asp : half) * 360) / Math.PI;
      camera.setViewOffset(s.width, s.height, h.left - s.left, h.top - s.top - s.height * 0.015, h.width, h.height);
      camera.updateProjectionMatrix();
    }
    // The stage moves when the text above it changes: another language, a font that arrives.
    const watch = new ResizeObserver(resize); watch.observe(host); watch.observe(stage); watch.observe(document.querySelector('.hero-text'));
    document.addEventListener('i18n', resize); resize();

    // ---------- Loop ----------
    refresh(); drawScreen();
    document.fonts.ready.then(() => { refresh(); drawScreen(true); });
    let paused = reduce, visible = true, sway = 0;
    if (reduce) { S.mode = 'SCULPT'; goal.set(GROUND.SCULPT); ground.copy(goal); hero.style.setProperty('--ground', GROUND.SCULPT); keys.forEach((k) => { k.userData.page = 'SCULPT'; }); refresh(); drawScreen(); say('In Sculpt Mode, your brushes are on the keys.'); }
    const label = () => { toggle.classList.toggle('paused', paused); I18N.put(toggle, 'aria-label', paused ? 'Play the demo' : 'Pause the demo'); };
    toggle.addEventListener('click', () => { paused = !paused; if (!paused && userUntil > 0) userUntil = now; label(); }); label();
    const clock = new THREE.Clock();
    // A slow graphics card: fewer pixels instead of a jerky scene. If that does not help (a screen
    // at 30 images per second), back to the sharper image for good.
    let seen = 0, spent = 0, before = 0;
    function sharpen(value) { sharpness = value; renderer.setPixelRatio(value); resize(); }
    function adapt(elapsed) {
      if (!view || elapsed > 0.25 || seen < 0) return;
      spent += elapsed; if (++seen < 90) return;
      const mean = spent / seen; seen = spent = 0;
      if (before && mean > before * 0.85) { sharpen(sharpness / 0.75); seen = -1; return; }
      if (mean < 0.026 || sharpness * 0.75 < (coarse ? 1.5 : 0.7)) { seen = -1; return; } // a phone is held close: it stays sharp
      before = mean; sharpen(sharpness * 0.75);
    }
    // A phone draws one image out of two: the scene stays smooth enough and leaves the processor to the page.
    let skipped = false;
    function frame() {
      if (!visible) return;
      requestAnimationFrame(frame);
      if (coarse && (skipped = !skipped)) return;
      const elapsed = clock.getDelta(), dt = Math.min(0.1, elapsed); now += dt;
      adapt(coarse ? elapsed / 2 : elapsed);
      if (paused) begin += dt; else { sway += dt; if (mixer) mixer.update(dt); }
      if (!paused && now > userUntil) {
        if (lastTl < 0 || userUntil > 0) { begin = now; lastTl = -1; userUntil = 0; }
        const tl = (now - begin) % LOOP;
        if (tl < lastTl) lastTl = -1;
        events.forEach(([t, f]) => { if (t > lastTl && t <= tl) f(); }); lastTl = tl;
        [S.cx, S.cy] = cursorAt(tl);
        if (tl >= 4.8 && tl <= 6.6) S.stroke = (tl - 4.8) / 1.8; else if (tl > 6.6 && S.stroke > 0) S.stroke = 1;
        drawScreen();
      }
      keys.forEach((k) => {
        const d = k.userData; let rot = 0;
        if (d.next && now >= d.flipT) {
          const p = Math.min(1, (now - d.flipT) / 0.42);
          if (p >= 0.5 && d.page !== d.next) { d.page = d.next; drawKey(k); }
          rot = Math.sin(p * Math.PI) * Math.PI * 0.5; if (p >= 1) d.next = null;
        }
        k.rotation.x = rot;
        const t = now - d.pressT, push = t >= 0 && t < 0.35 ? Math.sin((t / 0.35) * Math.PI) : 0;
        k.position.z = 0.06 - push * 0.05; d.face.emissiveIntensity = 1 + push * 0.5;
      });
      if (Math.abs(ground.r - goal.r) + Math.abs(ground.g - goal.g) + Math.abs(ground.b - goal.b) > 0.002) { ground.lerp(goal, Math.min(1, dt * 6)); hero.style.setProperty('--ground', '#' + ground.getHexString()); }
      if (world) place(dt);
      const rq = now - ring.userData.t; ring.material.opacity = rq >= 0 && rq < 0.6 ? 1 - rq / 0.6 : 0; ring.scale.setScalar(1 + Math.min(0.6, Math.max(0, rq)) * 1.6);
      if (view) {
        orbit.az += (orbit.toAz - orbit.az) * Math.min(1, dt * 8); orbit.el += (orbit.toEl - orbit.el) * Math.min(1, dt * 8);
        q.setFromAxisAngle(UP, orbit.az + Math.sin(sway * 0.18) * 0.02);
        camera.position.copy(view.pos).sub(PIVOT); camera.quaternion.copy(view.quat);
        RIGHT.set(1, 0, 0).applyQuaternion(camera.quaternion);
        q.multiply(new THREE.Quaternion().setFromAxisAngle(RIGHT, -orbit.el));
        camera.position.applyQuaternion(q).add(PIVOT); camera.quaternion.premultiply(q);
        renderer.render(scene, camera);
        if (world && !made) for (let i = 0; i < 12; i++) rain(i % 2 === 1, 1.6 + i * 0.35);
      }
    }
    new IntersectionObserver(([e]) => { const was = visible; visible = e.isIntersecting; if (visible && !was) { clock.getDelta(); frame(); } }).observe(host);
    frame();
  }
  try { if (!THREE || !window.GLTFLoader) throw new Error('three.js is missing'); start(); } catch (e) { host.replaceChildren(); fail(); }
})();
