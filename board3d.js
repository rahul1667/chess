// RoyalChess — True Full 3D Chessboard & Sculpted Staunton Pieces (Three.js WebGL)
// Procedural high-res wood/marble PBR textures, warm 3-point studio lighting, soft real shadows,
// locked responsive camera (no zoom in/out), smooth piece hop animations, and illegal move red X alert.

(function () {
  'use strict';

  const THEMES = {
    wood: {
      // Default Royal Luxury: Cream/Light Peach (#F5D9B8) + Deep Charcoal Black (#171717)
      lightBase: '#F5D9B8', lightGrain: '#E3BF96',
      darkBase: '#171717', darkGrain: '#2A2A2A',
      frame: '#2B221B', frameEdge: '#120E0B',
      bg: 0x0F1115,
    },
    green: {
      lightBase: '#ECEAD7', lightGrain: '#D8D5BC',
      darkBase: '#336841', darkGrain: '#224A2D',
      frame: '#233F2A', frameEdge: '#142419',
      bg: 0x111713,
    },
    slate: {
      lightBase: '#E5ECF3', lightGrain: '#CED8E3',
      darkBase: '#33485C', darkGrain: '#213140',
      frame: '#22303D', frameEdge: '#121A22',
      bg: 0x101418,
    },
  };

  function makeWoodTexture(baseHex, grainHex, isMarble = false) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    // Subtle organic wood grain or marble veins
    for (let i = 0; i < (isMarble ? 26 : 54); i++) {
      ctx.beginPath();
      ctx.strokeStyle = grainHex;
      ctx.globalAlpha = isMarble ? 0.16 + (i % 4) * 0.04 : 0.11 + (i % 5) * 0.035;
      ctx.lineWidth = isMarble ? 1 + (i % 3) * 1.4 : 1 + (i % 3);
      if (isMarble) {
        const startX = (i * 37) % size;
        ctx.moveTo(startX, 0);
        for (let y = 0; y <= size; y += 32) {
          ctx.lineTo(startX + Math.sin(y * 0.03 + i) * 26 + (y * 0.2), y);
        }
      } else {
        const y = (i / 54) * size;
        ctx.moveTo(0, y);
        for (let x = 0; x <= size; x += 32) {
          ctx.lineTo(x, y + Math.sin(x * 0.025 + i * 0.7) * 5);
        }
      }
      ctx.stroke();
    }

    // Soft glossy diagonal studio sheen
    ctx.globalAlpha = 0.08;
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.5, 'transparent');
    grad.addColorStop(1, '#000000');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    ctx.globalAlpha = 1;

    const tex = new THREE.CanvasTexture(canvas);
    if ('SRGBColorSpace' in THREE) tex.colorSpace = THREE.SRGBColorSpace;
    else if ('sRGBEncoding' in THREE) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function makeCrossTexture() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Classic rounded-rect path (compatible with 100% of Android WebViews & Safari)
    const x = 14, y = 14, w = size - 28, h = size - 28, r = 34;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();

    ctx.fillStyle = 'rgba(220, 38, 38, 0.88)';
    ctx.fill();
    ctx.strokeStyle = '#FFE4E4';
    ctx.lineWidth = 14;
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(74, 74);
    ctx.lineTo(size - 74, size - 74);
    ctx.moveTo(size - 74, 74);
    ctx.lineTo(74, size - 74);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    if ('SRGBColorSpace' in THREE) tex.colorSpace = THREE.SRGBColorSpace;
    else if ('sRGBEncoding' in THREE) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // Lathe profiles for classic Staunton 3D silhouettes (x = radius, y = height)
  function lathe(pts, segs = 32) {
    const vecs = pts.map(([x, y]) => new THREE.Vector2(Math.max(0.002, x), y));
    const g = new THREE.LatheGeometry(vecs, segs);
    g.computeVertexNormals();
    return g;
  }

  function buildPieceGeometry(type, material, color) {
    const group = new THREE.Group();
    const addMesh = (geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, material);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      return m;
    };

    if (type === 'p') {
      addMesh(lathe([
        [0, 0], [0.33, 0], [0.34, 0.06], [0.29, 0.12], [0.24, 0.17],
        [0.14, 0.34], [0.11, 0.56], [0.2, 0.62], [0.2, 0.67], [0.12, 0.72],
        [0.12, 0.75], [0, 0.75],
      ], 28));
      addMesh(new THREE.SphereGeometry(0.185, 24, 20), 0, 0.89, 0);
    } else if (type === 'r') {
      addMesh(lathe([
        [0, 0], [0.37, 0], [0.38, 0.08], [0.32, 0.16], [0.24, 0.24],
        [0.2, 0.58], [0.19, 0.8], [0.28, 0.88], [0.31, 0.96], [0.31, 1.06],
        [0.21, 1.06], [0.2, 0.98], [0, 0.98],
      ], 32));
      // 6 carved castle battlements (merlons)
      const merlonGeo = new THREE.BoxGeometry(0.16, 0.15, 0.1);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = 0.245;
        addMesh(merlonGeo, Math.cos(a) * r, 1.12, Math.sin(a) * r, 0, -a + Math.PI / 2, 0);
      }
    } else if (type === 'n') {
      // Weighted base
      addMesh(lathe([
        [0, 0], [0.37, 0], [0.38, 0.08], [0.31, 0.16], [0.26, 0.24], [0, 0.24],
      ], 28));
      // Sculpted horse neck & head facing toward opponent
      const shape = new THREE.Shape();
      shape.moveTo(-0.21, 0.22);
      shape.quadraticCurveTo(-0.25, 0.62, -0.14, 0.98);
      shape.lineTo(-0.08, 1.18); // back of ear
      shape.lineTo(0.02, 1.08);
      shape.lineTo(0.1, 1.2); // front ear
      shape.quadraticCurveTo(0.18, 1.02, 0.34, 0.88); // brow -> snout
      shape.quadraticCurveTo(0.39, 0.81, 0.34, 0.72); // nose
      shape.lineTo(0.24, 0.68); // jaw
      shape.quadraticCurveTo(0.1, 0.65, 0.08, 0.56); // throat
      shape.quadraticCurveTo(0.22, 0.42, 0.22, 0.22);
      shape.closePath();

      const extrude = new THREE.ExtrudeGeometry(shape, {
        depth: 0.22,
        bevelEnabled: true,
        bevelSegments: 4,
        steps: 1,
        bevelSize: 0.055,
        bevelThickness: 0.055,
      });
      extrude.center();
      const horse = addMesh(extrude, 0, 0.71, 0);
      // White faces -Z (rank 8), Black faces +Z (rank 1)
      horse.rotation.y = color === 'w' ? Math.PI / 2 : -Math.PI / 2;
      // Mane crest detail
      const maneGeo = new THREE.BoxGeometry(0.12, 0.55, 0.1);
      const mane = addMesh(maneGeo, 0, 0.69, color === 'w' ? 0.14 : -0.14);
      mane.rotation.x = color === 'w' ? -0.18 : 0.18;
    } else if (type === 'b') {
      addMesh(lathe([
        [0, 0], [0.36, 0], [0.37, 0.08], [0.31, 0.16], [0.24, 0.25],
        [0.14, 0.46], [0.11, 0.74], [0.22, 0.79], [0.22, 0.85], [0.12, 0.9],
        [0.2, 1.03], [0.22, 1.13], [0.15, 1.25], [0.06, 1.33], [0, 1.34],
      ], 32));
      addMesh(new THREE.SphereGeometry(0.068, 16, 14), 0, 1.39, 0);
    } else if (type === 'q') {
      addMesh(lathe([
        [0, 0], [0.4, 0], [0.41, 0.09], [0.34, 0.18], [0.26, 0.28],
        [0.16, 0.54], [0.13, 0.86], [0.25, 0.92], [0.25, 0.99], [0.15, 1.05],
        [0.26, 1.28], [0.29, 1.36], [0.22, 1.34], [0.12, 1.44], [0, 1.46],
      ], 34));
      // 8 tiny crown pearl tips
      const tipGeo = new THREE.SphereGeometry(0.052, 12, 10);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        addMesh(tipGeo, Math.cos(a) * 0.26, 1.4, Math.sin(a) * 0.26);
      }
      addMesh(new THREE.SphereGeometry(0.085, 16, 14), 0, 1.52, 0);
    } else if (type === 'k') {
      addMesh(lathe([
        [0, 0], [0.41, 0], [0.42, 0.1], [0.35, 0.19], [0.27, 0.3],
        [0.17, 0.6], [0.14, 0.94], [0.27, 1.0], [0.27, 1.08], [0.16, 1.14],
        [0.27, 1.38], [0.25, 1.47], [0.13, 1.52], [0, 1.54],
      ], 34));
      // Royal 3D cross
      addMesh(new THREE.BoxGeometry(0.085, 0.32, 0.085), 0, 1.68, 0);
      addMesh(new THREE.BoxGeometry(0.24, 0.08, 0.085), 0, 1.71, 0);
    }

    return group;
  }

  class ChessBoard3D {
    constructor(container, callbacks = {}) {
      this.container = container;
      this.cb = callbacks;
      this.theme = 'wood';
      this.flipped = false;
      this.overhead = false;
      this.currentAngleY = 0;
      this.targetAngleY = 0;
      this.ready = false;

      this.scene = null;
      this.camera = null;
      this.renderer = null;
      this.boardRoot = new THREE.Group();
      this.piecesGroup = new THREE.Group();
      this.overlayGroup = new THREE.Group();
      this.squares = []; // flat array of 64 meshes
      this.pieceMeshes = new Map(); // "r,c" -> { group, key }
      this.animations = [];
      this.invalidFX = null; // { mesh, startedAt, baseX }
      this.raycaster = new THREE.Raycaster();
      this.pointer = new THREE.Vector2();
      this.rafId = null;
      this.contextLost = false;
      this.lastBoard = null;
      this.lastMoveCache = null;
      this.lastOverlays = null;
      this.visibilityHandler = null;
      this.isMobileGPU = (window.innerWidth || 800) <= 900 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');

      this.whiteMat = null;
      this.blackMat = null;
      this.lightSquareMat = null;
      this.darkSquareMat = null;
      this.frameMat = null;
      this.frameEdgeMat = null;
      this.crossTex = null;

      this.init();
    }

    init() {
      if (typeof window.THREE === 'undefined') {
        this.container.innerHTML = `<div style="display:grid;place-items:center;height:100%;color:#CFC6B8;padding:24px;text-align:center;font-size:0.9rem;">3D engine could not load. Please check your internet connection and refresh.</div>`;
        return;
      }

      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.boardRoot = new THREE.Group();
      this.piecesGroup = new THREE.Group();
      this.overlayGroup = new THREE.Group();
      this.squares = [];
      this.pieceMeshes = new Map();
      this.animations = [];
      this.invalidFX = null;
      this.ready = false;
      this.contextLost = false;

      const w = Math.max(240, this.container.clientWidth || 360);
      const h = Math.max(240, this.container.clientHeight || 360);

      try {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(THEMES[this.theme].bg);

        this.camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 150);
        this.renderer = new THREE.WebGLRenderer({
          antialias: true,
          powerPreference: 'default',
          preserveDrawingBuffer: true,
          alpha: false,
        });
        const maxDpr = this.isMobileGPU ? 1.5 : 2;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
        this.renderer.setSize(w, h, false);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = this.isMobileGPU ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.18;
      } catch (err) {
        console.error('3D init error:', err);
        this.container.innerHTML = `<div style="display:grid;place-items:center;height:100%;color:#CFC6B8;padding:24px;text-align:center;font-size:0.9rem;">WebGL 3D error: ${String(err && err.message ? err.message : err)}</div>`;
        return;
      }

      this.container.innerHTML = '';
      this.container.appendChild(this.renderer.domElement);
      const canvas = this.renderer.domElement;
      canvas.style.display = 'block';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.touchAction = 'none';

      // Prevent solid-black canvas on mobile WebGL context loss (tab switch / camera / GPU reset)
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.contextLost = true;
      }, false);

      canvas.addEventListener('webglcontextrestored', () => {
        this.contextLost = false;
        this.restoreAfterContextLoss();
      }, false);

      if (!this.visibilityHandler) {
        this.visibilityHandler = () => {
          if (document.visibilityState === 'visible') {
            this.ensureAliveAndRender();
          }
        };
        document.addEventListener('visibilitychange', this.visibilityHandler);
      }

      // Warm balanced lighting to show true #7F665E mocha-bronze & warm ivory tones clearly
      const hemi = new THREE.HemisphereLight(0xFFF9F2, 0x3D322E, 1.2);
      this.scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xFFF6EC, 1.65);
      keyLight.position.set(7.5, 13.5, 8.5);
      keyLight.castShadow = true;
      const shadowRes = this.isMobileGPU ? 512 : 1024;
      keyLight.shadow.mapSize.width = shadowRes;
      keyLight.shadow.mapSize.height = shadowRes;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 36;
      const d = 6.2;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.radius = 2.4;
      this.scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xFFEAD8, 1.15);
      rimLight.position.set(-7, 8, -9);
      this.scene.add(rimLight);

      const frontFill = new THREE.DirectionalLight(0xFFF2E6, 0.8);
      frontFill.position.set(-4, 6, 10);
      this.scene.add(frontFill);

      // High-contrast Luxury 3D Staunton Colors (pop crisply on BOTH #F5D9B8 Peach & #171717 Charcoal!)
      // White pieces: Rich Warm Desi Ghee / Butter-Gold Ivory (#E7C888)
      this.whiteMat = new THREE.MeshStandardMaterial({
        color: 0xE7C888,
        roughness: 0.25,
        metalness: 0.22,
      });
      // Black pieces: Rich Polished Mahogany-Bronze (#8C4A2B) — unmistakably visible on charcoal squares!
      this.blackMat = new THREE.MeshStandardMaterial({
        color: 0x8C4A2B,
        roughness: 0.22,
        metalness: 0.28,
      });
      this.crossTex = makeCrossTexture();

      this.scene.add(this.boardRoot);
      this.boardRoot.add(this.piecesGroup);
      this.boardRoot.add(this.overlayGroup);

      this.buildBoard();
      this.applyTheme(this.theme);
      this.updateCamera(false);

      // Interaction listeners (locked camera — tap/click directly on squares/pieces!)
      canvas.addEventListener('pointerup', (e) => this.handlePointerUp(e));
      if (this.resizeObserver) this.resizeObserver.disconnect();
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);

      this.ready = true;
      this.handleResize();
      if (this.lastBoard) {
        this.syncBoard(this.lastBoard, null);
      }
      if (this.lastOverlays) {
        this.syncOverlays(this.lastOverlays);
      }
      this.renderer.render(this.scene, this.camera);
      this.startLoop();
    }

    restoreAfterContextLoss() {
      try {
        this.init();
      } catch (err) {
        console.warn('3D restore failed:', err);
      }
    }

    ensureAliveAndRender() {
      if (!this.renderer) return;
      const gl = this.renderer.getContext?.();
      if (this.contextLost || (gl && gl.isContextLost && gl.isContextLost())) {
        this.restoreAfterContextLoss();
        return;
      }
      this.handleResize();
      if (this.scene && this.camera) {
        try {
          this.renderer.render(this.scene, this.camera);
        } catch {}
      }
    }

    squareToWorld(r, c) {
      return { x: c - 3.5, z: r - 3.5 };
    }

    buildBoard() {
      // Thick beveled wooden base slab
      this.frameMat = new THREE.MeshStandardMaterial({ color: 0x4B2B17, roughness: 0.42, metalness: 0.08 });
      this.frameEdgeMat = new THREE.MeshStandardMaterial({ color: 0x2D180C, roughness: 0.55, metalness: 0.05 });

      const frameGeo = new THREE.BoxGeometry(8.92, 0.44, 8.92);
      const frameMesh = new THREE.Mesh(frameGeo, this.frameMat);
      frameMesh.position.y = -0.24;
      frameMesh.receiveShadow = true;
      frameMesh.castShadow = true;
      this.boardRoot.add(frameMesh);

      const lipGeo = new THREE.BoxGeometry(9.18, 0.18, 9.18);
      const lipMesh = new THREE.Mesh(lipGeo, this.frameEdgeMat);
      lipMesh.position.y = -0.49;
      lipMesh.receiveShadow = true;
      this.boardRoot.add(lipMesh);

      // 64 exact equal 1x1 3D tiles
      this.lightSquareMat = new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0.04 });
      this.darkSquareMat = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.06 });

      const tileGeo = new THREE.BoxGeometry(1, 0.08, 1);
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const isLight = (r + c) % 2 === 0;
          const tile = new THREE.Mesh(tileGeo, isLight ? this.lightSquareMat : this.darkSquareMat);
          const pos = this.squareToWorld(r, c);
          tile.position.set(pos.x, -0.04, pos.z);
          tile.receiveShadow = true;
          tile.userData = { r, c };
          this.boardRoot.add(tile);
          this.squares.push(tile);
        }
      }
    }

    applyTheme(themeName) {
      this.theme = THEMES[themeName] ? themeName : 'wood';
      if (!this.scene) return;
      const t = THEMES[this.theme];
      const isMarble = true;

      this.scene.background = new THREE.Color(t.bg);
      this.lightSquareMat.map?.dispose();
      this.darkSquareMat.map?.dispose();
      this.lightSquareMat.map = makeWoodTexture(t.lightBase, t.lightGrain, isMarble);
      this.darkSquareMat.map = makeWoodTexture(t.darkBase, t.darkGrain, isMarble);
      this.lightSquareMat.needsUpdate = true;
      this.darkSquareMat.needsUpdate = true;
      this.frameMat.color.set(t.frame);
      this.frameEdgeMat.color.set(t.frameEdge);
    }

    setFlipped(flipped, instant = false) {
      this.flipped = Boolean(flipped);
      this.targetAngleY = this.flipped ? Math.PI : 0;
      if (instant) {
        this.currentAngleY = this.targetAngleY;
      }
      this.updateCamera(this.currentAngleY);
    }

    setOverhead(enabled) {
      this.overhead = Boolean(enabled);
      this.updateCamera(this.currentAngleY);
    }

    updateCamera(angleOverride = null) {
      if (!this.camera || !this.renderer) return;
      const w = Math.max(200, this.container.clientWidth || 360);
      const h = Math.max(200, this.container.clientHeight || 360);
      const aspect = w / h;
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();

      // Exact trigonometric frustum fit so ALL 8 files (a-h), ALL 8 ranks (1-8),
      // ALL 32 pieces, and the full wooden border are 100% visible on EVERY aspect ratio
      const vFovRad = (this.camera.fov * Math.PI) / 180;
      const tanHalfV = Math.tan(vFovRad / 2);
      const tanHalfH = tanHalfV * aspect;

      const elev = this.overhead
        ? 1.48
        : (aspect < 0.85 ? 1.0 : aspect < 1.15 ? 0.9 : 0.82);

      const halfBoardW = this.overhead ? 4.66 : 4.72;
      const halfBoardD = this.overhead ? 4.66 : 4.72;
      const distForWidth = halfBoardW / tanHalfH + halfBoardD * Math.cos(elev) * 0.65;
      const distForHeight = this.overhead
        ? (halfBoardD / tanHalfV) * 1.02
        : (halfBoardD * Math.sin(elev) + 1.55) / tanHalfV;

      const dist = Math.max(distForWidth, distForHeight) * 1.03;
      const angleY = angleOverride !== null ? angleOverride : this.currentAngleY;

      const horizontal = Math.cos(elev) * dist;
      const camY = Math.sin(elev) * dist;
      this.camera.position.set(
        Math.sin(angleY) * horizontal,
        camY,
        Math.cos(angleY) * horizontal
      );
      this.camera.lookAt(0, this.overhead ? 0 : 0.18, 0);
    }

    handleResize() {
      if (!this.renderer || !this.camera || this.contextLost) return;
      const rect = this.container.getBoundingClientRect();
      const rawW = rect.width || this.container.clientWidth || 0;
      const rawH = rect.height || this.container.clientHeight || 0;
      if (rawW < 40 || rawH < 40) return; // avoid collapsing WebGL buffer to 0x0!
      const w = Math.round(rawW);
      const h = Math.round(rawH);
      const maxDpr = this.isMobileGPU ? 1.5 : 2;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      this.renderer.setSize(w, h, false);
      this.updateCamera();
      try {
        this.renderer.render(this.scene, this.camera);
      } catch {}
    }

    handlePointerUp(ev) {
      if (!this.ready || ev.button === 2) return;
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      // Raycast against all 64 tiles AND all pieces (mapping piece back to its square)
      const hits = this.raycaster.intersectObjects([...this.squares, ...this.piecesGroup.children], true);
      if (hits.length === 0) return;

      let obj = hits[0].object;
      while (obj && typeof obj.userData?.r !== 'number') {
        obj = obj.parent;
      }
      if (obj && typeof obj.userData?.r === 'number') {
        this.cb.onSquareClick?.(obj.userData.r, obj.userData.c);
      }
    }

    syncBoard(board, lastMove = null) {
      this.lastBoard = board ? board.map((row) => row.map((p) => (p ? { ...p } : null))) : null;
      this.lastMoveCache = lastMove;
      if (!this.ready || this.contextLost) return;

      // Clear old pieces & rebuild cleanly, animating moved piece with a crisp 3D hop
      const prevMap = new Map(this.pieceMeshes);
      this.piecesGroup.clear();
      this.pieceMeshes.clear();
      this.animations = [];

      const movedKey = lastMove ? `${lastMove.to.r},${lastMove.to.c}` : null;
      const movedFromWorld = lastMove ? this.squareToWorld(lastMove.from.r, lastMove.from.c) : null;

      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = board[r][c];
          if (!p) continue;
          const mat = p.color === 'w' ? this.whiteMat : this.blackMat;
          const g = buildPieceGeometry(p.type, mat, p.color);
          const pos = this.squareToWorld(r, c);
          g.position.set(pos.x, 0, pos.z);
          g.userData = { r, c };
          g.traverse((child) => {
            if (child.isMesh) child.userData = { r, c };
          });
          this.piecesGroup.add(g);
          const k = `${r},${c}`;
          this.pieceMeshes.set(k, g);

          if (k === movedKey && movedFromWorld && prevMap.size > 0) {
            g.position.set(movedFromWorld.x, 0, movedFromWorld.z);
            this.animations.push({
              mesh: g,
              fromX: movedFromWorld.x,
              fromZ: movedFromWorld.z,
              toX: pos.x,
              toZ: pos.z,
              startedAt: performance.now(),
              duration: 185,
            });
          }
        }
      }
    }

    syncOverlays(opts) {
      this.lastOverlays = opts;
      if (!this.ready || this.contextLost) return;
      const { selected, legalTargets = [], lastMove, checkKing, hintMove } = opts;
      this.overlayGroup.clear();

      const addTileGlow = (r, c, colorHex, opacity = 0.45, y = 0.008) => {
        const pos = this.squareToWorld(r, c);
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(0.96, 0.96),
          new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity, depthWrite: false })
        );
        m.rotation.x = -Math.PI / 2;
        m.position.set(pos.x, y, pos.z);
        this.overlayGroup.add(m);
      };

      if (lastMove) {
        addTileGlow(lastMove.from.r, lastMove.from.c, 0xE8C94F, 0.36);
        addTileGlow(lastMove.to.r, lastMove.to.c, 0xE8C94F, 0.42);
      }

      if (hintMove) {
        addTileGlow(hintMove.from.r, hintMove.from.c, 0x38A3E8, 0.5, 0.01);
        addTileGlow(hintMove.to.r, hintMove.to.c, 0x38A3E8, 0.58, 0.01);
      }

      if (selected) {
        addTileGlow(selected.r, selected.c, 0xF5B73B, 0.55, 0.012);
      }

      if (checkKing) {
        addTileGlow(checkKing.r, checkKing.c, 0xEF4444, 0.72, 0.014);
      }

      for (const t of legalTargets) {
        const pos = this.squareToWorld(t.r, t.c);
        if (t.isCapture) {
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.35, 0.46, 32),
            new THREE.MeshBasicMaterial({ color: 0xEF4444, transparent: true, opacity: 0.85, depthWrite: false })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(pos.x, 0.018, pos.z);
          this.overlayGroup.add(ring);
        } else {
          const dot = new THREE.Mesh(
            new THREE.CircleGeometry(0.16, 24),
            new THREE.MeshBasicMaterial({ color: 0x22C55E, transparent: true, opacity: 0.78, depthWrite: false })
          );
          dot.rotation.x = -Math.PI / 2;
          dot.position.set(pos.x, 0.018, pos.z);
          this.overlayGroup.add(dot);
        }
      }
    }

    flashInvalid(r, c) {
      if (!this.ready) return;
      if (this.invalidFX) {
        this.boardRoot.remove(this.invalidFX.mesh);
        this.invalidFX = null;
      }
      const pos = this.squareToWorld(r, c);
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 0.95),
        new THREE.MeshBasicMaterial({ map: this.crossTex, transparent: true, opacity: 0.96, depthTest: false })
      );
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(pos.x, 0.08, pos.z);
      plane.renderOrder = 20;
      this.boardRoot.add(plane);

      this.invalidFX = {
        mesh: plane,
        startedAt: performance.now(),
        duration: 920,
        baseX: pos.x,
      };
    }

    startLoop() {
      const tick = (now) => {
        this.rafId = requestAnimationFrame(tick);
        if (this.contextLost || !this.renderer || !this.scene || !this.camera) return;
        const gl = this.renderer.getContext?.();
        if (gl && gl.isContextLost && gl.isContextLost()) {
          this.contextLost = true;
          return;
        }

        // Smooth flat surface slide animation (no frog-like jump/hop!)
        for (let i = this.animations.length - 1; i >= 0; i--) {
          const a = this.animations[i];
          const t = Math.min(1, (now - a.startedAt) / a.duration);
          const ease = 1 - Math.pow(1 - t, 3);
          a.mesh.position.x = a.fromX + (a.toX - a.fromX) * ease;
          a.mesh.position.z = a.fromZ + (a.toZ - a.fromZ) * ease;
          a.mesh.position.y = 0;
          if (t >= 1) {
            a.mesh.position.set(a.toX, 0, a.toZ);
            this.animations.splice(i, 1);
          }
        }

        // Illegal Move Red X shake & fade animation
        if (this.invalidFX) {
          const elapsed = now - this.invalidFX.startedAt;
          const p = Math.min(1, elapsed / this.invalidFX.duration);
          const shake = p < 0.35 ? Math.sin(elapsed * 0.055) * 0.1 * (1 - p / 0.35) : 0;
          this.invalidFX.mesh.position.x = this.invalidFX.baseX + shake;
          this.invalidFX.mesh.material.opacity = p < 0.65 ? 0.96 : 0.96 * (1 - (p - 0.65) / 0.35);
          if (p >= 1) {
            this.boardRoot.remove(this.invalidFX.mesh);
            this.invalidFX = null;
          }
        }

        // Smooth cinematic 180° camera orbit interpolation for Auto-Flip / Flip
        const angleDiff = this.targetAngleY - this.currentAngleY;
        if (Math.abs(angleDiff) > 0.002) {
          this.currentAngleY += angleDiff * 0.12;
          this.updateCamera(this.currentAngleY);
        } else if (angleDiff !== 0) {
          this.currentAngleY = this.targetAngleY;
          this.updateCamera(this.currentAngleY);
        }

        this.renderer.render(this.scene, this.camera);
      };
      this.rafId = requestAnimationFrame(tick);
    }
  }

  window.ChessBoard3D = ChessBoard3D;
})();
