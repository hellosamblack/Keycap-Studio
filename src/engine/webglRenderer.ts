import {
  CameraPreset,
  formatSpecDelta,
  formatSpecValue,
  getProfilePeak,
  getProfileRowMetrics,
  getRowCenterHeight,
  getSpacebarArch,
  getWallTop,
  GLOBAL_MAX_DISH,
  HoveredSpec,
  KeycapProfile,
  ROW_LABELS,
  ROW_PITCH,
  SPEC_COLUMNS,
  ViewMode,
} from '../data/profiles';
import {
  buildBoxMesh,
  buildKeycapMesh,
  CachedKeycap,
  MeshBuffers,
  sampleAxisSlice,
} from './geometry';
import { M4 } from './math4';

/** Arch rise in mm at the top of the convex spacebar topo ramp, shared by the shader and the legend */
const TOPO_ARCH_MAX = 1.5;

export interface RenderState {
  selectedProfiles: KeycapProfile[];
  mode: ViewMode;
  tiltDeg: number;
  focusRow: number;
  cutaway: boolean;
  showSpacebar: boolean;
  showTopo: boolean;
  showTopoLines: boolean;
  topoLineOpacity: number;
  showGuides: boolean;
  ortho: boolean;
  activeCam: CameraPreset;
  splitOverlay: boolean;
  splitUseTilt: boolean;
  splitSliceX: number;
  splitSliceZ: number;
  hoveredSpec: HoveredSpec | null;
  draggingProfileId: string | null;
}

interface ColAnimState {
  x: number;
  vx: number;
  y: number;
  vy: number;
  scaleY: number;
  vScaleY: number;
  splitX: number;
  splitVx: number;
  init3D: boolean;
  initSplit: boolean;
  morphFrom: KeycapProfile | null;
  morphProgress: number;
}

interface ExitingColState {
  profile: KeycapProfile;
  x: number;
  y: number;
  splitX: number;
  progress: number;
}

interface CameraState {
  yaw: number;
  pitch: number;
  dist: number;
  tx: number;
  ty: number;
  tz: number;
}

interface ResolvedHoverTarget {
  spec: HoveredSpec;
  profile: KeycapProfile;
  targetIdx: number;
  row: number;
  specDef: (typeof SPEC_COLUMNS)[number];
  keepColumnRows: boolean;
  forceCutaway: boolean;
}

interface HoverAnimState {
  rawSpec: HoveredSpec | null;
  rawHoldSec: number;
  displaySpec: HoveredSpec | null;
  engaged: boolean;
  presence: number;
  drawProgress: number;
  camFocus: number;
  camSuppressed: boolean;
  smoothAnchorX: number | null;
  smoothAnchorY: number | null;
  smoothCardX: number | null;
  smoothCardY: number | null;
  last2DAxis: 'side' | 'front' | null;
  capAlpha: Map<string, number>;
  splitDim: Map<string, number>;
  pulseT: number;
  reducedMotion: boolean;
}

function easeOutCubic(u: number): number {
  const c = Math.max(0, Math.min(1, u));
  const inv = 1 - c;
  return 1 - inv * inv * inv;
}

function easeInOutCubic(u: number): number {
  const c = Math.max(0, Math.min(1, u));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutBack(u: number): number {
  const c = Math.max(0, Math.min(1, u));
  const c1 = 1.45;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

function shortestAngleDelta(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function sameHoveredSpec(a: HoveredSpec | null, b: HoveredSpec | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.specId === b.specId && a.profileId === b.profileId;
}

/** Instrument dark-theme token values. Canvas 2D cannot read CSS variables, so keep these in step with the design system. */
const HUD = {
  sans: '600 14px "Mona Sans", system-ui, sans-serif',
  mono: '400 14px "IBM Plex Mono", ui-monospace, monospace',
  surface: '#1D2023',
  ink: '#E4E7E9',
  muted: '#9AA3A9',
  accent: '#8FBFCF',
};

function lerpHex(hexA: string, hexB: string, t: number, alpha = 1): string {
  const c = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * c);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * c);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * c);
  return alpha >= 0.999 ? `rgb(${r},${g},${bl})` : `rgba(${r},${g},${bl},${alpha})`;
}

function hexToRgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function roundRectPath(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function rayIntersectsAABB(
  ro: [number, number, number],
  rd: [number, number, number],
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number,
  tMax: number
): boolean {
  let tmin = 0.001;
  let tmax = tMax;
  const mins = [minX, minY, minZ];
  const maxs = [maxX, maxY, maxZ];
  for (let a = 0; a < 3; a++) {
    if (Math.abs(rd[a]) < 1e-7) {
      if (ro[a] < mins[a] || ro[a] > maxs[a]) return false;
    } else {
      let t1 = (mins[a] - ro[a]) / rd[a];
      let t2 = (maxs[a] - ro[a]) / rd[a];
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return false;
    }
  }
  return tmax >= tmin;
}

export class KeycapRenderer {
  private glCanvas: HTMLCanvasElement;
  private hudCanvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext;
  private ctx: CanvasRenderingContext2D;

  private progSurf!: WebGLProgram;
  private sLoc!: Record<string, any>;
  private plateUnit!: MeshBuffers;
  private meshCache = new Map<string, CachedKeycap>();

  private state: RenderState;
  private cam: CameraState = { yaw: 0.68, pitch: 0.36, dist: 185, tx: 0, ty: 8.5, tz: 0 };
  private targetCam: CameraState = { yaw: 0.68, pitch: 0.36, dist: 185, tx: 0, ty: 8.5, tz: 0 };
  /** While true, a camera preset backs away as needed to fit the stage. Cleared once the user moves the camera. */
  private autoFit = true;
  private fitDist = 0;
  private orthoBlend = 0;
  private viewW = 1;
  private viewH = 1;
  private dpr = 1;
  private dragging = false;
  private mouseX = -1;
  private mouseY = -1;
  private rafId = 0;
  private contextLost = false;
  private disposed = false;

  // Per-profile spring + GPU vertex morph animation state for smooth reordering & preset transitions
  private colAnims = new Map<string, ColAnimState>();
  private exitingCols: ExitingColState[] = [];
  private lastSelectedProfiles: KeycapProfile[] = [];
  private lastSelectedKey = '';
  private animatedPlateW: number | null = null;
  private lastFrameTime = performance.now();
  private lastFocusRow = 3;
  private rowMorphFrom: number | null = null;
  private rowMorphProgress = 1;

  // Smooth hover-intent, animated CAD leaders, temporary 3D camera focus, and geometry isolation
  private hoverAnim: HoverAnimState = {
    rawSpec: null,
    rawHoldSec: 0,
    displaySpec: null,
    engaged: false,
    presence: 0,
    drawProgress: 0,
    camFocus: 0,
    camSuppressed: false,
    smoothAnchorX: null,
    smoothAnchorY: null,
    smoothCardX: null,
    smoothCardY: null,
    last2DAxis: null,
    capAlpha: new Map(),
    splitDim: new Map(),
    pulseT: 1,
    reducedMotion:
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  };

  constructor(glCanvas: HTMLCanvasElement, hudCanvas: HTMLCanvasElement, initialState: RenderState) {
    this.glCanvas = glCanvas;
    this.hudCanvas = hudCanvas;
    this.state = initialState;
    this.orthoBlend = initialState.ortho ? 1 : 0;
    this.lastFocusRow = initialState.focusRow;

    const gl = glCanvas.getContext('webgl', {
      antialias: true,
      alpha: true,
      premultipliedAlpha: false,
    });
    const ctx = hudCanvas.getContext('2d');
    if (!gl || !ctx) {
      throw new Error('WebGL rendering context unavailable');
    }
    this.gl = gl;
    this.ctx = ctx;

    this.initGL();
    this.loop();
  }

  private initGL() {
    const gl = this.gl;
    const hasDeriv = !!gl.getExtension('OES_standard_derivatives');

    const vsSurf = `
      attribute vec3 aPos;
      attribute vec3 aNorm;
      attribute vec2 aMeta;
      attribute vec3 aPosFrom;
      attribute vec3 aNormFrom;
      attribute vec2 aMetaFrom;
      uniform float uMorphT;
      uniform mat4 uModel;
      uniform mat4 uView;
      uniform mat4 uProj;
      uniform mat3 uNormMat;
      varying vec3 vNorm;
      varying vec3 vWorldPos;
      varying vec2 vMeta;
      void main() {
        vec3 mPos = mix(aPosFrom, aPos, uMorphT);
        vec3 rawNorm = mix(aNormFrom, aNorm, uMorphT);
        float nLen = length(rawNorm);
        vec3 mNorm = nLen > 0.0001 ? rawNorm / nLen : aNorm;
        vec2 mMeta = mix(aMetaFrom, aMeta, uMorphT);
        vec4 wp = uModel * vec4(mPos, 1.0);
        vWorldPos = wp.xyz;
        vNorm = normalize(uNormMat * mNorm);
        vMeta = mMeta;
        gl_Position = uProj * uView * wp;
      }
    `;

    const fsSurf = `
      ${hasDeriv ? '#extension GL_OES_standard_derivatives : enable' : ''}
      precision mediump float;
      varying vec3 vNorm;
      varying vec3 vWorldPos;
      varying vec2 vMeta;
      uniform vec3 uColor;
      uniform float uAlpha;
      uniform float uShininess;
      uniform float uSpec;
      uniform vec3 uEye;
      uniform float uEmissive;
      uniform float uTopoOn;
      uniform float uTopoLines;
      uniform float uTopoLineOpacity;
      uniform float uMaxTopo;

      vec3 topoRamp(float dNorm) {
        // High-sensitivity negative-elevation palette tuned to clearly distinguish
        // shallow (0.3-0.7mm), medium (0.7-1.1mm), and deep (1.2-1.85mm) keycap dishes.
        float t = clamp(dNorm, 0.0, 1.0);
        vec3 c0 = vec3(0.96, 0.90, 0.72); // rim crest (0.0mm)
        vec3 c1 = vec3(0.24, 0.84, 0.70); // shallow (~0.25mm)
        vec3 c2 = vec3(0.14, 0.56, 0.92); // mid (~0.60mm)
        vec3 c3 = vec3(0.38, 0.24, 0.80); // deep (~1.05mm)
        vec3 c4 = vec3(0.84, 0.16, 0.58); // deepest (GLOBAL_MAX_DISH)
        if (t < 0.22) return mix(c0, c1, t / 0.22);
        if (t < 0.48) return mix(c1, c2, (t - 0.22) / 0.26);
        if (t < 0.76) return mix(c2, c3, (t - 0.48) / 0.28);
        return mix(c3, c4, (t - 0.76) / 0.24);
      }

      void main() {
        vec3 N = normalize(vNorm);
        vec3 V = normalize(uEye - vWorldPos);
        vec3 L1 = normalize(vec3(0.52, 0.80, 0.60));
        vec3 L2 = normalize(vec3(-0.70, 0.45, -0.35));
        vec3 L3 = normalize(vec3(0.10, 0.55, -0.88));

        float diff1 = max(dot(N, L1), 0.0);
        float diff2 = max(dot(N, L2), 0.0);
        float rim   = pow(1.0 - max(dot(N, V), 0.0), 3.0) * max(0.35, dot(N, L3) * 0.6 + 0.4);
        vec3 H1 = normalize(L1 + V);
        float spec1 = pow(max(dot(N, H1), 0.0), uShininess) * uSpec;

        vec3 baseCol = uColor;
        float extraEm = uEmissive;

        if (uTopoOn > 0.5 && vMeta.y > 0.15) {
          float depthVal = vMeta.x;
          vec3 bandCol;
          if (depthVal < -0.02) {
            // Convex spacebar positive elevation crest
            bandCol = mix(vec3(0.95, 0.84, 0.54), vec3(0.96, 0.52, 0.28), clamp(-depthVal / ${TOPO_ARCH_MAX.toFixed(2)}, 0.0, 1.0));
          } else {
            // Boosted negative (concave) dish sensitivity via sub-linear gamma 0.66
            float lin = clamp(depthVal / uMaxTopo, 0.0, 1.0);
            float sens = pow(lin, 0.66);
            bandCol = topoRamp(sens);
          }

          float topoMix = clamp(vMeta.y, 0.0, 1.0);
          baseCol = mix(baseCol, bandCol, topoMix * 0.92);

          if (uTopoLines > 0.5 && uTopoLineOpacity > 0.01) {
            float minorStep = depthVal / 0.20;
            float majorStep = depthVal / 0.60;
            float distMin = abs(fract(minorStep + 0.5) - 0.5);
            float distMaj = abs(fract(majorStep + 0.5) - 0.5);
            ${
              hasDeriv
                ? `
              float fwMin = max(fwidth(minorStep), 0.008);
              float fwMaj = max(fwidth(majorStep), 0.004);
              float lineMin = 1.0 - smoothstep(fwMin * 0.65, fwMin * 1.45, distMin);
              float lineMaj = 1.0 - smoothstep(fwMaj * 0.85, fwMaj * 1.9, distMaj);
            `
                : `
              float lineMin = 1.0 - smoothstep(0.035, 0.08, distMin);
              float lineMaj = 1.0 - smoothstep(0.025, 0.06, distMaj);
            `
            }
            // Subtle adjustable contour transparency
            baseCol = mix(baseCol, vec3(0.06, 0.08, 0.12), lineMin * topoMix * uTopoLineOpacity * 0.55);
            baseCol = mix(baseCol, vec3(1.0, 1.0, 1.0), lineMaj * topoMix * uTopoLineOpacity * 0.85);
          }
          extraEm += topoMix * 0.14;
        }

        float hemi = N.y * 0.5 + 0.5;
        vec3 amb = mix(vec3(0.14, 0.16, 0.21), vec3(0.36, 0.39, 0.46), hemi);
        vec3 lit = baseCol * (amb + diff1 * vec3(0.95, 0.93, 0.90) * 0.72 + diff2 * vec3(0.58, 0.68, 0.88) * 0.34);
        lit += vec3(1.0, 0.99, 0.97) * spec1;
        lit += mix(baseCol, vec3(1.0), 0.45) * rim * 0.35;
        lit += baseCol * extraEm;

        gl_FragColor = vec4(clamp(lit, 0.0, 1.0), uAlpha);
      }
    `;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(s));
      }
      return s;
    };

    const p = gl.createProgram()!;
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vsSurf));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fsSurf));
    gl.linkProgram(p);
    this.progSurf = p;

    this.sLoc = {
      aPos: gl.getAttribLocation(this.progSurf, 'aPos'),
      aNorm: gl.getAttribLocation(this.progSurf, 'aNorm'),
      aMeta: gl.getAttribLocation(this.progSurf, 'aMeta'),
      aPosFrom: gl.getAttribLocation(this.progSurf, 'aPosFrom'),
      aNormFrom: gl.getAttribLocation(this.progSurf, 'aNormFrom'),
      aMetaFrom: gl.getAttribLocation(this.progSurf, 'aMetaFrom'),
      uMorphT: gl.getUniformLocation(this.progSurf, 'uMorphT'),
      uModel: gl.getUniformLocation(this.progSurf, 'uModel'),
      uView: gl.getUniformLocation(this.progSurf, 'uView'),
      uProj: gl.getUniformLocation(this.progSurf, 'uProj'),
      uNormMat: gl.getUniformLocation(this.progSurf, 'uNormMat'),
      uColor: gl.getUniformLocation(this.progSurf, 'uColor'),
      uAlpha: gl.getUniformLocation(this.progSurf, 'uAlpha'),
      uShininess: gl.getUniformLocation(this.progSurf, 'uShininess'),
      uSpec: gl.getUniformLocation(this.progSurf, 'uSpec'),
      uEye: gl.getUniformLocation(this.progSurf, 'uEye'),
      uEmissive: gl.getUniformLocation(this.progSurf, 'uEmissive'),
      uTopoOn: gl.getUniformLocation(this.progSurf, 'uTopoOn'),
      uTopoLines: gl.getUniformLocation(this.progSurf, 'uTopoLines'),
      uTopoLineOpacity: gl.getUniformLocation(this.progSurf, 'uTopoLineOpacity'),
      uMaxTopo: gl.getUniformLocation(this.progSurf, 'uMaxTopo'),
    };

    gl.enable(gl.DEPTH_TEST);
    this.meshCache.clear();
    this.plateUnit = buildBoxMesh(gl, 1, 1, 1);
  }

  public handleContextLost() {
    this.contextLost = true;
  }

  public handleContextRestored() {
    this.contextLost = false;
    this.initGL();
    this.resize(this.viewW, this.viewH);
  }

  public setState(next: RenderState) {
    const prevMode = this.state.mode;
    const prevRow = this.lastFocusRow;
    this.state = next;

    if (prevMode !== next.mode) {
      this.hoverAnim.smoothAnchorX = null;
      this.hoverAnim.smoothAnchorY = null;
      this.hoverAnim.smoothCardX = null;
      this.hoverAnim.smoothCardY = null;
      this.hoverAnim.last2DAxis = null;
      this.hoverAnim.camFocus = 0;
      this.rowMorphFrom = null;
      this.rowMorphProgress = 1;
    } else if (next.focusRow !== prevRow && next.mode === 'single') {
      this.rowMorphFrom = prevRow;
      this.rowMorphProgress = this.hoverAnim.reducedMotion ? 1 : 0;
    }
    this.lastFocusRow = next.focusRow;

    if (!sameHoveredSpec(next.hoveredSpec, this.hoverAnim.rawSpec)) {
      this.hoverAnim.rawSpec = next.hoveredSpec;
      this.hoverAnim.rawHoldSec = 0;
      if (next.hoveredSpec !== null) {
        this.hoverAnim.camSuppressed = false;
      }
    }
  }

  public resize(width: number, height: number) {
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    const nextW = Math.max(1, width);
    const nextH = Math.max(1, height);
    const pxW = Math.round(nextW * nextDpr);
    const pxH = Math.round(nextH * nextDpr);

    // Skip no-op resizes so WebGL/2D backing buffers aren't needlessly cleared
    if (pxW === this.glCanvas.width && pxH === this.glCanvas.height && nextDpr === this.dpr) {
      return;
    }

    this.dpr = nextDpr;
    this.viewW = nextW;
    this.viewH = nextH;
    this.glCanvas.width = pxW;
    this.glCanvas.height = pxH;
    this.hudCanvas.width = pxW;
    this.hudCanvas.height = pxH;
    if (!this.contextLost) {
      this.gl.viewport(0, 0, pxW, pxH);
      // Immediately re-render into the freshly allocated buffer so ResizeObserver never flashes blank
      this.render();
    }
  }

  private releaseHoverCamera(adoptCurrentCam: boolean) {
    if (adoptCurrentCam && this.hoverAnim.camFocus > 0.005) {
      this.targetCam = { ...this.cam };
    }
    this.hoverAnim.camFocus = 0;
    this.hoverAnim.camSuppressed = true;
  }

  public applyCameraPreset(preset: CameraPreset, selCount: number, mode: ViewMode) {
    this.releaseHoverCamera(false);
    this.autoFit = true;
    const isSingle = mode === 'single';
    const isOverlay = mode === 'overlay';
    const spreadDist = isSingle
      ? Math.max(56, selCount * 22 + 24)
      : isOverlay
      ? 152
      : Math.max(158, 130 + selCount * 15);

    if (preset === 'hero') {
      this.targetCam = { yaw: 0.72, pitch: 0.36, dist: spreadDist, tx: 0, ty: isSingle ? 7 : 8.5, tz: 0 };
    } else if (preset === 'side') {
      this.targetCam = { yaw: Math.PI * 0.5, pitch: 0.02, dist: spreadDist * 0.96, tx: 0, ty: isSingle ? 7 : 8.5, tz: 0 };
    } else if (preset === 'front') {
      this.targetCam = { yaw: 0.0, pitch: 0.06, dist: spreadDist * 0.98, tx: 0, ty: isSingle ? 7 : 9.5, tz: 0 };
    } else if (preset === 'top') {
      this.targetCam = { yaw: 0.0, pitch: Math.PI * 0.485, dist: spreadDist * 1.0, tx: 0, ty: 7.5, tz: 0 };
    }
  }

  public setDragging(val: boolean) {
    this.dragging = val;
    if (val) {
      this.releaseHoverCamera(true);
    }
  }

  /** Hands the camera to the user, starting from the fitted distance */
  private beginManualCamera() {
    if (this.autoFit) {
      this.targetCam.dist = Math.max(this.targetCam.dist, this.fitDist);
      this.autoFit = false;
    }
    this.releaseHoverCamera(true);
  }

  public orbitBy(dx: number, dy: number) {
    this.beginManualCamera();
    this.targetCam.yaw -= dx * 0.0072;
    this.targetCam.pitch = Math.max(-0.18, Math.min(Math.PI * 0.49, this.targetCam.pitch + dy * 0.0064));
  }

  public panBy(dx: number, dy: number) {
    this.beginManualCamera();
    const s = this.cam.dist * 0.0014;
    this.targetCam.tx -= dx * s * Math.cos(this.cam.yaw);
    this.targetCam.tz += dx * s * Math.sin(this.cam.yaw);
    this.targetCam.ty += dy * s;
  }

  public zoomBy(factor: number) {
    this.beginManualCamera();
    this.targetCam.dist = Math.max(36, Math.min(Math.max(460, this.fitDist), this.targetCam.dist * factor));
  }

  public setMousePos(x: number, y: number) {
    this.mouseX = x;
    this.mouseY = y;
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
  }

  private getActiveRows(): number[] {
    return this.state.showSpacebar ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4];
  }

  private getRowZ(r: number): number {
    if (this.state.mode === 'single') return 0;
    const centerIdx = this.state.showSpacebar ? 2.5 : 2.0;
    return (r - centerIdx) * ROW_PITCH;
  }

  private getCachedCap(profile: KeycapProfile, rowIdx: number, isConvex: boolean, cutaway: boolean): CachedKeycap {
    const key = `${profile.id}_${rowIdx}_${isConvex ? 1 : 0}_${cutaway ? 1 : 0}`;
    let cap = this.meshCache.get(key);
    if (!cap) {
      cap = buildKeycapMesh(this.gl, profile, rowIdx, isConvex, cutaway);
      this.meshCache.set(key, cap);
    }
    return cap;
  }

  private drawSurfMesh(
    mesh: MeshBuffers,
    modelMat: Float32Array,
    viewMat: Float32Array,
    projMat: Float32Array,
    color: [number, number, number],
    alpha: number,
    shininess: number,
    spec: number,
    eye: [number, number, number],
    emissive: number,
    topoOn: boolean,
    fromMesh: MeshBuffers | null = null,
    morphT = 1.0
  ) {
    const gl = this.gl;
    const sLoc = this.sLoc;
    const isMorphing = Boolean(fromMesh && fromMesh.count === mesh.count && morphT < 0.999);
    const src = isMorphing && fromMesh ? fromMesh : mesh;
    const tVal = isMorphing ? Math.max(0, Math.min(1, morphT)) : 1.0;

    gl.useProgram(this.progSurf);
    gl.enableVertexAttribArray(sLoc.aPos);
    gl.enableVertexAttribArray(sLoc.aNorm);
    gl.enableVertexAttribArray(sLoc.aMeta);
    gl.enableVertexAttribArray(sLoc.aPosFrom);
    gl.enableVertexAttribArray(sLoc.aNormFrom);
    gl.enableVertexAttribArray(sLoc.aMetaFrom);

    gl.uniform1f(sLoc.uMorphT, tVal);
    gl.uniformMatrix4fv(sLoc.uModel, false, modelMat);
    gl.uniformMatrix4fv(sLoc.uView, false, viewMat);
    gl.uniformMatrix4fv(sLoc.uProj, false, projMat);
    gl.uniformMatrix3fv(sLoc.uNormMat, false, M4.normalMat3(modelMat));
    gl.uniform3fv(sLoc.uColor, color);
    gl.uniform1f(sLoc.uAlpha, alpha);
    gl.uniform1f(sLoc.uShininess, shininess);
    gl.uniform1f(sLoc.uSpec, spec);
    gl.uniform3fv(sLoc.uEye, eye);
    gl.uniform1f(sLoc.uEmissive, emissive);
    gl.uniform1f(sLoc.uTopoOn, topoOn ? 1.0 : 0.0);
    gl.uniform1f(sLoc.uTopoLines, this.state.showTopoLines ? 1.0 : 0.0);
    gl.uniform1f(sLoc.uTopoLineOpacity, this.state.topoLineOpacity);
    gl.uniform1f(sLoc.uMaxTopo, GLOBAL_MAX_DISH);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vboPos);
    gl.vertexAttribPointer(sLoc.aPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vboNorm);
    gl.vertexAttribPointer(sLoc.aNorm, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vboMeta);
    gl.vertexAttribPointer(sLoc.aMeta, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, src.vboPos);
    gl.vertexAttribPointer(sLoc.aPosFrom, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, src.vboNorm);
    gl.vertexAttribPointer(sLoc.aNormFrom, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, src.vboMeta);
    gl.vertexAttribPointer(sLoc.aMetaFrom, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  private project(wp: [number, number, number], viewMat: Float32Array, projMat: Float32Array): [number, number, number] | null {
    const vc = M4.transformVec4(viewMat, [wp[0], wp[1], wp[2], 1]);
    const cc = M4.transformVec4(projMat, vc);
    if (Math.abs(cc[3]) < 1e-5) return null;
    return [((cc[0] / cc[3]) * 0.5 + 0.5) * this.viewW, ((-cc[1] / cc[3]) * 0.5 + 0.5) * this.viewH, cc[2] / cc[3]];
  }

  /** Name tag text; small stages show the name alone so neighbouring tags do not collide */
  private getTagText(p: KeycapProfile): string {
    if (this.viewW < 600 || this.viewH < 300) return p.name;
    const single = this.state.mode === 'single';
    if (this.state.showTopo) {
      return single && this.state.focusRow === 5
        ? `${p.name} · ${getSpacebarArch(p).toFixed(2)}mm arch`
        : `${p.name} · ${p.dishDepth.toFixed(2)}mm`;
    }
    return single ? `${p.name} · ${getRowCenterHeight(p, this.state.focusRow).toFixed(1)}mm` : p.name;
  }

  /** Label of a height guide; `primary` is set on the reference profile's own guide */
  private getGuideText(h: number, primary: KeycapProfile | null): string {
    const long = this.viewW >= 900;
    if (h === 0) return long ? '0 mm plate' : '0 mm';
    if (primary) {
      return long ? `${h.toFixed(1)} mm (${primary.name} ${ROW_LABELS[this.state.focusRow]})` : `${h.toFixed(1)} mm`;
    }
    return `${h.toFixed(1).replace(/\.0$/, '')} mm`;
  }

  /** Smallest camera distance at which the keycaps and their labels all fit on the stage from the preset angle */
  private computeFitDist(
    selected: KeycapProfile[],
    boardTiltMat: Float32Array,
    spacing: number,
    activeRows: number[],
    plateW: number,
    plateD: number
  ): number {
    const { yaw, pitch, tx, ty, tz } = this.targetCam;
    const { mode, activeCam, showGuides, focusRow, ortho } = this.state;
    const dir = [Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)];
    const right = [Math.cos(yaw), 0, -Math.sin(yaw)];
    const up = [dir[1] * right[2], dir[2] * right[0] - dir[0] * right[2], -dir[1] * right[0]];
    const tanH = Math.tan((19 * Math.PI) / 180);
    const tanW = (tanH * this.viewW) / this.viewH;
    let need = 0;
    const include = (x: number, y: number, z: number, padX = 8, padY = 8) => {
      const w = M4.transformVec4(boardTiltMat, [x, y, z, 1]);
      const rel = [w[0] - tx, w[1] - ty, w[2] - tz];
      const dot = (a: number[]) => a[0] * rel[0] + a[1] * rel[1] + a[2] * rel[2];
      const depth = ortho ? 0 : dot(dir);
      const roomX = Math.max(0.2, 1 - (2 * padX) / this.viewW);
      const roomY = Math.max(0.2, 1 - (2 * padY) / this.viewH);
      need = Math.max(
        need,
        depth + Math.abs(dot(right)) / (tanW * roomX),
        depth + Math.abs(dot(up)) / (tanH * roomY)
      );
    };

    const isSingle = mode === 'single';
    const ctx = this.ctx;
    ctx.save();
    ctx.font = HUD.sans;
    selected.forEach((p, idx) => {
      const x = mode === 'overlay' ? 0 : (idx - (selected.length - 1) * 0.5) * spacing;
      for (const r of isSingle ? [focusRow] : activeRows) {
        const z = this.getRowZ(r);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            include(x + (sx * p.baseW) / 2, 0, z + (sz * p.baseD) / 2);
            include(x + (sx * p.topW) / 2, p.heights[r] + 2, z + (sz * p.topD) / 2);
          }
        }
      }
      if (mode !== 'overlay') {
        const tagRow = isSingle ? focusRow : 0;
        const tagHalf = ctx.measureText(this.getTagText(p)).width * 0.5 + 12;
        include(x, p.heights[tagRow] + 5.5, isSingle ? 0 : this.getRowZ(0) - 2, tagHalf, 16);
      }
    });
    if (!isSingle) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) include(sx * (plateW / 2 + 0.9), -3.5, (sz * plateD) / 2);
      }
    }
    if (showGuides && (activeCam === 'side' || activeCam === 'front') && selected[0]) {
      const primaryH = getRowCenterHeight(selected[0], focusRow);
      ctx.font = HUD.mono;
      const labelW = ctx.measureText(this.getGuideText(primaryH, selected[0])).width + 14;
      const span = this.getGuideSpan(selected.length, spacing, activeRows);
      for (const h of [0, 16]) {
        if (activeCam === 'side') {
          include(0, h, span.z0, labelW);
          include(0, h, span.z1);
        } else {
          include(-span.x, h, isSingle ? 0 : this.getRowZ(focusRow), labelW);
        }
      }
    }
    ctx.restore();
    return need;
  }

  /** Ends of the height guides: z0 to z1 in the side view, -x to x in the front view */
  private getGuideSpan(count: number, spacing: number, activeRows: number[]): { x: number; z0: number; z1: number } {
    const isSingle = this.state.mode === 'single';
    return {
      x: (this.state.mode === 'overlay' ? 18 : Math.max(22, (count - 1) * spacing * 0.5 + 18)) + 6,
      z0: (isSingle ? -15 : this.getRowZ(activeRows[0]) - ROW_PITCH * 0.65) - 5,
      z1: (isSingle ? 15 : this.getRowZ(activeRows[activeRows.length - 1]) + ROW_PITCH * 0.65) + 6,
    };
  }

  private getColumnSpacing(count: number): number {
    if (this.state.mode === 'single') return 26.5;
    if (count <= 1) return 0;
    return count <= 3 ? 34 : count === 4 ? 30 : 27;
  }

  private getColAnim(id: string, fallbackX: number): {
    x: number;
    y: number;
    scaleY: number;
    splitX: number;
    morphFrom: KeycapProfile | null;
    morphT: number;
  } {
    const a = this.colAnims.get(id);
    if (!a) {
      return { x: fallbackX, y: 0, scaleY: 1, splitX: fallbackX, morphFrom: null, morphT: 1 };
    }
    return {
      x: a.x,
      y: a.y,
      scaleY: a.scaleY,
      splitX: a.splitX,
      morphFrom: a.morphFrom,
      morphT: a.morphFrom ? easeOutCubic(a.morphProgress) : 1,
    };
  }

  private syncSelectedTransition(selected: KeycapProfile[], spacing: number, splitSlotW: number) {
    const selectedKey = selected.map((p) => p.id).join(',');
    if (selectedKey === this.lastSelectedKey) return;

    const isOverlay = this.state.mode === 'overlay';
    const isSplit = this.state.mode === 'split';
    const prevList = this.lastSelectedProfiles;

    // Initial seed: snap straight to resting slots with zero jump
    if (this.lastSelectedKey === '' || prevList.length === 0) {
      this.colAnims.clear();
      this.exitingCols = [];
      selected.forEach((p, idx) => {
        const tx = isOverlay ? 0 : (idx - (selected.length - 1) * 0.5) * spacing;
        const tsx = this.state.splitOverlay ? 0 : (idx - (selected.length - 1) * 0.5) * splitSlotW;
        this.colAnims.set(p.id, {
          x: tx,
          vx: 0,
          y: 0,
          vy: 0,
          scaleY: 1,
          vScaleY: 0,
          splitX: tsx,
          splitVx: 0,
          init3D: !isSplit,
          initSplit: isSplit,
          morphFrom: null,
          morphProgress: 1,
        });
      });
      this.lastSelectedProfiles = selected;
      this.lastSelectedKey = selectedKey;
      return;
    }

    const nextIds = new Set(selected.map((p) => p.id));
    const prevIds = new Set(prevList.map((p) => p.id));
    const prevSpacing = this.getColumnSpacing(prevList.length);

    interface RemovedEntry {
      p: KeycapProfile;
      idx: number;
      x: number;
      vx: number;
      y: number;
      vy: number;
      splitX: number;
      splitVx: number;
      init3D: boolean;
      initSplit: boolean;
    }

    const removed: RemovedEntry[] = [];
    prevList.forEach((p, idx) => {
      if (nextIds.has(p.id)) return;
      const a = this.colAnims.get(p.id);
      const fallbackX = isOverlay ? 0 : (idx - (prevList.length - 1) * 0.5) * prevSpacing;
      const fallbackSplitX = this.state.splitOverlay ? 0 : (idx - (prevList.length - 1) * 0.5) * splitSlotW;
      removed.push({
        p,
        idx,
        x: a?.init3D ? a.x : fallbackX,
        vx: a?.vx ?? 0,
        y: a?.y ?? 0,
        vy: a?.vy ?? 0,
        splitX: a?.initSplit ? a.splitX : fallbackSplitX,
        splitVx: a?.splitVx ?? 0,
        init3D: a?.init3D ?? !isSplit,
        initSplit: a?.initSplit ?? isSplit,
      });
    });

    const added: { p: KeycapProfile; idx: number; targetX: number; targetSplitX: number }[] = [];
    selected.forEach((p, idx) => {
      if (prevIds.has(p.id)) return;
      added.push({
        p,
        idx,
        targetX: isOverlay ? 0 : (idx - (selected.length - 1) * 0.5) * spacing,
        targetSplitX: this.state.splitOverlay ? 0 : (idx - (selected.length - 1) * 0.5) * splitSlotW,
      });
    });

    const unusedRemoved = [...removed];

    if (added.length > 0 && unusedRemoved.length > 0) {
      // Pair each incoming keycap with the nearest vacated old keycap so existing keys morph in place!
      for (const a of added) {
        if (unusedRemoved.length > 0) {
          let bestIdx = 0;
          let bestDist = Infinity;
          for (let j = 0; j < unusedRemoved.length; j++) {
            const cand = unusedRemoved[j];
            const dist =
              isOverlay || (isSplit && this.state.splitOverlay)
                ? Math.abs(cand.idx - a.idx)
                : isSplit
                ? Math.abs(cand.splitX - a.targetSplitX)
                : Math.abs(cand.x - a.targetX);
            if (dist < bestDist) {
              bestDist = dist;
              bestIdx = j;
            }
          }
          const [matched] = unusedRemoved.splice(bestIdx, 1);
          this.colAnims.set(a.p.id, {
            x: matched.x,
            vx: matched.vx,
            y: matched.y,
            vy: matched.vy,
            scaleY: 1,
            vScaleY: 0,
            splitX: matched.splitX,
            splitVx: matched.splitVx,
            init3D: matched.init3D,
            initSplit: matched.initSplit,
            morphFrom: matched.p,
            morphProgress: 0,
          });
        } else {
          // Extra column when new preset has more profiles than the old preset: emerge + morph from nearest neighbor
          let donor = prevList[prevList.length - 1];
          let donorX = (prevList.length - 1 - (prevList.length - 1) * 0.5) * prevSpacing;
          let donorSplitX = (prevList.length - 1 - (prevList.length - 1) * 0.5) * splitSlotW;
          let bestD = Infinity;
          prevList.forEach((pp, pidx) => {
            const pa = this.colAnims.get(pp.id);
            const px = pa?.init3D ? pa.x : (pidx - (prevList.length - 1) * 0.5) * prevSpacing;
            const psx = pa?.initSplit ? pa.splitX : (pidx - (prevList.length - 1) * 0.5) * splitSlotW;
            const d = isSplit ? Math.abs(psx - a.targetSplitX) : Math.abs(px - a.targetX);
            if (d < bestD) {
              bestD = d;
              donor = pp;
              donorX = px;
              donorSplitX = psx;
            }
          });
          this.colAnims.set(a.p.id, {
            x: isOverlay ? 0 : a.targetX * 0.72 + donorX * 0.28,
            vx: 0,
            y: 0,
            vy: 0,
            scaleY: 0.12,
            vScaleY: 0,
            splitX: this.state.splitOverlay ? 0 : a.targetSplitX * 0.72 + donorSplitX * 0.28,
            splitVx: 0,
            init3D: !isSplit,
            initSplit: isSplit,
            morphFrom: donor,
            morphProgress: 0,
          });
        }
      }
    } else if (added.length > 0) {
      // User added individual profile(s) without removing any: smoothly rise up from the switch plate
      for (const a of added) {
        this.colAnims.set(a.p.id, {
          x: a.targetX,
          vx: 0,
          y: 0,
          vy: 0,
          scaleY: 0.05,
          vScaleY: 0,
          splitX: a.targetSplitX,
          splitVx: 0,
          init3D: !isSplit,
          initSplit: isSplit,
          morphFrom: null,
          morphProgress: 1,
        });
      }
    }

    // Any remaining removed profiles retract cleanly into the plate instead of vanishing abruptly
    for (const rem of unusedRemoved) {
      this.exitingCols.push({
        profile: rem.p,
        x: rem.x,
        y: rem.y,
        splitX: rem.splitX,
        progress: 0,
      });
    }

    // Prune animations for profiles no longer active
    for (const id of this.colAnims.keys()) {
      if (!nextIds.has(id)) {
        this.colAnims.delete(id);
      }
    }

    this.lastSelectedProfiles = selected;
    this.lastSelectedKey = selectedKey;
  }

  private stepColumnAnimations(
    selected: KeycapProfile[],
    spacing: number,
    targetPlateW: number,
    dt: number
  ) {
    const splitSlotW = this.state.splitOverlay ? 0 : 21.5;
    this.syncSelectedTransition(selected, spacing, splitSlotW);

    const dragId = this.state.draggingProfileId;
    const isOverlay = this.state.mode === 'overlay';
    const subSteps = dt > 0.02 ? 2 : 1;
    const subDt = dt / subSteps;
    const kX = 265;
    const cX = 29;
    const kY = 250;
    const cY = 26;
    const kS = 280;
    const cS = 28;
    const morphRate = 1 / 0.42;

    selected.forEach((p, idx) => {
      const targetX = isOverlay ? 0 : (idx - (selected.length - 1) * 0.5) * spacing;
      let anim = this.colAnims.get(p.id);
      if (!anim) {
        anim = {
          x: targetX,
          vx: 0,
          y: 0,
          vy: 0,
          scaleY: 1,
          vScaleY: 0,
          splitX: 0,
          splitVx: 0,
          init3D: true,
          initSplit: false,
          morphFrom: null,
          morphProgress: 1,
        };
        this.colAnims.set(p.id, anim);
      } else if (!anim.init3D) {
        anim.x = targetX;
        anim.vx = 0;
        anim.y = 0;
        anim.vy = 0;
        anim.init3D = true;
      }

      if (anim.morphFrom) {
        anim.morphProgress += dt * morphRate;
        if (anim.morphProgress >= 1) {
          anim.morphProgress = 1;
          anim.morphFrom = null;
        }
      }

      const isDragged = dragId === p.id;
      for (let s = 0; s < subSteps; s++) {
        const ax = (targetX - anim.x) * kX - anim.vx * cX;
        anim.vx += ax * subDt;
        anim.x += anim.vx * subDt;

        const aS = (1.0 - anim.scaleY) * kS - anim.vScaleY * cS;
        anim.vScaleY += aS * subDt;
        anim.scaleY = Math.max(0.02, anim.scaleY + anim.vScaleY * subDt);

        // Lift dragged column above the plate; add subtle clearance arc only for non-morphing reorder glides
        const travelArc = !dragId && !isOverlay && !anim.morphFrom ? Math.min(2.2, Math.abs(anim.vx) * 0.013) : 0;
        const targetY = isDragged ? (isOverlay ? 2.2 : 4.2) : travelArc;
        const ay = (targetY - anim.y) * kY - anim.vy * cY;
        anim.vy += ay * subDt;
        anim.y += anim.vy * subDt;
        if (anim.y < 0) {
          anim.y = 0;
          if (anim.vy < 0) anim.vy = 0;
        }
      }

      if (Math.abs(targetX - anim.x) < 0.005 && Math.abs(anim.vx) < 0.005) {
        anim.x = targetX;
        anim.vx = 0;
      }
      if (Math.abs(1 - anim.scaleY) < 0.002 && Math.abs(anim.vScaleY) < 0.005) {
        anim.scaleY = 1;
        anim.vScaleY = 0;
      }
      if (!isDragged && Math.abs(anim.y) < 0.005 && Math.abs(anim.vy) < 0.005 && Math.abs(anim.vx) < 0.05) {
        anim.y = 0;
        anim.vy = 0;
      }
    });

    // Advance exiting ghost columns
    if (this.exitingCols.length > 0) {
      const exitRate = 1 / 0.24;
      for (const ex of this.exitingCols) {
        ex.progress += dt * exitRate;
      }
      this.exitingCols = this.exitingCols.filter((ex) => ex.progress < 1);
    }

    if (this.animatedPlateW === null) {
      this.animatedPlateW = targetPlateW;
    } else {
      const alpha = 1 - Math.exp(-14 * dt);
      this.animatedPlateW += (targetPlateW - this.animatedPlateW) * alpha;
      if (Math.abs(targetPlateW - this.animatedPlateW) < 0.02) {
        this.animatedPlateW = targetPlateW;
      }
    }
  }

  private stepSplitColumnAnimations(selected: KeycapProfile[], slotW: number, dt: number) {
    const spacing3D = this.getColumnSpacing(selected.length);
    this.syncSelectedTransition(selected, spacing3D, slotW);

    const subSteps = dt > 0.02 ? 2 : 1;
    const subDt = dt / subSteps;
    const kX = 265;
    const cX = 29;
    const kS = 280;
    const cS = 28;
    const morphRate = 1 / 0.42;

    selected.forEach((p, idx) => {
      const targetSplitX = this.state.splitOverlay ? 0 : (idx - (selected.length - 1) * 0.5) * slotW;
      let anim = this.colAnims.get(p.id);
      if (!anim) {
        anim = {
          x: 0,
          vx: 0,
          y: 0,
          vy: 0,
          scaleY: 1,
          vScaleY: 0,
          splitX: targetSplitX,
          splitVx: 0,
          init3D: false,
          initSplit: true,
          morphFrom: null,
          morphProgress: 1,
        };
        this.colAnims.set(p.id, anim);
      } else if (!anim.initSplit) {
        anim.splitX = targetSplitX;
        anim.splitVx = 0;
        anim.initSplit = true;
      }

      if (anim.morphFrom) {
        anim.morphProgress += dt * morphRate;
        if (anim.morphProgress >= 1) {
          anim.morphProgress = 1;
          anim.morphFrom = null;
        }
      }

      for (let s = 0; s < subSteps; s++) {
        const ax = (targetSplitX - anim.splitX) * kX - anim.splitVx * cX;
        anim.splitVx += ax * subDt;
        anim.splitX += anim.splitVx * subDt;

        const aS = (1.0 - anim.scaleY) * kS - anim.vScaleY * cS;
        anim.vScaleY += aS * subDt;
        anim.scaleY = Math.max(0.02, anim.scaleY + anim.vScaleY * subDt);
      }

      if (Math.abs(targetSplitX - anim.splitX) < 0.005 && Math.abs(anim.splitVx) < 0.005) {
        anim.splitX = targetSplitX;
        anim.splitVx = 0;
      }
      if (Math.abs(1 - anim.scaleY) < 0.002 && Math.abs(anim.vScaleY) < 0.005) {
        anim.scaleY = 1;
        anim.vScaleY = 0;
      }
    });

    if (this.exitingCols.length > 0) {
      const exitRate = 1 / 0.24;
      for (const ex of this.exitingCols) {
        ex.progress += dt * exitRate;
      }
      this.exitingCols = this.exitingCols.filter((ex) => ex.progress < 1);
    }
  }

  private resolveHoverTarget(
    spec: HoveredSpec | null,
    selected: KeycapProfile[]
  ): ResolvedHoverTarget | null {
    if (!spec || selected.length === 0) return null;
    const foundIdx = spec.profileId ? selected.findIndex((item) => item.id === spec.profileId) : 0;
    const targetIdx = foundIdx >= 0 ? foundIdx : 0;
    const profile = selected[targetIdx];
    const specDef = SPEC_COLUMNS.find((c) => c.id === spec.specId);
    if (!profile || !specDef) return null;

    let row = this.state.focusRow;
    if (spec.specId === 'peakH' && this.state.mode !== 'single' && this.state.mode !== 'split') {
      row = getProfilePeak(profile, row).rowIdx;
    }

    const keepColumnRows = spec.specId === 'sculpt' || spec.specId === 'availability';
    const forceCutaway = spec.specId === 'wallThick';

    return { spec, profile, targetIdx, row, specDef, keepColumnRows, forceCutaway };
  }

  private getCapIsoAlpha(profileId: string, rowIdx: number): number {
    return this.hoverAnim.capAlpha.get(`${profileId}:${rowIdx}`) ?? 1.0;
  }

  private getSplitDim(profileId: string): number {
    return this.hoverAnim.splitDim.get(profileId) ?? 1.0;
  }

  private stepHoverAnimation(selected: KeycapProfile[], activeRows: number[], dt: number) {
    const ha = this.hoverAnim;
    ha.rawHoldSec += dt;

    // Hover-intent debounce + exit grace so sweeping across rows or group dividers never flashes
    const entryDelay = 0.085;
    const switchDelay = 0.042;
    const exitGrace = 0.165;

    if (ha.rawSpec !== null) {
      if (!ha.engaged) {
        if (ha.rawHoldSec >= entryDelay) {
          ha.engaged = true;
          ha.displaySpec = ha.rawSpec;
          ha.drawProgress = 0;
          ha.pulseT = 0;
          ha.smoothAnchorX = null;
          ha.smoothAnchorY = null;
          ha.smoothCardX = null;
          ha.smoothCardY = null;
        }
      } else if (!sameHoveredSpec(ha.rawSpec, ha.displaySpec) && ha.rawHoldSec >= switchDelay) {
        ha.displaySpec = ha.rawSpec;
        ha.drawProgress = Math.min(ha.drawProgress, 0.34);
        ha.pulseT = 0;
      }
    } else if (ha.engaged && ha.rawHoldSec >= exitGrace) {
      ha.engaged = false;
    }

    const inDur = ha.reducedMotion ? 0.12 : 0.21;
    const outDur = ha.reducedMotion ? 0.12 : 0.19;
    ha.presence = ha.engaged
      ? Math.min(1, ha.presence + dt / inDur)
      : Math.max(0, ha.presence - dt / outDur);

    if (ha.engaged) {
      ha.drawProgress = Math.min(1, ha.drawProgress + dt / (ha.reducedMotion ? 0.14 : 0.26));
    }
    ha.pulseT = Math.min(1, ha.pulseT + dt / 0.56);

    const wantsCamFocus = ha.engaged && !ha.camSuppressed && this.state.mode !== 'split' && !ha.reducedMotion;
    ha.camFocus = wantsCamFocus
      ? Math.min(1, ha.camFocus + dt / 0.38)
      : Math.max(0, ha.camFocus - dt / 0.42);

    if (!ha.engaged && ha.presence <= 0.001) {
      ha.displaySpec = null;
      ha.smoothAnchorX = null;
      ha.smoothAnchorY = null;
      ha.smoothCardX = null;
      ha.smoothCardY = null;
      ha.last2DAxis = null;
    }

    const resolved = this.resolveHoverTarget(ha.displaySpec, selected);
    const activeIds = new Set(selected.map((p) => p.id));

    // Smoothly step per-keycap visibility in 3D so obstructing geometry fades away and returns gracefully
    const activeKeys = new Set<string>();
    const rowsToTrack = this.state.mode === 'single' ? [this.state.focusRow] : activeRows;
    for (const p of selected) {
      for (const r of rowsToTrack) {
        const key = `${p.id}:${r}`;
        activeKeys.add(key);
        const cur = ha.capAlpha.get(key) ?? 1.0;
        const isTarget =
          !ha.engaged ||
          !resolved ||
          (p.id === resolved.profile.id && (resolved.keepColumnRows || r === resolved.row));
        const targetVal = isTarget ? 1.0 : 0.0;
        const rate = targetVal < cur ? 13.0 : 8.5;
        let next = cur + (targetVal - cur) * (1 - Math.exp(-rate * dt));
        if (Math.abs(next - targetVal) < 0.008) next = targetVal;
        ha.capAlpha.set(key, next);
      }
    }
    for (const key of ha.capAlpha.keys()) {
      if (!activeKeys.has(key)) ha.capAlpha.delete(key);
    }

    // Smoothly step per-profile dimming for 2D Blueprint cross-sections
    for (const p of selected) {
      const cur = ha.splitDim.get(p.id) ?? 1.0;
      const isTarget = !ha.engaged || !resolved || p.id === resolved.profile.id;
      const targetDim = isTarget ? 1.0 : 0.16;
      let next = cur + (targetDim - cur) * (1 - Math.exp(-11.0 * dt));
      if (Math.abs(next - targetDim) < 0.006) next = targetDim;
      ha.splitDim.set(p.id, next);
    }
    for (const id of ha.splitDim.keys()) {
      if (!activeIds.has(id)) ha.splitDim.delete(id);
    }
  }

  private computeHoverCameraTarget(
    target: ResolvedHoverTarget,
    selected: KeycapProfile[],
    boardTiltMat: Float32Array,
    spacing: number
  ): CameraState {
    const p = target.profile;
    const r = target.row;
    const isSingle = this.state.mode === 'single';
    const isOverlay = this.state.mode === 'overlay';
    const fallbackColX = isOverlay ? 0 : (target.targetIdx - (selected.length - 1) * 0.5) * spacing;
    const colX = this.getColAnim(p.id, fallbackColX).x;
    const h = p.heights[r];

    const localFocus: [number, number, number] =
      target.keepColumnRows && !isSingle
        ? [colX, 7.8, 0]
        : [colX, h * 0.46, this.getRowZ(r)];
    const w = M4.transformVec4(boardTiltMat, [localFocus[0], localFocus[1], localFocus[2], 1]);

    let yaw = Math.PI * 0.5;
    let pitch = 0.04;
    let dist = 62;

    switch (target.spec.specId) {
      case 'contactH':
      case 'rowH':
      case 'peakH':
      case 'frontH':
      case 'rearH':
      case 'heightDiff':
        yaw = Math.PI * 0.5;
        pitch = 0.045;
        dist = 62;
        break;
      case 'topAngle':
      case 'deskAngle':
      case 'frontWallAngle':
      case 'rearWallAngle':
        yaw = Math.PI * 0.5;
        pitch = 0.03;
        dist = 60;
        break;
      case 'sideAngle':
        yaw = 0.0;
        pitch = 0.06;
        dist = 58;
        break;
      case 'topW':
        yaw = 0.0;
        pitch = 0.62;
        dist = 55;
        break;
      case 'dishDepth':
        yaw = p.dishType === 'spherical' ? 0.42 : 0.22;
        pitch = 0.36;
        dist = 52;
        break;
      case 'wallThick':
        // Aim straight into the exposed +X cutaway cross-section wall
        yaw = Math.PI * 0.5 - 0.24;
        pitch = 0.16;
        dist = 48;
        break;
      case 'sculpt':
        yaw = 1.12;
        pitch = 0.20;
        dist = isSingle ? 64 : 124;
        break;
      case 'availability':
      default:
        yaw = 0.64;
        pitch = 0.32;
        dist = isSingle ? 66 : 130;
        break;
    }

    return { yaw, pitch, dist, tx: w[0], ty: w[1], tz: w[2] };
  }

  private loop = () => {
    if (this.disposed) return;
    if (!this.contextLost) {
      this.render();
    }
    this.rafId = requestAnimationFrame(this.loop);
  };

  private render() {
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    const selected = this.state.selectedProfiles;
    if (this.state.mode === 'split') {
      this.renderSplitCrossSections(selected, dt);
      return;
    }

    const gl = this.gl;
    const tiltRad = (this.state.tiltDeg * Math.PI) / 180;
    const boardTiltMat = this.state.mode === 'single' ? M4.identity() : M4.rotX(tiltRad);
    const spacing = this.getColumnSpacing(selected.length);
    const totalW = this.state.mode === 'overlay' ? 0 : (selected.length - 1) * spacing;
    const activeRows = this.getActiveRows();

    const targetPlateW =
      this.state.mode === 'single'
        ? Math.max(30, totalW + 32)
        : this.state.mode === 'overlay'
        ? 32
        : totalW + 34;
    this.stepColumnAnimations(selected, spacing, targetPlateW, dt);
    this.stepHoverAnimation(selected, activeRows, dt);
    if (this.rowMorphFrom !== null) {
      this.rowMorphProgress += dt / 0.34;
      if (this.rowMorphProgress >= 1) {
        this.rowMorphProgress = 1;
        this.rowMorphFrom = null;
      }
    }
    const activeRowMorphFrom = this.state.mode === 'single' ? this.rowMorphFrom : null;
    const activeRowMorphT = activeRowMorphFrom !== null ? easeInOutCubic(this.rowMorphProgress) : 1.0;
    const plateW = this.animatedPlateW ?? targetPlateW;

    const hoverTarget = this.resolveHoverTarget(this.hoverAnim.displaySpec, selected);

    // Smoothly blend temporary diagnostic camera focus when hovering a spec
    if (this.autoFit) {
      const plateDepth = ROW_PITCH * activeRows.length + 6;
      this.fitDist = this.computeFitDist(selected, boardTiltMat, spacing, activeRows, targetPlateW, plateDepth);
    }
    const baseCam: CameraState = this.autoFit
      ? { ...this.targetCam, dist: Math.max(this.targetCam.dist, this.fitDist) }
      : this.targetCam;
    let goalCam = baseCam;
    if (
      !this.dragging &&
      !this.hoverAnim.camSuppressed &&
      hoverTarget &&
      this.hoverAnim.camFocus > 0.001
    ) {
      const hc = this.computeHoverCameraTarget(hoverTarget, selected, boardTiltMat, spacing);
      const t = easeInOutCubic(this.hoverAnim.camFocus);
      goalCam = {
        yaw: baseCam.yaw + shortestAngleDelta(baseCam.yaw, hc.yaw) * t,
        pitch: baseCam.pitch + (hc.pitch - baseCam.pitch) * t,
        // Portrait stages are narrower than tall, so close-ups back away to keep the cap's width in view
        dist: baseCam.dist + (hc.dist * Math.max(1, this.viewH / this.viewW) - baseCam.dist) * t,
        tx: baseCam.tx + (hc.tx - baseCam.tx) * t,
        ty: baseCam.ty + (hc.ty - baseCam.ty) * t,
        tz: baseCam.tz + (hc.tz - baseCam.tz) * t,
      };
    }

    const k = this.dragging ? 0.45 : 1 - Math.exp(-8.5 * dt);
    this.cam.yaw += shortestAngleDelta(this.cam.yaw, goalCam.yaw) * k;
    this.cam.pitch += (goalCam.pitch - this.cam.pitch) * k;
    this.cam.dist += (goalCam.dist - this.cam.dist) * k;
    this.cam.tx += (goalCam.tx - this.cam.tx) * k;
    this.cam.ty += (goalCam.ty - this.cam.ty) * k;
    this.cam.tz += (goalCam.tz - this.cam.tz) * k;

    // Concealed constant-framing exponential dolly-zoom between Perspective and Orthographic
    // so temporary close-ups settle into distortion-free Ortho during the camera glide.
    const hoverOrthoTarget =
      hoverTarget && !this.hoverAnim.camSuppressed && this.hoverAnim.camFocus > 0.001
        ? easeInOutCubic(this.hoverAnim.camFocus)
        : 0;
    const targetOrtho = this.state.ortho ? 1 : hoverOrthoTarget;
    const orthoK = 1 - Math.exp(-8.5 * dt);
    this.orthoBlend += (targetOrtho - this.orthoBlend) * orthoK;
    if (Math.abs(targetOrtho - this.orthoBlend) < 0.002) {
      this.orthoBlend = targetOrtho;
    }

    const cp = Math.cos(this.cam.pitch);
    const aspect = this.viewW / this.viewH;
    const baseFovDeg = 38;
    const minDollyFovDeg = 1.8;
    const halfH = this.cam.dist * Math.tan(((baseFovDeg * 0.5) * Math.PI) / 180);

    let eye: [number, number, number];
    let projMat: Float32Array;
    if (this.orthoBlend >= 0.995) {
      const orthoDist = halfH / Math.tan(((minDollyFovDeg * 0.5) * Math.PI) / 180);
      eye = [
        this.cam.tx + orthoDist * cp * Math.sin(this.cam.yaw),
        this.cam.ty + orthoDist * Math.sin(this.cam.pitch),
        this.cam.tz + orthoDist * cp * Math.cos(this.cam.yaw),
      ];
      projMat = M4.ortho(
        -halfH * aspect,
        halfH * aspect,
        -halfH,
        halfH,
        Math.max(1, orthoDist - 420),
        orthoDist + 520
      );
    } else if (this.orthoBlend <= 0.005) {
      eye = [
        this.cam.tx + this.cam.dist * cp * Math.sin(this.cam.yaw),
        this.cam.ty + this.cam.dist * Math.sin(this.cam.pitch),
        this.cam.tz + this.cam.dist * cp * Math.cos(this.cam.yaw),
      ];
      projMat = M4.perspective((baseFovDeg * Math.PI) / 180, aspect, 2, 900);
    } else {
      const fovDeg = baseFovDeg * Math.pow(minDollyFovDeg / baseFovDeg, this.orthoBlend);
      const fovRad = (fovDeg * Math.PI) / 180;
      const effDist = halfH / Math.tan(fovRad * 0.5);
      eye = [
        this.cam.tx + effDist * cp * Math.sin(this.cam.yaw),
        this.cam.ty + effDist * Math.sin(this.cam.pitch),
        this.cam.tz + effDist * cp * Math.cos(this.cam.yaw),
      ];
      projMat = M4.perspective(fovRad, aspect, Math.max(2, effDist - 360), effDist + 480);
    }

    const viewMat = M4.lookAt(eye, [this.cam.tx, this.cam.ty, this.cam.tz], [0, 1, 0]);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Draw opaque deck plate
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);

    const plateD = ROW_PITCH * activeRows.length + 6;

    if (this.state.mode !== 'single') {
      const plateModel = M4.mul(boardTiltMat, M4.mul(M4.translate(0, -1.75, 0), M4.scale(plateW, 3.5, plateD)));
      this.drawSurfMesh(this.plateUnit, plateModel, viewMat, projMat, [0.17, 0.18, 0.19], 1.0, 42, 0.32, eye, 0, false);

      // Symmetrical stepped side trim rails strictly outside plateW (zero coplanar faces -> zero Z-fighting)
      const railW = 0.85;
      const railH = 3.15;
      const railY = -3.5 + railH * 0.5;
      const stripL = M4.mul(
        boardTiltMat,
        M4.mul(M4.translate(-plateW * 0.5 - railW * 0.5 - 0.02, railY, 0), M4.scale(railW, railH, plateD))
      );
      const stripR = M4.mul(
        boardTiltMat,
        M4.mul(M4.translate(plateW * 0.5 + railW * 0.5 + 0.02, railY, 0), M4.scale(railW, railH, plateD))
      );
      this.drawSurfMesh(this.plateUnit, stripL, viewMat, projMat, [0.26, 0.28, 0.295], 1.0, 30, 0.24, eye, 0, false);
      this.drawSurfMesh(this.plateUnit, stripR, viewMat, projMat, [0.26, 0.28, 0.295], 1.0, 30, 0.24, eye, 0, false);
    } else {
      const plateModel = M4.mul(M4.translate(0, -1.4, 0), M4.scale(plateW, 2.8, 30));
      this.drawSurfMesh(this.plateUnit, plateModel, viewMat, projMat, [0.17, 0.18, 0.19], 1.0, 40, 0.3, eye, 0, false);
    }

    const drawSingleCap = (
      p: KeycapProfile,
      r: number,
      colX: number,
      colY: number,
      scaleY: number,
      alpha: number,
      allowTopo: boolean,
      useCutaway: boolean,
      morphFrom: KeycapProfile | null = null,
      morphT = 1.0,
      focusEmissive = 0.0
    ) => {
      if (alpha <= 0.01) return;
      const isDragged = this.state.draggingProfileId === p.id;
      const isProfileMorphing = Boolean(morphFrom && morphT < 0.999);
      const isRowMorphing =
        !isProfileMorphing &&
        activeRowMorphFrom !== null &&
        activeRowMorphFrom !== r &&
        activeRowMorphT < 0.999;

      const baseColor: [number, number, number] =
        isProfileMorphing && morphFrom
          ? [
              morphFrom.color[0] + (p.color[0] - morphFrom.color[0]) * morphT,
              morphFrom.color[1] + (p.color[1] - morphFrom.color[1]) * morphT,
              morphFrom.color[2] + (p.color[2] - morphFrom.color[2]) * morphT,
            ]
          : p.color;
      const shininess =
        isProfileMorphing && morphFrom
          ? morphFrom.shininess + (p.shininess - morphFrom.shininess) * morphT
          : p.shininess;
      const spec =
        isProfileMorphing && morphFrom ? morphFrom.spec + (p.spec - morphFrom.spec) * morphT : p.spec;

      const isConvex = r === 5;
      const z = this.getRowZ(r);
      const localMat =
        Math.abs(scaleY - 1) > 0.002
          ? M4.mul(M4.translate(colX, colY, z), M4.scale(1, scaleY, 1))
          : M4.translate(colX, colY, z);
      const modelMat = M4.mul(boardTiltMat, localMat);
      const cap = this.getCachedCap(p, r, isConvex, useCutaway);
      const fromCap =
        isProfileMorphing && morphFrom
          ? this.getCachedCap(morphFrom, r, isConvex, useCutaway)
          : isRowMorphing && activeRowMorphFrom !== null
          ? this.getCachedCap(p, activeRowMorphFrom, activeRowMorphFrom === 5, useCutaway)
          : null;
      const effMorphT = isProfileMorphing ? morphT : isRowMorphing ? activeRowMorphT : 1.0;

      const isRowHi = r === this.state.focusRow && this.state.mode === 'side-by-side';
      const tint: [number, number, number] = isRowHi
        ? [
            Math.min(1, baseColor[0] * 1.06 + 0.03),
            Math.min(1, baseColor[1] * 1.06 + 0.03),
            Math.min(1, baseColor[2] * 1.06 + 0.03),
          ]
        : baseColor;
      const em = (isRowHi ? 0.04 : 0.0) + (isDragged ? 0.08 : 0.0) + focusEmissive;

      this.drawSurfMesh(
        cap.outerMesh,
        modelMat,
        viewMat,
        projMat,
        tint,
        alpha,
        shininess,
        spec,
        eye,
        em,
        allowTopo,
        fromCap ? fromCap.outerMesh : null,
        effMorphT
      );

      if (useCutaway && cap.cutWallMesh) {
        const cutCol: [number, number, number] = [
          Math.min(1, tint[0] * 0.8 + 0.24),
          Math.min(1, tint[1] * 0.8 + 0.24),
          Math.min(1, tint[2] * 0.8 + 0.24),
        ];
        this.drawSurfMesh(
          cap.cutWallMesh,
          modelMat,
          viewMat,
          projMat,
          cutCol,
          alpha,
          14,
          0.1,
          eye,
          0.22 + focusEmissive,
          false,
          fromCap ? fromCap.cutWallMesh : null,
          effMorphT
        );
      }
    };

    const rowsToDraw = this.state.mode === 'single' ? [this.state.focusRow] : activeRows;
    const hoverPresence = easeOutCubic(this.hoverAnim.presence);

    if (this.state.mode === 'overlay' && selected.length > 1) {
      // True X-ray translucent overlay: during spec hover, boost the measured profile & ghost others
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);

      const focusProfileId = hoverTarget && hoverPresence > 0.02 ? hoverTarget.profile.id : null;
      const drawOrder: number[] = [];
      for (let i = selected.length - 1; i >= 0; i--) {
        if (selected[i].id !== focusProfileId) drawOrder.push(i);
      }
      if (focusProfileId) {
        const fIdx = selected.findIndex((p) => p.id === focusProfileId);
        if (fIdx >= 0) drawOrder.push(fIdx);
      }

      for (const i of drawOrder) {
        const p = selected[i];
        const anim = this.getColAnim(p.id, 0);
        const baseAlpha = i === 0 ? 0.46 : 0.34;
        for (const r of rowsToDraw) {
          const iso = this.getCapIsoAlpha(p.id, r);
          const isFocusCap =
            Boolean(hoverTarget) &&
            p.id === hoverTarget!.profile.id &&
            (hoverTarget!.keepColumnRows || r === hoverTarget!.row);
          const isSameRowOther =
            Boolean(hoverTarget) &&
            p.id !== hoverTarget!.profile.id &&
            (hoverTarget!.keepColumnRows || r === hoverTarget!.row);

          let alpha = baseAlpha;
          if (hoverTarget && hoverPresence > 0.005) {
            if (isFocusCap) {
              alpha = baseAlpha + (0.86 - baseAlpha) * hoverPresence;
            } else if (isSameRowOther) {
              alpha = baseAlpha * (1 - 0.78 * hoverPresence);
            } else {
              alpha = baseAlpha * iso;
            }
          }
          const useCutaway =
            this.state.cutaway ||
            Boolean(isFocusCap && hoverTarget?.forceCutaway && this.hoverAnim.presence > 0.12);
          const allowTopo = (i === 0 || isFocusCap) && this.state.showTopo;
          drawSingleCap(
            p,
            r,
            anim.x,
            anim.y,
            anim.scaleY,
            alpha,
            allowTopo,
            useCutaway,
            anim.morphFrom,
            anim.morphT,
            isFocusCap ? 0.05 * hoverPresence : 0
          );
        }
      }

      gl.disable(gl.CULL_FACE);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    } else {
      // Pass 1: Opaque keycaps (alpha >= 0.99)
      const translucentQueue: {
        p: KeycapProfile;
        r: number;
        x: number;
        y: number;
        scaleY: number;
        alpha: number;
        useCutaway: boolean;
        morphFrom: KeycapProfile | null;
        morphT: number;
      }[] = [];

      selected.forEach((p, idx) => {
        const fallbackX = (idx - (selected.length - 1) * 0.5) * spacing;
        const anim = this.getColAnim(p.id, fallbackX);
        for (const r of rowsToDraw) {
          const iso = this.getCapIsoAlpha(p.id, r);
          const isFocusCap =
            Boolean(hoverTarget) &&
            hoverPresence > 0.01 &&
            p.id === hoverTarget!.profile.id &&
            (hoverTarget!.keepColumnRows || r === hoverTarget!.row);
          const useCutaway =
            this.state.cutaway ||
            Boolean(isFocusCap && hoverTarget?.forceCutaway && this.hoverAnim.presence > 0.12);

          if (iso >= 0.99) {
            drawSingleCap(
              p,
              r,
              anim.x,
              anim.y,
              anim.scaleY,
              1.0,
              this.state.showTopo,
              useCutaway,
              anim.morphFrom,
              anim.morphT,
              isFocusCap ? 0.045 * hoverPresence : 0
            );
          } else if (iso > 0.01) {
            translucentQueue.push({
              p,
              r,
              x: anim.x,
              y: anim.y,
              scaleY: anim.scaleY,
              alpha: iso,
              useCutaway,
              morphFrom: anim.morphFrom,
              morphT: anim.morphT,
            });
          }
        }
      });

      // Pass 2: Smoothly fading non-focused keycaps & retracting removed columns
      if (translucentQueue.length > 0 || this.exitingCols.length > 0) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.BACK);

        for (const item of translucentQueue) {
          drawSingleCap(
            item.p,
            item.r,
            item.x,
            item.y,
            item.scaleY,
            item.alpha,
            this.state.showTopo,
            item.useCutaway,
            item.morphFrom,
            item.morphT
          );
        }

        for (const ex of this.exitingCols) {
          const e = easeOutCubic(ex.progress);
          const sY = Math.max(0.02, 1 - e);
          const a = Math.max(0, 1 - e);
          for (const r of rowsToDraw) {
            drawSingleCap(ex.profile, r, ex.x, ex.y, sY, a, this.state.showTopo, this.state.cutaway, null, 1.0);
          }
        }

        gl.disable(gl.CULL_FACE);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
    }

    const invBoardTiltMat = this.state.mode === 'single' ? M4.identity() : M4.rotX(-tiltRad);
    this.drawHUD(selected, boardTiltMat, invBoardTiltMat, viewMat, projMat, eye, spacing, activeRows, plateW, plateD, dt);
  }

  private drawHUD(
    selected: KeycapProfile[],
    boardTiltMat: Float32Array,
    invBoardTiltMat: Float32Array,
    viewMat: Float32Array,
    projMat: Float32Array,
    eye: [number, number, number],
    spacing: number,
    activeRows: number[],
    plateW: number,
    plateD: number,
    dt: number
  ) {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.viewW, this.viewH);
    const hoverTarget = this.resolveHoverTarget(this.hoverAnim.displaySpec, selected);
    const hoverPresence = easeOutCubic(this.hoverAnim.presence);

    // Keyboard-referenced millimeter elevation guides in Side / Front views (parallel to the tilted switch plate!)
    if (this.state.showGuides && (this.state.activeCam === 'side' || this.state.activeCam === 'front')) {
      const primary = selected[0];
      const primaryFocusH = primary ? Number(getRowCenterHeight(primary, this.state.focusRow).toFixed(1)) : 10;
      const baseHeights = [0, 5, 10, 15];
      if (primary && !baseHeights.some((bh) => Math.abs(bh - primaryFocusH) < 0.05)) {
        baseHeights.push(primaryFocusH);
      }
      baseHeights.sort((a, b) => a - b);
      // The reference guide is labelled first, then any other label with room beside those already placed
      if (primary) baseHeights.sort((a, b) => Number(b === primaryFocusH) - Number(a === primaryFocusH));
      const labelYs: number[] = [];

      const isSide = this.state.activeCam === 'side';
      const span = this.getGuideSpan(selected.length, spacing, activeRows);
      const frontRefZ = this.state.mode === 'single' ? 0 : this.getRowZ(this.state.focusRow);

      ctx.save();
      ctx.font = HUD.mono;

      // Draw perpendicular keyboard-normal ruler axis at the rear/left edge
      const maxGuideH = Math.max(16, ...baseHeights) + 1.5;
      const axisBotW = M4.transformVec4(
        boardTiltMat,
        isSide ? [0, 0, span.z0, 1] : [-span.x, 0, frontRefZ, 1]
      );
      const axisTopW = M4.transformVec4(
        boardTiltMat,
        isSide ? [0, maxGuideH, span.z0, 1] : [-span.x, maxGuideH, frontRefZ, 1]
      );
      const axisBotP = this.project([axisBotW[0], axisBotW[1], axisBotW[2]], viewMat, projMat);
      const axisTopP = this.project([axisTopW[0], axisTopW[1], axisTopW[2]], viewMat, projMat);
      if (axisBotP && axisTopP) {
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(axisBotP[0], axisBotP[1]);
        ctx.lineTo(axisTopP[0], axisTopP[1]);
        ctx.stroke();
      }

      for (const h of baseHeights) {
        const w0 = M4.transformVec4(
          boardTiltMat,
          isSide ? [0, h, span.z0, 1] : [-span.x, h, frontRefZ, 1]
        );
        const w1 = M4.transformVec4(
          boardTiltMat,
          isSide ? [0, h, span.z1, 1] : [span.x, h, frontRefZ, 1]
        );
        const p0 = this.project([w0[0], w0[1], w0[2]], viewMat, projMat);
        const p1 = this.project([w1[0], w1[1], w1[2]], viewMat, projMat);
        if (!p0 || !p1) continue;

        const isPrimaryRef = primary && Math.abs(h - primaryFocusH) < 0.05 && h > 0;
        ctx.strokeStyle =
          h === 0
            ? 'rgba(255,255,255,0.30)'
            : isPrimaryRef
            ? hexToRgba(primary.hex, 0.52)
            : 'rgba(255,255,255,0.12)';
        ctx.lineWidth = h === 0 ? 1.3 : 1;
        ctx.setLineDash(h === 0 ? [] : [4, 4]);
        ctx.beginPath();
        ctx.moveTo(p0[0], p0[1]);
        ctx.lineTo(p1[0], p1[1]);
        ctx.stroke();

        // Align label directly along the keyboard-tilted guide line on the left/back side
        const dx = p1[0] - p0[0];
        const dy = p1[1] - p0[1];
        const angle = Math.atan2(dy, dx);
        const leftPt = p0[0] <= p1[0] ? p0 : p1;
        const rightPt = leftPt === p0 ? p1 : p0;
        const label = this.getGuideText(h, isPrimaryRef ? primary : null);

        // When the user zooms or pans, slide the label along its line to keep it on the stage
        const labelW = ctx.measureText(label).width;
        const labelX = Math.max(leftPt[0], labelW + 10);
        const slope = (rightPt[1] - leftPt[1]) / Math.max(1, rightPt[0] - leftPt[0]);
        const labelY = leftPt[1] + (labelX - leftPt[0]) * slope;
        const labelStartY = labelY - labelW * slope;
        if (labelX > Math.min(rightPt[0], this.viewW)) continue;
        if (Math.min(labelY, labelStartY) < 12 || Math.max(labelY, labelStartY) > this.viewH - 12) continue;
        if (labelYs.some((y) => Math.abs(y - labelY) < 14)) continue;
        labelYs.push(labelY);

        ctx.save();
        ctx.translate(labelX, labelY);
        ctx.rotate(p0[0] <= p1[0] ? angle : angle + Math.PI);
        ctx.fillStyle = isPrimaryRef ? primary.hex : HUD.muted;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        if (labelX > leftPt[0]) {
          const textFill = ctx.fillStyle;
          ctx.fillStyle = HUD.surface;
          ctx.fillRect(-labelW - 9, -10, labelW + 6, 20);
          ctx.fillStyle = textFill;
        }
        ctx.fillText(label, -6, 0);
        ctx.restore();
      }
      ctx.restore();
    }

    // Centerline silhouette contours in Overlay or Cutaway mode (fade cleanly with geometry isolation)
    if (this.state.mode === 'overlay' || this.state.cutaway) {
      const rows = this.state.mode === 'single' ? [this.state.focusRow] : activeRows;
      ctx.save();
      selected.forEach((p, idx) => {
        const fallbackX = this.state.mode === 'overlay' ? 0 : (idx - (selected.length - 1) * 0.5) * spacing;
        const anim = this.getColAnim(p.id, fallbackX);
        const colX = anim.x;
        const colY = anim.y;
        const isMorphing = Boolean(anim.morphFrom && anim.morphT < 0.999);
        ctx.strokeStyle = isMorphing && anim.morphFrom ? lerpHex(anim.morphFrom.hex, p.hex, anim.morphT) : p.hex;
        ctx.lineWidth = idx === 0 ? 2.1 : 1.7;
        const baseAlpha = this.state.mode === 'overlay' ? 0.94 : 0.78;
        for (const r of rows) {
          const iso = this.getCapIsoAlpha(p.id, r);
          const isSameRowOther =
            this.state.mode === 'overlay' &&
            Boolean(hoverTarget) &&
            p.id !== hoverTarget!.profile.id &&
            (hoverTarget!.keepColumnRows || r === hoverTarget!.row);
          const lineAlpha = isSameRowOther
            ? baseAlpha * (1 - 0.82 * hoverPresence)
            : baseAlpha * iso;
          if (lineAlpha <= 0.02) continue;
          ctx.globalAlpha = lineAlpha;

          const isConvex = r === 5;
          const zRow = this.getRowZ(r);
          const cap = this.getCachedCap(p, r, isConvex, this.state.cutaway);
          const isRowMorphing =
            !isMorphing &&
            this.state.mode === 'single' &&
            this.rowMorphFrom !== null &&
            this.rowMorphFrom !== r &&
            this.rowMorphProgress < 0.999;
          const rowMorphT = isRowMorphing ? easeInOutCubic(this.rowMorphProgress) : 1;
          const fromCap =
            isMorphing && anim.morphFrom
              ? this.getCachedCap(anim.morphFrom, r, isConvex, this.state.cutaway)
              : isRowMorphing && this.rowMorphFrom !== null
              ? this.getCachedCap(p, this.rowMorphFrom, this.rowMorphFrom === 5, this.state.cutaway)
              : null;
          const sliceT = isMorphing ? anim.morphT : isRowMorphing ? rowMorphT : 1;
          ctx.beginPath();
          let started = false;
          const pts = cap.slice.outer;
          const fPts = fromCap && fromCap.slice.outer.length === pts.length ? fromCap.slice.outer : null;
          for (let k = 0; k < pts.length; k++) {
            const sz = fPts ? fPts[k][0] + (pts[k][0] - fPts[k][0]) * sliceT : pts[k][0];
            const sy = (fPts ? fPts[k][1] + (pts[k][1] - fPts[k][1]) * sliceT : pts[k][1]) * anim.scaleY;
            const world = M4.transformVec4(boardTiltMat, [colX + 0.05, colY + sy, zRow + sz, 1]);
            const pt = this.project([world[0], world[1], world[2]], viewMat, projMat);
            if (!pt) continue;
            if (!started) {
              ctx.moveTo(pt[0], pt[1]);
              started = true;
            } else {
              ctx.lineTo(pt[0], pt[1]);
            }
          }
          ctx.stroke();
        }
      });
      ctx.restore();
    }

    // Floating Profile Name Tags in 3D space (smoothly fade out during spec inspection so callout has center stage)
    const tagGlobalFade = 1 - hoverPresence;
    if (this.state.mode !== 'overlay' && tagGlobalFade > 0.02) {
      ctx.save();
      ctx.globalAlpha = tagGlobalFade;
      const firstRowZ = this.getRowZ(0);
      const tagRowMorphFrom = this.state.mode === 'single' ? this.rowMorphFrom : null;
      const tagRowMorphT = tagRowMorphFrom !== null ? easeInOutCubic(this.rowMorphProgress) : 1;
      selected.forEach((p, idx) => {
        const fallbackX = (idx - (selected.length - 1) * 0.5) * spacing;
        const anim = this.getColAnim(p.id, fallbackX);
        const colX = anim.x;
        const colY = anim.y;
        const isDragged = this.state.draggingProfileId === p.id;
        const isMorphing = Boolean(anim.morphFrom && anim.morphT < 0.999);
        const rowForTag = this.state.mode === 'single' ? this.state.focusRow : 0;
        const rawH =
          isMorphing && anim.morphFrom
            ? anim.morphFrom.heights[rowForTag] + (p.heights[rowForTag] - anim.morphFrom.heights[rowForTag]) * anim.morphT
            : tagRowMorphFrom !== null && tagRowMorphFrom !== rowForTag && tagRowMorphT < 0.999
            ? p.heights[tagRowMorphFrom] + (p.heights[rowForTag] - p.heights[tagRowMorphFrom]) * tagRowMorphT
            : p.heights[rowForTag];
        const tagH = rawH * anim.scaleY;
        const labelWorld: [number, number, number] =
          this.state.mode === 'single'
            ? [colX, colY + tagH + 5.2, 0]
            : (() => {
                const w = M4.transformVec4(boardTiltMat, [colX, colY + tagH + 5.5, firstRowZ - 2, 1]);
                return [w[0], w[1], w[2]];
              })();
        const pt = this.project(labelWorld, viewMat, projMat);
        if (!pt) return;

        const text = this.getTagText(p);

        ctx.font = HUD.sans;
        const tw = ctx.measureText(text).width;
        // Keep the whole tag on the stage while its keycap is in view
        if (pt[0] < 0 || pt[0] > this.viewW || pt[1] < 0 || pt[1] > this.viewH) return;
        const px = Math.max(4, Math.min(this.viewW - tw - 20, pt[0] - tw * 0.5 - 8));
        const py = Math.max(4, Math.min(this.viewH - 28, pt[1] - 11));

        const borderCol =
          isMorphing && anim.morphFrom
            ? lerpHex(anim.morphFrom.hex, p.hex, anim.morphT, isDragged || idx === 0 ? 1 : 0.72)
            : isDragged || idx === 0
            ? p.hex
            : hexToRgba(p.hex, 0.72);

        ctx.fillStyle = isDragged ? HUD.surface : HUD.surface;
        ctx.strokeStyle = borderCol;
        ctx.lineWidth = isDragged ? 2.0 : idx === 0 ? 1.5 : 1.1;
        roundRectPath(ctx, px, py, tw + 16, 24, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = HUD.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, px + tw * 0.5 + 8, py + 12.5);
      });
      ctx.restore();
    } else if (this.state.mode === 'overlay' && selected.length > 0) {
      // Compact color legend at top-right for Overlay mode so users can read each translucent profile
      const lx = this.viewW - 16;
      ctx.save();
      ctx.font = HUD.sans;
      // Below the depth scale when there is no room beside it
      const legendW = Math.max(...selected.map((p) => ctx.measureText(`${p.name} (Ref)`).width)) + 24;
      const besideScale = !this.state.showTopo || this.viewW >= 16 + 236 + 12 + legendW + 16;
      let yCur = besideScale ? 16 : this.state.showSpacebar ? 140 : 84;
      selected.forEach((p, idx) => {
        const label = idx === 0 ? `${p.name} (Ref)` : p.name;
        const tw = ctx.measureText(label).width + 24;
        const bx = lx - tw;
        ctx.fillStyle = HUD.surface;
        ctx.strokeStyle = idx === 0 ? p.hex : 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1;
        roundRectPath(ctx, bx, yCur, tw, 24, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = p.hex;
        ctx.fillRect(bx + 7, yCur + 8, 8, 8);
        ctx.fillStyle = HUD.ink;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + 19, yCur + 12.5);
        yCur += 28;
      });
      ctx.restore();
    }

    // Row index markers on BOTH left and right sides of the keyboard deck (including Single Key mode), occluded by keycaps & plate
    if (selected.length > 0) {
      const isSingleMode = this.state.mode === 'single';
      const markerRows = isSingleMode ? [this.state.focusRow] : activeRows;
      const deckDepth = isSingleMode ? 30 : plateD;
      const deckBottomY = isSingleMode ? -2.8 : -3.5;
      const labelEdgeX = plateW * 0.5 - 2.6;
      const sideXs = [-labelEdgeX, labelEdgeX];

      // Precompute camera ray origin/direction in board-local space for fast keycap occlusion testing
      const localEyeV = M4.transformVec4(invBoardTiltMat, [eye[0], eye[1], eye[2], 1]);
      const localEye: [number, number, number] = [localEyeV[0], localEyeV[1], localEyeV[2]];

      const camFwdW: [number, number, number] = [
        this.cam.tx - eye[0],
        this.cam.ty - eye[1],
        this.cam.tz - eye[2],
      ];
      const camFwdLen = Math.hypot(camFwdW[0], camFwdW[1], camFwdW[2]) || 1;
      const camFwdNorm: [number, number, number] = [
        camFwdW[0] / camFwdLen,
        camFwdW[1] / camFwdLen,
        camFwdW[2] / camFwdLen,
      ];
      const localFwdV = M4.transformVec4(invBoardTiltMat, [camFwdNorm[0], camFwdNorm[1], camFwdNorm[2], 0]);
      const localFwd: [number, number, number] = [localFwdV[0], localFwdV[1], localFwdV[2]];

      const isLabelOccluded = (lx: number, ly: number, lz: number): boolean => {
        let ro: [number, number, number];
        let rd: [number, number, number];
        let tMax: number;
        if (this.orthoBlend >= 0.995) {
          ro = [lx - localFwd[0] * 350, ly - localFwd[1] * 350, lz - localFwd[2] * 350];
          rd = localFwd;
          tMax = 349.6;
        } else {
          ro = localEye;
          rd = [lx - localEye[0], ly - localEye[1], lz - localEye[2]];
          tMax = 0.992;
        }

        // Check occlusion by the keyboard plate underside
        if (
          rayIntersectsAABB(
            ro,
            rd,
            -plateW * 0.5,
            deckBottomY,
            -deckDepth * 0.5,
            plateW * 0.5,
            -0.05,
            deckDepth * 0.5,
            tMax
          )
        ) {
          return true;
        }

        // Check occlusion by every keycap (two-tier AABB approximating tapered keycap hull)
        for (let idx = 0; idx < selected.length; idx++) {
          const p = selected[idx];
          const fallbackX = this.state.mode === 'overlay' ? 0 : (idx - (selected.length - 1) * 0.5) * spacing;
          const anim = this.getColAnim(p.id, fallbackX);
          const capX = anim.x;
          const capY = anim.y;
          const halfBW = p.baseW * 0.5;
          const halfBD = p.baseD * 0.5;
          const upperHW = (p.baseW + p.topW) * 0.25;
          const upperHD = (p.baseD + p.topD) * 0.25;

          for (const rowIdx of markerRows) {
            // Hidden keycaps during spec inspection should not occlude row markers
            if (this.getCapIsoAlpha(p.id, rowIdx) < 0.35) continue;
            const capZ = this.getRowZ(rowIdx);
            const h = p.heights[rowIdx];
            const zOff = rowIdx === 5 ? 0 : p.topZOff;
            const splitY = h * 0.52;

            if (
              rayIntersectsAABB(
                ro,
                rd,
                capX - halfBW,
                capY,
                capZ - halfBD,
                capX + halfBW,
                capY + splitY,
                capZ + halfBD,
                tMax
              ) ||
              rayIntersectsAABB(
                ro,
                rd,
                capX - upperHW,
                capY + splitY,
                capZ + zOff - upperHD,
                capX + upperHW,
                capY + h,
                capZ + zOff + upperHD,
                tMax
              )
            ) {
              return true;
            }
          }
        }
        return false;
      };

      ctx.save();
      ctx.font = HUD.mono;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const sideX of sideXs) {
        for (const r of markerRows) {
          const lz = this.getRowZ(r);
          const ly = 0.25;
          if (isLabelOccluded(sideX, ly, lz)) continue;
          const w = M4.transformVec4(boardTiltMat, [sideX, ly, lz, 1]);
          const pt = this.project([w[0], w[1], w[2]], viewMat, projMat);
          if (!pt) continue;
          if (pt[0] < 10 || pt[0] > this.viewW - 10 || pt[1] < 10 || pt[1] > this.viewH - 10) continue;
          const isFocusRowMarker = hoverTarget ? r === hoverTarget.row : r === this.state.focusRow;
          const markerAlpha = hoverTarget && !hoverTarget.keepColumnRows && !isFocusRowMarker
            ? 1 - 0.72 * hoverPresence
            : 1;
          ctx.globalAlpha = markerAlpha;
          ctx.fillStyle = isFocusRowMarker ? HUD.accent : HUD.muted;
          ctx.fillText(ROW_LABELS[r], pt[0], pt[1]);
        }
      }
      ctx.restore();
    }

    // Topographical depth scale legend (calibrated to the high-sensitivity negative depth curve)
    if (this.state.showTopo) {
      const onlySpacebar = this.state.mode === 'single' && this.state.focusRow === 5;
      const hasSpacebar = this.state.mode === 'single' ? onlySpacebar : this.state.showSpacebar;
      const linesTag = this.state.showTopoLines ? `${Math.round(this.state.topoLineOpacity * 100)}% lines` : null;
      const bx = 16;
      const by = 16;
      const bw = 236;
      const bh = hasSpacebar && !onlySpacebar ? 116 : 60;
      ctx.save();
      ctx.fillStyle = HUD.surface;
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      roundRectPath(ctx, bx, by, bw, bh, 4);
      ctx.fill();
      ctx.stroke();

      const drawScale = (y: number, title: string, stops: [number, string][], mid: string | null, max: string) => {
        const grad = ctx.createLinearGradient(bx + 10, 0, bx + bw - 10, 0);
        stops.forEach(([at, color]) => grad.addColorStop(at, color));
        ctx.fillStyle = grad;
        roundRectPath(ctx, bx + 10, y + 26, bw - 20, 6, 1);
        ctx.fill();

        ctx.fillStyle = HUD.ink;
        ctx.font = HUD.mono;
        ctx.textAlign = 'left';
        ctx.fillText(title, bx + 10, y + 18);
        ctx.fillStyle = HUD.muted;
        ctx.font = HUD.mono;
        ctx.fillText('0.0', bx + 10, y + 49);
        if (mid) {
          ctx.textAlign = 'center';
          ctx.fillText(mid, bx + bw * 0.48, y + 49);
        }
        ctx.textAlign = 'right';
        ctx.fillText(max, bx + bw - 10, y + 49);
      };

      if (!onlySpacebar) {
        drawScale(
          by,
          linesTag ? `Dish depth, ${linesTag}` : 'Dish depth',
          [
            [0.0, 'rgb(245,230,184)'],
            [0.22, 'rgb(61,214,179)'],
            [0.48, 'rgb(36,143,235)'],
            [0.76, 'rgb(97,61,204)'],
            [1.0, 'rgb(214,41,148)'],
          ],
          // Depth at the 48% stop, inverting the shader's 0.66 gamma
          `−${(GLOBAL_MAX_DISH * Math.pow(0.48, 1 / 0.66)).toFixed(2)}`,
          `−${GLOBAL_MAX_DISH.toFixed(2)} mm`
        );
      }
      if (hasSpacebar) {
        // Same colours as the convex branch of the topo shader
        drawScale(
          onlySpacebar ? by : by + 56,
          onlySpacebar && linesTag ? `Spacebar arch, ${linesTag}` : 'Spacebar arch',
          [
            [0.0, 'rgb(242,214,138)'],
            [1.0, 'rgb(245,133,71)'],
          ],
          null,
          `+${TOPO_ARCH_MAX.toFixed(2)} mm`
        );
      }
      ctx.restore();
    }

    // Animated CAD measurement highlight + leader when hovering a spec row or cell
    if (hoverTarget && this.hoverAnim.presence > 0.01 && selected.length > 0) {
      this.drawHoveredSpec3D(hoverTarget, selected, boardTiltMat, viewMat, projMat, spacing, dt);
    }
  }

  private drawDimLine2D(
    p0: [number, number],
    p1: [number, number],
    color: string,
    dashed = false,
    arrows = false,
    progress = 1,
    alpha = 1
  ) {
    const t = Math.max(0, Math.min(1, progress));
    if (t <= 0.005 || alpha <= 0.005) return;

    const ep: [number, number] = [
      p0[0] + (p1[0] - p0[0]) * t,
      p0[1] + (p1[1] - p0[1]) * t,
    ];

    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (dashed) {
      // High-contrast dark ink backing under dashes so surface reference lines pop on every keycap color & background
      ctx.strokeStyle = 'rgba(14, 18, 20, 0.78)';
      ctx.lineWidth = 3.1;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(ep[0], ep[1]);
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.lineWidth = 1.35;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(ep[0], ep[1]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(14, 18, 20, 0.92)';
      ctx.lineWidth = 4.6;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(ep[0], ep[1]);
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.lineWidth = 2.05;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(ep[0], ep[1]);
      ctx.stroke();
    }

    if (arrows) {
      const dx = ep[0] - p0[0];
      const dy = ep[1] - p0[1];
      const len = Math.hypot(dx, dy);
      if (len > 9) {
        const ux = dx / len;
        const uy = dy / len;
        const px = -uy;
        const py = ux;
        const head = Math.min(6.8, len * 0.32);
        const wing = 3.6;
        ctx.fillStyle = color;
        ctx.strokeStyle = 'rgba(14, 18, 20, 0.92)';
        ctx.lineWidth = 2.1;
        const tips: ([number, number] | null)[] = [
          t > 0.22 ? p0 : null,
          t > 0.52 ? ep : null,
        ];
        tips.forEach((tip, i) => {
          if (!tip) return;
          const sign = i === 0 ? 1 : -1;
          ctx.beginPath();
          ctx.moveTo(tip[0], tip[1]);
          ctx.lineTo(tip[0] + sign * ux * head + px * wing, tip[1] + sign * uy * head + py * wing);
          ctx.lineTo(tip[0] + sign * ux * head - px * wing, tip[1] + sign * uy * head - py * wing);
          ctx.closePath();
          ctx.stroke();
          ctx.fill();
        });
      }
    }
    ctx.restore();
  }

  private drawCalloutLeader(
    rawAx: number,
    rawAy: number,
    profileName: string,
    specLabel: string,
    valueText: string,
    colorHex: string,
    bounds: { x0: number; y0: number; x1: number; y1: number },
    dt: number
  ) {
    const ha = this.hoverAnim;
    const baseAlpha = easeOutCubic(ha.presence);
    if (baseAlpha <= 0.005) return;

    const ctx = this.ctx;
    ctx.save();

    // Measure callout badge size
    const headText = `${profileName} · ${specLabel}`;
    ctx.font = HUD.sans;
    const headW = ctx.measureText(headText).width;
    ctx.font = HUD.mono;
    const valW = ctx.measureText(valueText).width;

    const cardW = Math.max(122, Math.max(headW + 26, valW + 18));
    const cardH = 50;

    const targetDirX = rawAx + 38 + cardW > bounds.x1 - 8 ? -1 : 1;
    const targetDirY = rawAy - 30 - cardH * 0.5 < bounds.y0 + 10 ? 1 : -1;

    const rawEx = rawAx + targetDirX * 22;
    const rawEy = Math.max(
      bounds.y0 + cardH * 0.5 + 8,
      Math.min(bounds.y1 - cardH * 0.5 - 8, rawAy + targetDirY * 26)
    );
    const rawSx = rawEx + targetDirX * 14;
    const targetCx = Math.max(
      bounds.x0 + 8,
      Math.min(bounds.x1 - cardW - 8, targetDirX > 0 ? rawSx : rawSx - cardW)
    );
    const targetCy = Math.max(bounds.y0 + 8, Math.min(bounds.y1 - cardH - 8, rawEy - cardH * 0.5));

    // Smoothly glide anchor & callout card between specs instead of snapping
    if (ha.smoothAnchorX === null || ha.smoothAnchorY === null || ha.smoothCardX === null || ha.smoothCardY === null) {
      ha.smoothAnchorX = rawAx;
      ha.smoothAnchorY = rawAy;
      ha.smoothCardX = targetCx;
      ha.smoothCardY = targetCy;
    } else {
      const glideK = ha.reducedMotion ? 1 : 1 - Math.exp(-18 * dt);
      ha.smoothAnchorX += (rawAx - ha.smoothAnchorX) * glideK;
      ha.smoothAnchorY += (rawAy - ha.smoothAnchorY) * glideK;
      ha.smoothCardX += (targetCx - ha.smoothCardX) * glideK;
      ha.smoothCardY += (targetCy - ha.smoothCardY) * glideK;
    }

    const ax = ha.smoothAnchorX;
    const ay = ha.smoothAnchorY;
    const cardMidX = ha.smoothCardX + cardW * 0.5;
    const dirX = cardMidX >= ax ? 1 : -1;

    const drawT = ha.drawProgress;
    const anchorScale = 0.52 + 0.48 * easeOutBack(Math.min(1, drawT * 2.2));
    const lineT = easeOutCubic(Math.max(0, Math.min(1, (drawT - 0.1) / 0.56)));
    const cardT = easeOutCubic(Math.max(0, Math.min(1, (drawT - 0.24) / 0.52)));
    const slideOffset = ha.reducedMotion ? 0 : (1 - cardT) * 7 * dirX;

    const cx = ha.smoothCardX + slideOffset;
    const cy = ha.smoothCardY;
    const sx = dirX > 0 ? cx : cx + cardW;
    const ey = cy + cardH * 0.5;
    const ex = sx - dirX * 14;
    const leaderStroke = HUD.ink;

    // Expanding lock-in halo ring on fresh anchor acquisition
    if (!ha.reducedMotion && ha.pulseT < 0.99) {
      const pEase = easeOutCubic(ha.pulseT);
      const haloR = 5.5 + pEase * 12;
      ctx.save();
      ctx.globalAlpha = baseAlpha * (1 - pEase) * 0.55;
      ctx.strokeStyle = leaderStroke;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ax, ay, haloR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Progressive leader polyline trace from anchor -> elbow -> card shoulder
    if (lineT > 0.005) {
      const seg1Len = Math.hypot(ex - ax, ey - ay);
      const seg2Len = Math.hypot(sx - ex, 0);
      const totalLen = Math.max(0.001, seg1Len + seg2Len);
      const drawLen = totalLen * lineT;

      const tracePoly = () => {
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        if (drawLen <= seg1Len) {
          const f = drawLen / Math.max(0.001, seg1Len);
          ctx.lineTo(ax + (ex - ax) * f, ay + (ey - ay) * f);
        } else {
          ctx.lineTo(ex, ey);
          const f2 = (drawLen - seg1Len) / Math.max(0.001, seg2Len);
          ctx.lineTo(ex + (sx - ex) * Math.min(1, f2), ey);
        }
      };

      ctx.save();
      ctx.globalAlpha = baseAlpha;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(14, 18, 20, 0.90)';
      ctx.lineWidth = 3.8;
      tracePoly();
      ctx.stroke();

      ctx.strokeStyle = leaderStroke;
      ctx.lineWidth = 1.65;
      tracePoly();
      ctx.stroke();
      ctx.restore();
    }

    // Anchor target marker on the measurement point
    ctx.save();
    ctx.globalAlpha = baseAlpha;
    ctx.fillStyle = 'rgba(14, 18, 20, 0.88)';
    ctx.beginPath();
    ctx.arc(ax, ay, 6.2 * anchorScale, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = leaderStroke;
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.arc(ax, ay, 5.4 * anchorScale, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = colorHex;
    ctx.beginPath();
    ctx.arc(ax, ay, 2.4 * anchorScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Callout card
    const cardAlpha = baseAlpha * cardT;
    if (cardAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = cardAlpha;
      ctx.fillStyle = HUD.surface;
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = 1.3;
      roundRectPath(ctx, cx, cy, cardW, cardH, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = colorHex;
      ctx.fillRect(cx + 8, cy + 11.5, 7, 7);

      ctx.fillStyle = HUD.ink;
      ctx.font = HUD.sans;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(headText, cx + 19, cy + 15.5);

      ctx.fillStyle = HUD.ink;
      ctx.font = HUD.mono;
      ctx.fillText(valueText, cx + 8, cy + 35);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawHoveredSpec3D(
    target: ResolvedHoverTarget,
    selected: KeycapProfile[],
    boardTiltMat: Float32Array,
    viewMat: Float32Array,
    projMat: Float32Array,
    spacing: number,
    dt: number
  ) {
    const hover = target.spec;
    const targetIdx = target.targetIdx;
    const p = target.profile;
    const specDef = target.specDef;
    const r = target.row;

    const metrics = getProfileRowMetrics(p, r, this.state.tiltDeg);
    const valStr = formatSpecValue(hover.specId, metrics, p);
    const unitSuffix =
      specDef.unit === 'mm' ? ' mm' : specDef.unit === '°' || specDef.unit === 'tier' || specDef.unit === 'rows' ? '' : ` ${specDef.unit}`;
    let valueText = `${valStr}${unitSuffix}`;
    if (targetIdx > 0 && selected[0] && specDef.unit !== 'tier' && specDef.unit !== 'rows') {
      const refMetrics = getProfileRowMetrics(selected[0], r, this.state.tiltDeg);
      const delta = formatSpecDelta(hover.specId, metrics, refMetrics, p);
      valueText = `${valStr}${unitSuffix} (${delta.text} vs ${selected[0].name})`;
    }

    const fallbackColX = this.state.mode === 'overlay' ? 0 : (targetIdx - (selected.length - 1) * 0.5) * spacing;
    const colAnim = this.getColAnim(p.id, fallbackColX);
    const colX = colAnim.x;
    const colY = colAnim.y;
    const zRow = this.getRowZ(r);
    const zOff = r === 5 ? 0 : p.topZOff;
    const h = p.heights[r];
    const halfTW = p.topW * 0.5;
    const halfTD = p.topD * 0.5;
    const halfBW = p.baseW * 0.5;
    const halfBD = p.baseD * 0.5;
    const wallTop = getWallTop(p);

    const projLocal = (lx: number, ly: number, lz: number): [number, number] | null => {
      const w = M4.transformVec4(boardTiltMat, [colX + lx, colY + ly, zRow + lz, 1]);
      const pt = this.project([w[0], w[1], w[2]], viewMat, projMat);
      return pt ? [pt[0], pt[1]] : null;
    };

    const dimAlpha = easeOutCubic(this.hoverAnim.presence);
    const dimProg = easeOutCubic(Math.min(1, this.hoverAnim.drawProgress * 1.35));
    const drawDim = (a: [number, number] | null, b: [number, number] | null, c: string, dashed = false, arrows = false) => {
      if (a && b) this.drawDimLine2D(a, b, c, dashed, arrows, dimProg, dimAlpha);
    };

    let anchor: [number, number] | null = null;
    const col = p.hex;
    // Universal high-contrast CAD drafting palette (stands out cleanly against every keycap hue & topo overlay)
    const measCol = HUD.ink;
    const refCol = HUD.muted;
    const extZ = halfBD + 5.2;
    const extX = halfBW + 5.2;

    switch (hover.specId) {
      case 'contactH':
      case 'rowH': {
        // Dashed reference planes for top center surface & switch plate base extending beyond both key edges
        drawDim(projLocal(0, metrics[hover.specId], -extZ), projLocal(0, metrics[hover.specId], extZ), refCol, true);
        drawDim(projLocal(0, 0, -extZ), projLocal(0, 0, extZ), refCol, true);
        const bot = projLocal(0, 0, zOff);
        const top = projLocal(0, metrics[hover.specId], zOff);
        drawDim(bot, top, measCol, false, true);
        anchor = top;
        break;
      }
      case 'peakH': {
        const peak = getProfilePeak(p, r);
        const rimZ =
          r === peak.rowIdx
            ? peak.rimZ
            : (metrics.rearH >= metrics.frontH ? -halfTD : halfTD) + zOff;
        // Place along the camera-facing side rim crest so the dot lands squarely on the visible peak edge
        const crestX = Math.max(0, halfTW - p.topRadius * 0.25);
        // Dashed reference planes for peak crest & switch plate base extending beyond both key edges
        drawDim(projLocal(crestX, peak.height, -extZ), projLocal(crestX, peak.height, extZ), refCol, true);
        drawDim(projLocal(crestX, 0, -extZ), projLocal(crestX, 0, extZ), refCol, true);
        const bot = projLocal(crestX, 0, rimZ);
        const top = projLocal(crestX, peak.height, rimZ);
        drawDim(bot, top, measCol, false, true);
        anchor = top;
        break;
      }
      case 'frontH': {
        // Dashed reference planes for front rim & switch plate base extending beyond both key edges
        drawDim(projLocal(0, metrics.frontH, -extZ), projLocal(0, metrics.frontH, extZ), refCol, true);
        drawDim(projLocal(0, 0, -extZ), projLocal(0, 0, extZ), refCol, true);
        const bot = projLocal(0, 0, halfTD + zOff);
        const top = projLocal(0, metrics.frontH, halfTD + zOff);
        drawDim(bot, top, measCol, false, true);
        anchor = top;
        break;
      }
      case 'rearH': {
        // Dashed reference planes for rear rim & switch plate base extending beyond both key edges
        drawDim(projLocal(0, metrics.rearH, -extZ), projLocal(0, metrics.rearH, extZ), refCol, true);
        drawDim(projLocal(0, 0, -extZ), projLocal(0, 0, extZ), refCol, true);
        const bot = projLocal(0, 0, -halfTD + zOff);
        const top = projLocal(0, metrics.rearH, -halfTD + zOff);
        drawDim(bot, top, measCol, false, true);
        anchor = top;
        break;
      }
      case 'heightDiff': {
        // Dashed reference planes for BOTH rear rim & front rim extending beyond both key edges
        drawDim(projLocal(0, metrics.rearH, -extZ), projLocal(0, metrics.rearH, extZ), refCol, true);
        drawDim(projLocal(0, metrics.frontH, -extZ), projLocal(0, metrics.frontH, extZ), refCol, true);
        const rearLevel = projLocal(0, metrics.frontH, -halfTD + zOff);
        const rearRim = projLocal(0, metrics.rearH, -halfTD + zOff);
        drawDim(rearLevel, rearRim, measCol, false, true);
        anchor = rearRim;
        break;
      }
      case 'topAngle': {
        const slopePerZ = (metrics.frontH - metrics.rearH) / Math.max(0.01, p.topD);
        // Extended plate-parallel horizontal datum & extended top-face slope plane
        drawDim(projLocal(0, h, -extZ), projLocal(0, h, extZ), refCol, true);
        drawDim(
          projLocal(0, h + (-extZ - zOff) * slopePerZ, -extZ),
          projLocal(0, h + (extZ - zOff) * slopePerZ, extZ),
          refCol,
          true
        );
        const slope0 = projLocal(0, metrics.rearH, -halfTD + zOff);
        const slope1 = projLocal(0, metrics.frontH, halfTD + zOff);
        drawDim(slope0, slope1, measCol, false);
        anchor = projLocal(0, h, zOff);
        break;
      }
      case 'deskAngle': {
        const slopePerZ = (metrics.frontH - metrics.rearH) / Math.max(0.01, p.topD);
        const worldCtr = M4.transformVec4(boardTiltMat, [colX, colY + h, zRow + zOff, 1]);
        // In an unrotated view the desk rises toward +Z relative to the plate.
        const deskRise = this.state.mode === 'single' ? extZ * Math.tan(this.state.tiltDeg * Math.PI / 180) : 0;
        const desk0P = this.project([worldCtr[0], worldCtr[1] - deskRise, worldCtr[2] - extZ], viewMat, projMat);
        const desk1P = this.project([worldCtr[0], worldCtr[1] + deskRise, worldCtr[2] + extZ], viewMat, projMat);
        drawDim(
          desk0P ? [desk0P[0], desk0P[1]] : null,
          desk1P ? [desk1P[0], desk1P[1]] : null,
          HUD.accent,
          true
        );
        drawDim(
          projLocal(0, h + (-extZ - zOff) * slopePerZ, -extZ),
          projLocal(0, h + (extZ - zOff) * slopePerZ, extZ),
          refCol,
          true
        );
        const slope0 = projLocal(0, metrics.rearH, -halfTD + zOff);
        const slope1 = projLocal(0, metrics.frontH, halfTD + zOff);
        drawDim(slope0, slope1, measCol, false);
        anchor = projLocal(0, h, zOff);
        break;
      }
      case 'sideAngle': {
        const dx = wallTop.hw - halfBW;
        const dy = metrics.sideWallH;
        const extFrac = 3.2 / Math.max(1, Math.hypot(dx, dy));
        drawDim(projLocal(halfBW, -2.0, zOff), projLocal(halfBW, dy + 3.6, zOff), refCol, true);
        drawDim(
          projLocal(halfBW - dx * extFrac * 0.5, -dy * extFrac * 0.5, zOff),
          projLocal(wallTop.hw + dx * extFrac, dy + dy * extFrac, zOff),
          refCol,
          true
        );
        drawDim(projLocal(halfBW, 0, zOff), projLocal(wallTop.hw, dy, zOff), measCol, false);
        anchor = projLocal((halfBW + wallTop.hw) * 0.5, dy * 0.55, zOff);
        break;
      }
      case 'frontWallAngle': {
        const dz = wallTop.hd + zOff - halfBD;
        const dy = metrics.frontWallH;
        const extFrac = 3.2 / Math.max(1, Math.hypot(dz, dy));
        drawDim(projLocal(0, -2.0, halfBD), projLocal(0, dy + 3.6, halfBD), refCol, true);
        drawDim(
          projLocal(0, -dy * extFrac * 0.5, halfBD - dz * extFrac * 0.5),
          projLocal(0, dy + dy * extFrac, wallTop.hd + zOff + dz * extFrac),
          refCol,
          true
        );
        drawDim(projLocal(0, 0, halfBD), projLocal(0, dy, wallTop.hd + zOff), measCol, false);
        anchor = projLocal(0, dy * 0.55, (halfBD + wallTop.hd + zOff) * 0.5);
        break;
      }
      case 'rearWallAngle': {
        const dz = -wallTop.hd + zOff - -halfBD;
        const dy = metrics.rearWallH;
        const extFrac = 3.2 / Math.max(1, Math.hypot(dz, dy));
        drawDim(projLocal(0, -2.0, -halfBD), projLocal(0, dy + 3.6, -halfBD), refCol, true);
        drawDim(
          projLocal(0, -dy * extFrac * 0.5, -halfBD - dz * extFrac * 0.5),
          projLocal(0, dy + dy * extFrac, -wallTop.hd + zOff + dz * extFrac),
          refCol,
          true
        );
        drawDim(projLocal(0, 0, -halfBD), projLocal(0, dy, -wallTop.hd + zOff), measCol, false);
        anchor = projLocal(0, dy * 0.55, (-halfBD - wallTop.hd + zOff) * 0.5);
        break;
      }
      case 'dishDepth': {
        // Dashed reference planes for BOTH top rim & dish floor extending beyond both key edges
        drawDim(projLocal(-extX, h, zOff), projLocal(extX, h, zOff), refCol, true);
        drawDim(
          projLocal(-extX, h - metrics.dishDepth, zOff),
          projLocal(extX, h - metrics.dishDepth, zOff),
          refCol,
          true
        );
        const rimC = projLocal(0, h, zOff);
        const floorC = projLocal(0, h - metrics.dishDepth, zOff);
        drawDim(rimC, floorC, measCol, false, true);
        anchor = floorC;
        break;
      }
      case 'topW': {
        // Dashed vertical surface lines along BOTH left and right top edges extending above the cap
        drawDim(projLocal(-halfTW, Math.max(0, h - 3.2), zOff), projLocal(-halfTW, h + 3.8, zOff), refCol, true);
        drawDim(projLocal(halfTW, Math.max(0, h - 3.2), zOff), projLocal(halfTW, h + 3.8, zOff), refCol, true);
        const l0 = projLocal(-halfTW, metrics.rowH + 1.4, zOff);
        const r0 = projLocal(halfTW, metrics.rowH + 1.4, zOff);
        drawDim(l0, r0, measCol, false, true);
        anchor = projLocal(0, metrics.rowH + 1.4, zOff);
        break;
      }
      case 'wallThick': {
        // Measure directly across the exposed front cutaway cross-section wall at x = 0 with dashed outer/inner surface lines
        const tFrac = 0.32;
        const yMid = h * tFrac;
        const outerZ = halfBD * (1 - tFrac) + (halfTD + zOff) * tFrac;
        const wallDZ = (halfTD + zOff - halfBD) / Math.max(1, h);
        const yLo = Math.max(-1.2, yMid - 2.6);
        const yHi = Math.min(metrics.frontH + 1.8, yMid + 2.6);
        const zAt = (y: number) => halfBD + y * wallDZ;
        drawDim(projLocal(0.06, yLo, zAt(yLo)), projLocal(0.06, yHi, zAt(yHi)), refCol, true);
        drawDim(
          projLocal(0.06, yLo, zAt(yLo) - p.wallThick),
          projLocal(0.06, yHi, zAt(yHi) - p.wallThick),
          refCol,
          true
        );
        const outerPt = projLocal(0.06, yMid, outerZ);
        const innerPt = projLocal(0.06, yMid, outerZ - p.wallThick);
        drawDim(outerPt, innerPt, measCol, false, true);
        anchor = outerPt;
        break;
      }
      default: {
        anchor = projLocal(0, h, zOff);
        break;
      }
    }

    if (anchor) {
      this.drawCalloutLeader(
        anchor[0],
        anchor[1],
        p.name,
        specDef.shortLabel,
        valueText,
        col,
        {
          x0: 8,
          y0: 8,
          x1: this.viewW - 8,
          y1: this.viewH - 80,
        },
        dt
      );
    }
  }

  private drawHoveredSpec2D(
    target: ResolvedHoverTarget,
    panel: { x0: number; y0: number; w: number; h: number; axis: 'side' | 'front' },
    selected: KeycapProfile[],
    originX: number,
    originY: number,
    pxPerMM: number,
    slotW: number,
    tiltRad: number,
    r: number,
    dt: number
  ) {
    const hover = target.spec;
    const targetIdx = target.targetIdx;
    const p = target.profile;
    const specDef = target.specDef;

    const showOnSide =
      hover.specId === 'contactH' ||
      hover.specId === 'rowH' ||
      hover.specId === 'peakH' ||
      hover.specId === 'frontH' ||
      hover.specId === 'rearH' ||
      hover.specId === 'heightDiff' ||
      hover.specId === 'topAngle' ||
      hover.specId === 'deskAngle' ||
      hover.specId === 'frontWallAngle' ||
      hover.specId === 'rearWallAngle' ||
      hover.specId === 'wallThick' ||
      hover.specId === 'availability' ||
      hover.specId === 'sculpt';

    // Always draw Dish Depth consistently on the Front (Left/Right Coronal) plot for every profile
    // so comparing cylindrical (Cherry/OEM) and spherical (SA/MT3) never jumps between panels
    const showOnFront =
      hover.specId === 'sideAngle' ||
      hover.specId === 'topW' ||
      hover.specId === 'dishDepth';

    if ((panel.axis === 'side' && !showOnSide) || (panel.axis === 'front' && !showOnFront)) {
      return;
    }

    // Reset glide coordinates cleanly when switching between Side and Front panels
    if (this.hoverAnim.last2DAxis !== panel.axis) {
      this.hoverAnim.last2DAxis = panel.axis;
      this.hoverAnim.smoothAnchorX = null;
      this.hoverAnim.smoothAnchorY = null;
      this.hoverAnim.smoothCardX = null;
      this.hoverAnim.smoothCardY = null;
    }

    const metrics = getProfileRowMetrics(p, r, this.state.tiltDeg);
    const valStr = formatSpecValue(hover.specId, metrics, p);
    const unitSuffix =
      specDef.unit === 'mm' ? ' mm' : specDef.unit === '°' || specDef.unit === 'tier' || specDef.unit === 'rows' ? '' : ` ${specDef.unit}`;
    let valueText = `${valStr}${unitSuffix}`;
    if (targetIdx > 0 && selected[0] && specDef.unit !== 'tier' && specDef.unit !== 'rows') {
      const refMetrics = getProfileRowMetrics(selected[0], r, this.state.tiltDeg);
      const delta = formatSpecDelta(hover.specId, metrics, refMetrics, p);
      valueText = `${valStr}${unitSuffix} (${delta.text} vs ${selected[0].name})`;
    }

    const fallbackColMM = this.state.splitOverlay ? 0 : (targetIdx - (selected.length - 1) * 0.5) * slotW;
    const colMM = this.getColAnim(p.id, fallbackColMM).splitX;
    const halfBaseD = p.baseD * 0.5;
    const yLift = panel.axis === 'side' && tiltRad !== 0 ? halfBaseD * Math.abs(Math.sin(tiltRad)) : 0;

    const toScreen = (u: number, y: number): [number, number] => {
      let su = u;
      let sy = y;
      if (panel.axis === 'side' && tiltRad !== 0) {
        const c = Math.cos(tiltRad);
        const s = Math.sin(tiltRad);
        su = u * c + y * s;
        sy = -u * s + y * c + yLift;
      }
      return [originX + (colMM + su) * pxPerMM, originY - sy * pxPerMM];
    };

    const dimAlpha = easeOutCubic(this.hoverAnim.presence);
    const dimProg = easeOutCubic(Math.min(1, this.hoverAnim.drawProgress * 1.35));
    const drawDim = (a: [number, number], b: [number, number], c: string, dashed = false, arrows = false) => {
      this.drawDimLine2D(a, b, c, dashed, arrows, dimProg, dimAlpha);
    };

    const zOff = r === 5 ? 0 : p.topZOff;
    const h = p.heights[r];
    const halfTW = p.topW * 0.5;
    const halfTD = p.topD * 0.5;
    const halfBW = p.baseW * 0.5;
    const halfBD = p.baseD * 0.5;
    const wallTop = getWallTop(p);
    const col = p.hex;
    const measCol = HUD.ink;
    const refCol = HUD.muted;
    const extSide = halfBD + 4.5;
    const extFront = halfBW + 4.5;
    let anchor: [number, number] | null = null;

    if (panel.axis === 'side') {
      switch (hover.specId) {
        case 'contactH':
        case 'rowH': {
          drawDim(toScreen(-extSide, metrics[hover.specId]), toScreen(extSide, metrics[hover.specId]), refCol, true);
          drawDim(toScreen(-extSide, 0), toScreen(extSide, 0), refCol, true);
          const bot = toScreen(zOff, 0);
          const top = toScreen(zOff, metrics[hover.specId]);
          drawDim(bot, top, measCol, false, true);
          anchor = top;
          break;
        }
        case 'peakH': {
          const peak = getProfilePeak(p, r);
          const rimU =
            r === peak.rowIdx
              ? peak.rimZ
              : (metrics.rearH >= metrics.frontH ? -halfTD : halfTD) + zOff;
          drawDim(toScreen(-extSide, peak.height), toScreen(extSide, peak.height), refCol, true);
          drawDim(toScreen(-extSide, 0), toScreen(extSide, 0), refCol, true);
          const bot = toScreen(rimU, 0);
          const top = toScreen(rimU, peak.height);
          drawDim(bot, top, measCol, false, true);
          anchor = top;
          break;
        }
        case 'frontH': {
          drawDim(toScreen(-extSide, metrics.frontH), toScreen(extSide, metrics.frontH), refCol, true);
          drawDim(toScreen(-extSide, 0), toScreen(extSide, 0), refCol, true);
          const bot = toScreen(halfTD + zOff, 0);
          const top = toScreen(halfTD + zOff, metrics.frontH);
          drawDim(bot, top, measCol, false, true);
          anchor = top;
          break;
        }
        case 'rearH': {
          drawDim(toScreen(-extSide, metrics.rearH), toScreen(extSide, metrics.rearH), refCol, true);
          drawDim(toScreen(-extSide, 0), toScreen(extSide, 0), refCol, true);
          const bot = toScreen(-halfTD + zOff, 0);
          const top = toScreen(-halfTD + zOff, metrics.rearH);
          drawDim(bot, top, measCol, false, true);
          anchor = top;
          break;
        }
        case 'heightDiff': {
          drawDim(toScreen(-extSide, metrics.rearH), toScreen(extSide, metrics.rearH), refCol, true);
          drawDim(toScreen(-extSide, metrics.frontH), toScreen(extSide, metrics.frontH), refCol, true);
          const rearLevel = toScreen(-halfTD + zOff, metrics.frontH);
          const rearRim = toScreen(-halfTD + zOff, metrics.rearH);
          drawDim(rearLevel, rearRim, measCol, false, true);
          anchor = rearRim;
          break;
        }
        case 'topAngle': {
          const slopePerU = (metrics.frontH - metrics.rearH) / Math.max(0.01, p.topD);
          drawDim(toScreen(-extSide, h), toScreen(extSide, h), refCol, true);
          drawDim(
            toScreen(-extSide, h + (-extSide - zOff) * slopePerU),
            toScreen(extSide, h + (extSide - zOff) * slopePerU),
            refCol,
            true
          );
          const s0 = toScreen(-halfTD + zOff, metrics.rearH);
          const s1 = toScreen(halfTD + zOff, metrics.frontH);
          drawDim(s0, s1, measCol, false);
          anchor = toScreen(zOff, h);
          break;
        }
        case 'deskAngle': {
          const slopePerU = (metrics.frontH - metrics.rearH) / Math.max(0.01, p.topD);
          const s0 = toScreen(-halfTD + zOff, metrics.rearH);
          const s1 = toScreen(halfTD + zOff, metrics.frontH);
          const deskRise = extSide * pxPerMM * Math.tan(this.state.tiltDeg * Math.PI / 180 - tiltRad);
          const ctr = toScreen(zOff, h);
          drawDim(
            [ctr[0] - extSide * pxPerMM, ctr[1] + deskRise],
            [ctr[0] + extSide * pxPerMM, ctr[1] - deskRise],
            HUD.accent,
            true
          );
          drawDim(
            toScreen(-extSide, h + (-extSide - zOff) * slopePerU),
            toScreen(extSide, h + (extSide - zOff) * slopePerU),
            refCol,
            true
          );
          drawDim(s0, s1, measCol, false);
          anchor = ctr;
          break;
        }
        case 'frontWallAngle': {
          const du = wallTop.hd + zOff - halfBD;
          const dy = metrics.frontWallH;
          const extFrac = 3.0 / Math.max(1, Math.hypot(du, dy));
          drawDim(toScreen(halfBD, -1.6), toScreen(halfBD, dy + 3.2), refCol, true);
          drawDim(
            toScreen(halfBD - du * extFrac * 0.5, -dy * extFrac * 0.5),
            toScreen(wallTop.hd + zOff + du * extFrac, dy + dy * extFrac),
            refCol,
            true
          );
          drawDim(toScreen(halfBD, 0), toScreen(wallTop.hd + zOff, dy), measCol, false);
          anchor = toScreen((halfBD + wallTop.hd + zOff) * 0.5, dy * 0.55);
          break;
        }
        case 'rearWallAngle': {
          const du = -wallTop.hd + zOff - -halfBD;
          const dy = metrics.rearWallH;
          const extFrac = 3.0 / Math.max(1, Math.hypot(du, dy));
          drawDim(toScreen(-halfBD, -1.6), toScreen(-halfBD, dy + 3.2), refCol, true);
          drawDim(
            toScreen(-halfBD - du * extFrac * 0.5, -dy * extFrac * 0.5),
            toScreen(-wallTop.hd + zOff + du * extFrac, dy + dy * extFrac),
            refCol,
            true
          );
          drawDim(toScreen(-halfBD, 0), toScreen(-wallTop.hd + zOff, dy), measCol, false);
          anchor = toScreen((-halfBD - wallTop.hd + zOff) * 0.5, dy * 0.55);
          break;
        }
        case 'dishDepth': {
          drawDim(toScreen(-extSide, h), toScreen(extSide, h), refCol, true);
          drawDim(
            toScreen(-extSide, h - metrics.dishDepth),
            toScreen(extSide, h - metrics.dishDepth),
            refCol,
            true
          );
          const rimC = toScreen(zOff, h);
          const floorC = toScreen(zOff, h - metrics.dishDepth);
          drawDim(rimC, floorC, measCol, false, true);
          anchor = floorC;
          break;
        }
        case 'wallThick': {
          const yMid = h * 0.3;
          const tFrac = yMid / Math.max(1, h);
          const outerU = halfBD * (1 - tFrac) + (halfTD + zOff) * tFrac;
          const wallDU = (halfTD + zOff - halfBD) / Math.max(1, h);
          const yLo = Math.max(-1.2, yMid - 2.4);
          const yHi = Math.min(metrics.frontH + 1.6, yMid + 2.4);
          const uAt = (y: number) => halfBD + y * wallDU;
          drawDim(toScreen(uAt(yLo), yLo), toScreen(uAt(yHi), yHi), refCol, true);
          drawDim(toScreen(uAt(yLo) - p.wallThick, yLo), toScreen(uAt(yHi) - p.wallThick, yHi), refCol, true);
          const oPt = toScreen(outerU, yMid);
          const iPt = toScreen(outerU - p.wallThick, yMid);
          drawDim(oPt, iPt, measCol, false, true);
          anchor = oPt;
          break;
        }
        default: {
          anchor = toScreen(zOff, h);
          break;
        }
      }
    } else {
      switch (hover.specId) {
        case 'sideAngle': {
          const du = wallTop.hw - halfBW;
          const dy = metrics.sideWallH;
          const extFrac = 3.0 / Math.max(1, Math.hypot(du, dy));
          drawDim(toScreen(halfBW, -1.6), toScreen(halfBW, dy + 3.2), refCol, true);
          drawDim(
            toScreen(halfBW - du * extFrac * 0.5, -dy * extFrac * 0.5),
            toScreen(wallTop.hw + du * extFrac, dy + dy * extFrac),
            refCol,
            true
          );
          drawDim(toScreen(halfBW, 0), toScreen(wallTop.hw, dy), measCol, false);
          anchor = toScreen((halfBW + wallTop.hw) * 0.5, dy * 0.55);
          break;
        }
        case 'topW': {
          drawDim(toScreen(-halfTW, Math.max(0, h - 3.0)), toScreen(-halfTW, h + 3.4), refCol, true);
          drawDim(toScreen(halfTW, Math.max(0, h - 3.0)), toScreen(halfTW, h + 3.4), refCol, true);
          const lPt = toScreen(-halfTW, metrics.rowH + 1.2);
          const rPt = toScreen(halfTW, metrics.rowH + 1.2);
          drawDim(lPt, rPt, measCol, false, true);
          anchor = toScreen(0, metrics.rowH + 1.2);
          break;
        }
        case 'dishDepth': {
          drawDim(toScreen(-extFront, h), toScreen(extFront, h), refCol, true);
          drawDim(
            toScreen(-extFront, h - metrics.dishDepth),
            toScreen(extFront, h - metrics.dishDepth),
            refCol,
            true
          );
          const rimC = toScreen(0, h);
          const floorC = toScreen(0, h - metrics.dishDepth);
          drawDim(rimC, floorC, measCol, false, true);
          anchor = floorC;
          break;
        }
      }
    }

    if (anchor) {
      this.drawCalloutLeader(
        anchor[0],
        anchor[1],
        p.name,
        specDef.shortLabel,
        valueText,
        col,
        {
          x0: panel.x0 + 6,
          y0: panel.y0 + 34,
          x1: panel.x0 + panel.w - 6,
          y1: panel.y0 + panel.h - 24,
        },
        dt
      );
    }
  }

  private renderSplitCrossSections(selected: KeycapProfile[], dt: number) {
    const gl = this.gl;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.viewW, this.viewH);

    if (selected.length === 0) return;

    const splitSlotW = this.state.splitOverlay ? 0 : 21.5;
    this.stepSplitColumnAnimations(selected, splitSlotW, dt);
    this.stepHoverAnimation(selected, this.getActiveRows(), dt);
    const hoverTarget = this.resolveHoverTarget(this.hoverAnim.displaySpec, selected);
    const hoverPresence = easeOutCubic(this.hoverAnim.presence);

    const r = this.state.focusRow;
    const isConvex = r === 5;
    const tiltRad = this.state.splitUseTilt ? (this.state.tiltDeg * Math.PI) / 180 : 0;

    const stacked = this.viewW < 680;
    const padX = 18;
    const gap = 14;
    const topPad = 140;
    const botPad = 10;

    const fmtSlice = (v: number) =>
      Math.abs(v) < 0.05 ? '0.0 mm' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)} mm`;
    const sideTitle = `Side section, x = ${fmtSlice(this.state.splitSliceX)}`;
    const frontTitle = `Front section, z = ${
      Math.abs(this.state.splitSliceZ) < 0.05 ? 'center' : fmtSlice(this.state.splitSliceZ)
    }`;

    const panels = stacked
      ? [
          {
            x0: padX,
            y0: topPad,
            w: Math.max(120, this.viewW - padX * 2),
            h: Math.max(120, (this.viewH - topPad - botPad - gap) * 0.5),
            axis: 'side' as const,
            title: sideTitle,
            axisLabel: '← Back (−Z)      Front (+Z) →',
          },
          {
            x0: padX,
            y0: topPad + (this.viewH - topPad - botPad - gap) * 0.5 + gap,
            w: Math.max(120, this.viewW - padX * 2),
            h: Math.max(120, (this.viewH - topPad - botPad - gap) * 0.5),
            axis: 'front' as const,
            title: frontTitle,
            axisLabel: '← Left (−X)      Right (+X) →',
          },
        ]
      : [
          {
            x0: padX,
            y0: topPad,
            w: Math.max(120, (this.viewW - padX * 2 - gap) * 0.5),
            h: Math.max(140, this.viewH - topPad - botPad),
            axis: 'side' as const,
            title: sideTitle,
            axisLabel: '← Back (−Z)      Front (+Z) →',
          },
          {
            x0: padX + (this.viewW - padX * 2 - gap) * 0.5 + gap,
            y0: topPad,
            w: Math.max(120, (this.viewW - padX * 2 - gap) * 0.5),
            h: Math.max(140, this.viewH - topPad - botPad),
            axis: 'front' as const,
            title: frontTitle,
            axisLabel: '← Left (−X)      Right (+X) →',
          },
        ];

    const maxTiltLift = 9.2 * Math.abs(Math.sin(tiltRad));
    const maxH = Math.max(17.5, ...selected.map((p) => p.heights[r] + 2.2 + maxTiltLift));
    const maxCols = this.state.splitOverlay ? 1 : selected.length;
    const spanMM = this.state.splitOverlay ? 24 : Math.max(24, maxCols * 22);
    const pxPerMM = Math.min((panels[0].w - 64) / spanMM, (panels[0].h - 104) / (maxH + 3.5));

    const drawArrowV = (x: number, yTop: number, yBot: number, label: string, col: string) => {
      ctx.save();
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(x, yTop);
      ctx.lineTo(x, yBot);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 3, yTop + 4);
      ctx.lineTo(x, yTop);
      ctx.lineTo(x + 3, yTop + 4);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 3, yBot - 4);
      ctx.lineTo(x, yBot);
      ctx.lineTo(x + 3, yBot - 4);
      ctx.stroke();
      ctx.font = HUD.mono;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x + 5, (yTop + yBot) * 0.5);
      ctx.restore();
    };

    const drawArrowH = (xL: number, xR: number, y: number, label: string, col: string) => {
      ctx.save();
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(xL, y);
      ctx.lineTo(xR, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(xL + 4, y - 3);
      ctx.lineTo(xL, y);
      ctx.lineTo(xL + 4, y + 3);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(xR - 4, y - 3);
      ctx.lineTo(xR, y);
      ctx.lineTo(xR - 4, y + 3);
      ctx.stroke();
      ctx.font = HUD.mono;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      // Dropped when the arrow is too short for it
      if (ctx.measureText(label).width <= xR - xL + 8) ctx.fillText(label, (xL + xR) * 0.5, y - 4);
      ctx.restore();
    };

    // Draw focused profile last in 2D Overlay so it sits cleanly above dimmed cross-sections
    const focusId2D = hoverTarget && hoverPresence > 0.02 ? hoverTarget.profile.id : null;
    const drawIndices2D: number[] = [];
    for (let i = 0; i < selected.length; i++) {
      if (selected[i].id !== focusId2D) drawIndices2D.push(i);
    }
    if (focusId2D) {
      const fIdx = selected.findIndex((item) => item.id === focusId2D);
      if (fIdx >= 0) drawIndices2D.push(fIdx);
    }

    panels.forEach((panel) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(panel.x0, panel.y0, panel.w, panel.h);
      ctx.clip();

      const originX = panel.x0 + panel.w * 0.5;
      // Room below the baseline for tick labels, the base dimension and the axis label, in that order
      const originY = panel.y0 + panel.h - 78;
      const baseDimY = originY + 46;

      const mmLeft = Math.floor((-panel.w * 0.5) / pxPerMM) - 1;
      const mmRight = Math.ceil((panel.w * 0.5) / pxPerMM) + 1;
      const mmTop = Math.ceil((originY - panel.y0) / pxPerMM) + 1;
      ctx.font = HUD.mono;
      // Label every 10 mm when 5 mm ticks are too close for the text
      const labelStep = 5 * pxPerMM < 34 ? 10 : 5;

      for (let x = mmLeft; x <= mmRight; x++) {
        const sx = originX + x * pxPerMM;
        const maj = x % 5 === 0;
        ctx.strokeStyle = x === 0 ? 'rgba(255,255,255,0.18)' : maj ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.025)';
        ctx.lineWidth = maj ? 1 : 0.75;
        ctx.beginPath();
        ctx.moveTo(sx, panel.y0 + 32);
        ctx.lineTo(sx, panel.y0 + panel.h - 22);
        ctx.stroke();
        if (x % labelStep === 0 && Math.abs(x) <= 25 && this.state.splitOverlay && Math.abs(sx - originX) < panel.w * 0.5 - 14) {
          ctx.fillStyle = HUD.muted;
          ctx.textAlign = 'center';
          ctx.fillText(`${x}`, sx, originY + 17);
        }
      }
      for (let y = -1; y <= mmTop; y++) {
        const sy = originY - y * pxPerMM;
        const maj = y % 5 === 0;
        ctx.strokeStyle = y === 0 ? 'rgba(255,255,255,0.38)' : maj ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.025)';
        ctx.lineWidth = y === 0 ? 1.5 : maj ? 1 : 0.75;
        ctx.beginPath();
        ctx.moveTo(panel.x0 + 8, sy);
        ctx.lineTo(panel.x0 + panel.w - 8, sy);
        ctx.stroke();
        if (y % labelStep === 0 && y >= 0 && y <= 25 && sy > panel.y0 + 48) {
          ctx.fillStyle = HUD.muted;
          ctx.textAlign = 'left';
          ctx.fillText(`${y}mm`, panel.x0 + 12, sy - 3);
        }
      }

      const slotW = splitSlotW;
      const sliceOff = panel.axis === 'side' ? this.state.splitSliceX : this.state.splitSliceZ;
      const isDefaultSlice = Math.abs(sliceOff) < 0.05;

      drawIndices2D.forEach((idx) => {
        const p = selected[idx];
        const dim = this.getSplitDim(p.id);
        const isFocusProfile = focusId2D === p.id;
        const fallbackColMM = this.state.splitOverlay ? 0 : (idx - (selected.length - 1) * 0.5) * slotW;
        const anim = this.getColAnim(p.id, fallbackColMM);
        const colMM = anim.splitX;
        const isMorphing = Boolean(anim.morphFrom && anim.morphT < 0.999);
        const targetSlice = sampleAxisSlice(p, r, isConvex, panel.axis, sliceOff);
        if (targetSlice.outer.length === 0) return;

        const fromSlice =
          isMorphing && anim.morphFrom
            ? sampleAxisSlice(anim.morphFrom, r, isConvex, panel.axis, sliceOff)
            : null;

        const outer: [number, number][] =
          fromSlice && fromSlice.outer.length === targetSlice.outer.length
            ? targetSlice.outer.map(([u, y], k) => [
                fromSlice.outer[k][0] + (u - fromSlice.outer[k][0]) * anim.morphT,
                (fromSlice.outer[k][1] + (y - fromSlice.outer[k][1]) * anim.morphT) * anim.scaleY,
              ])
            : targetSlice.outer.map(([u, y]) => [u, y * anim.scaleY]);

        const inner: [number, number][] =
          fromSlice && fromSlice.inner.length === targetSlice.inner.length
            ? targetSlice.inner.map(([u, y], k) => [
                fromSlice.inner[k][0] + (u - fromSlice.inner[k][0]) * anim.morphT,
                (fromSlice.inner[k][1] + (y - fromSlice.inner[k][1]) * anim.morphT) * anim.scaleY,
              ])
            : targetSlice.inner.map(([u, y]) => [u, y * anim.scaleY]);

        const baseD =
          isMorphing && anim.morphFrom ? anim.morphFrom.baseD + (p.baseD - anim.morphFrom.baseD) * anim.morphT : p.baseD;
        // Pivot-lift ensures the lowest base edge rests cleanly ON the y = 0 X-axis when tilted
        const halfBaseD = baseD * 0.5;
        const yLift = panel.axis === 'side' && tiltRad !== 0 ? halfBaseD * Math.abs(Math.sin(tiltRad)) : 0;

        const toScreen = (u: number, y: number): [number, number] => {
          let su = u;
          let sy = y;
          if (panel.axis === 'side' && tiltRad !== 0) {
            const c = Math.cos(tiltRad);
            const s = Math.sin(tiltRad);
            su = u * c + y * s;
            sy = -u * s + y * c + yLift;
          }
          return [originX + (colMM + su) * pxPerMM, originY - sy * pxPerMM];
        };

        const strokeCol = isMorphing && anim.morphFrom ? lerpHex(anim.morphFrom.hex, p.hex, anim.morphT) : p.hex;
        const baseFillAlpha = this.state.splitOverlay ? (idx === 0 ? 0.34 : 0.16) : 0.32;
        const fillAlpha = (isFocusProfile ? Math.max(baseFillAlpha, 0.36) : baseFillAlpha) * dim;
        const fillCol =
          isMorphing && anim.morphFrom
            ? lerpHex(anim.morphFrom.hex, p.hex, anim.morphT, fillAlpha)
            : hexToRgba(p.hex, fillAlpha);
        const innerCol =
          isMorphing && anim.morphFrom
            ? lerpHex(anim.morphFrom.hex, p.hex, anim.morphT, 0.58 * dim)
            : hexToRgba(p.hex, 0.58 * dim);

        ctx.save();
        ctx.beginPath();
        outer.forEach(([u, y], k) => {
          const [sx, sy] = toScreen(u, y);
          if (k === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        for (let k = inner.length - 1; k >= 0; k--) {
          const [sx, sy] = toScreen(inner[k][0], inner[k][1]);
          ctx.lineTo(sx, sy);
        }
        ctx.closePath();

        ctx.fillStyle = fillCol;
        ctx.fill();

        ctx.globalAlpha = dim;
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = isFocusProfile ? 2.6 : idx === 0 ? 2.4 : 1.7;
        ctx.beginPath();
        outer.forEach(([u, y], k) => {
          const [sx, sy] = toScreen(u, y);
          if (k === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();

        if (inner.length > 0) {
          ctx.strokeStyle = innerCol;
          ctx.lineWidth = 1.05;
          ctx.beginPath();
          inner.forEach(([u, y], k) => {
            const [sx, sy] = toScreen(u, y);
            if (k === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          });
          ctx.stroke();
        }

        const slicePeakH = outer.reduce((acc, pt) => (pt[1] > acc ? pt[1] : acc), 0);
        const morphedH =
          (isMorphing && anim.morphFrom
            ? anim.morphFrom.heights[r] + (p.heights[r] - anim.morphFrom.heights[r]) * anim.morphT
            : p.heights[r]) * anim.scaleY;

        if (!this.state.splitOverlay) {
          const labelH = isDefaultSlice && !isConvex ? morphedH : slicePeakH;
          const [lx, ly] = toScreen(0, labelH + 1.2);
          ctx.fillStyle = strokeCol;
          ctx.font = HUD.sans;
          ctx.textAlign = 'center';
          ctx.fillText(p.name, lx, ly - 12);
          ctx.fillStyle = HUD.muted;
          ctx.font = HUD.mono;
          const sizes = isDefaultSlice
            ? `${getRowCenterHeight(p, r).toFixed(1)}mm · ${isConvex ? `${getSpacebarArch(p).toFixed(2)}a` : `${p.dishDepth.toFixed(2)}d`}`
            : `${slicePeakH.toFixed(1)}mm cut`;
          // Dropped when the columns are too close together for it
          if (ctx.measureText(sizes).width + 8 < slotW * pxPerMM) ctx.fillText(sizes, lx, ly + 5);
        } else if (idx === 0) {
          // Softly dim static reference auto-dimensions while a hovered spec leader is active
          ctx.globalAlpha = Math.max(0.12, 1 - hoverPresence * 0.88);
          const h = morphedH;
          const morphedDish =
            isMorphing && anim.morphFrom
              ? anim.morphFrom.dishDepth + (p.dishDepth - anim.morphFrom.dishDepth) * anim.morphT
              : p.dishDepth;
          const centerY = isConvex ? h + getSpacebarArch(p) : h - morphedDish;
          const uMin = outer[0][0];
          const uMax = outer[outer.length - 1][0];
          const cutBaseSpan = Math.max(0, uMax - uMin);

          if (panel.axis === 'side') {
            const dimH = isDefaultSlice ? (isConvex ? centerY : h) : slicePeakH;
            const arrowU = Math.max(uMax, baseD * 0.5) + 1.3;
            const [ax, ayTop] = toScreen(arrowU, dimH);
            const [, ayBot] = toScreen(arrowU, 0);
            drawArrowV(ax, ayTop, ayBot, `${dimH.toFixed(1)}mm`, strokeCol);

            if (isDefaultSlice && !isConvex && p.dishType === 'spherical') {
              const [dx, dyRim] = toScreen(p.topZOff, h);
              const [, dyDish] = toScreen(p.topZOff, centerY);
              ctx.strokeStyle = 'rgba(255,255,255,0.45)';
              ctx.setLineDash([2, 2]);
              ctx.beginPath();
              ctx.moveTo(dx - 24, dyRim);
              ctx.lineTo(dx + 24, dyRim);
              ctx.stroke();
              ctx.setLineDash([]);
              drawArrowV(dx + 4, dyRim, dyDish, `${p.dishDepth.toFixed(2)} dish`, HUD.ink);
            }
          } else {
            if (isDefaultSlice) {
              const topDimH = (isConvex ? slicePeakH : h) + 1.1;
              const [lx, ly] = toScreen(-p.topW * 0.5, topDimH);
              const [rx] = toScreen(p.topW * 0.5, topDimH);
              drawArrowH(lx, rx, ly, `${p.topW.toFixed(1)} mm top`, p.hex);

              const [blx] = toScreen(-p.baseW * 0.5, 0);
              const [brx] = toScreen(p.baseW * 0.5, 0);
              drawArrowH(blx, brx, baseDimY, `${p.baseW.toFixed(1)} mm base`, HUD.muted);

              if (!isConvex && p.dishType === 'cylindrical') {
                const [dx, dyRim] = toScreen(0, h);
                const [, dyDish] = toScreen(0, centerY);
                ctx.strokeStyle = 'rgba(255,255,255,0.45)';
                ctx.setLineDash([2, 2]);
                ctx.beginPath();
                ctx.moveTo(dx - 24, dyRim);
                ctx.lineTo(dx + 24, dyRim);
                ctx.stroke();
                ctx.setLineDash([]);
                drawArrowV(dx + 4, dyRim, dyDish, `${p.dishDepth.toFixed(2)} cyl`, HUD.ink);
              }
            } else {
              const [ax, ayTop] = toScreen(Math.max(uMax, p.baseW * 0.5) + 1.3, slicePeakH);
              const [, ayBot] = toScreen(Math.max(uMax, p.baseW * 0.5) + 1.3, 0);
              drawArrowV(ax, ayTop, ayBot, `${slicePeakH.toFixed(1)}mm`, strokeCol);

              if (cutBaseSpan > 2.0) {
                const [blx] = toScreen(uMin, 0);
                const [brx] = toScreen(uMax, 0);
                drawArrowH(blx, brx, baseDimY, `${cutBaseSpan.toFixed(1)} mm span`, HUD.muted);
              }
            }
          }
        }
        ctx.restore();
      });

      // Animated CAD measurement highlight + leader in 2D Blueprint
      if (hoverTarget && this.hoverAnim.presence > 0.01) {
        this.drawHoveredSpec2D(hoverTarget, panel, selected, originX, originY, pxPerMM, slotW, tiltRad, r, dt);
      }

      // Header bar inside each panel
      ctx.fillStyle = HUD.ink;
      ctx.font = HUD.sans;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(panel.title, panel.x0 + 12, panel.y0 + 16);
      ctx.fillStyle = panel.axis === 'side' ? HUD.accent : HUD.accent;
      ctx.font = HUD.mono;
      ctx.textAlign = 'right';
      const tiltTag = panel.axis === 'side' && this.state.splitUseTilt ? `Tilt ${this.state.tiltDeg.toFixed(1)}°` : '';
      ctx.fillText(tiltTag, panel.x0 + panel.w - 12, panel.y0 + 16);

      ctx.fillStyle = HUD.muted;
      ctx.font = HUD.mono;
      ctx.textAlign = 'center';
      ctx.fillText(panel.axisLabel, panel.x0 + panel.w * 0.5, panel.y0 + panel.h - 11);

      if (
        this.mouseX >= panel.x0 &&
        this.mouseX <= panel.x0 + panel.w &&
        this.mouseY >= panel.y0 + 32 &&
        this.mouseY <= panel.y0 + panel.h - 22
      ) {
        const mxMM = (this.mouseX - originX) / pxPerMM;
        const myMM = (originY - this.mouseY) / pxPerMM;
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(this.mouseX, panel.y0 + 32);
        ctx.lineTo(this.mouseX, panel.y0 + panel.h - 22);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(panel.x0 + 6, this.mouseY);
        ctx.lineTo(panel.x0 + panel.w - 6, this.mouseY);
        ctx.stroke();
        ctx.setLineDash([]);

        const boxW = 142;
        const bx = this.mouseX + 10 + boxW > panel.x0 + panel.w ? this.mouseX - boxW - 10 : this.mouseX + 10;
        const by = this.mouseY - 28 < panel.y0 + 34 ? this.mouseY + 10 : this.mouseY - 28;
        ctx.fillStyle = HUD.surface;
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1;
        roundRectPath(ctx, bx, by, boxW, 24, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = HUD.ink;
        ctx.font = HUD.mono;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${panel.axis === 'side' ? 'z' : 'x'}:${mxMM.toFixed(1)} y:${myMM.toFixed(1)}`, bx + 7, by + 12.5);
      }

      ctx.restore();
    });
  }
}
