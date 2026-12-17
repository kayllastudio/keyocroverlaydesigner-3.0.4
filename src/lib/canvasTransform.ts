import type { CameraAdjustments, CanvasTransform } from "../types";

export const DEFAULT_CANVAS_TRANSFORM: CanvasTransform = {
  zoom: 1,
  tiltDeg: 0,
  rotateXDeg: 0,
  rotateYDeg: 0,
  posX: 0,
  posY: 0,
};

export function stepTransformValue(
  current: number,
  delta: number,
  min: number,
  max: number,
  decimals = 2
): number {
  const factor = Math.pow(10, decimals);
  const next = Math.round((current + delta) * factor) / factor;
  return Math.max(min, Math.min(max, next));
}

export const DEFAULT_CAMERA_ADJUSTMENTS: CameraAdjustments = {
  cropLeft: 0,
  cropRight: 0,
  cropTop: 0,
  cropBottom: 0,
  blackLevel: 0,
  whiteLevel: 255,
  brightness: 0,
  invert: false,
};

let stageCanvas: HTMLCanvasElement | null = null;
let glCanvas: HTMLCanvasElement | null = null;
let glCtx: WebGLRenderingContext | null = null;
let glProgram: WebGLProgram | null = null;
let glTex: WebGLTexture | null = null;
let glUniforms: {
  zoom: WebGLUniformLocation | null;
  tilt: WebGLUniformLocation | null;
  rotX: WebGLUniformLocation | null;
  rotY: WebGLUniformLocation | null;
  offset: WebGLUniformLocation | null;
  aspect: WebGLUniformLocation | null;
  black: WebGLUniformLocation | null;
  white: WebGLUniformLocation | null;
  brightness: WebGLUniformLocation | null;
  invert: WebGLUniformLocation | null;
  contentRect: WebGLUniformLocation | null;
} | null = null;

let lutKey = "";
const lutTable = new Uint8ClampedArray(256);

function getAdjustmentLut(adj: CameraAdjustments): Uint8ClampedArray {
  const key = `${adj.blackLevel}|${adj.whiteLevel}|${adj.brightness}|${adj.invert ? 1 : 0}`;
  if (key === lutKey) return lutTable;

  const b = Math.max(0, Math.min(250, adj.blackLevel));
  const w = Math.max(b + 5, Math.min(255, adj.whiteLevel));
  const span = w - b;
  const bright = adj.brightness;

  for (let i = 0; i < 256; i++) {
    let v = ((i - b) / span) * 255;
    if (v < 0) v = 0;
    else if (v > 255) v = 255;
    v = v + bright;
    if (v < 0) v = 0;
    else if (v > 255) v = 255;
    if (adj.invert) v = 255 - v;
    lutTable[i] = v;
  }
  lutKey = key;
  return lutTable;
}

function applyLutToRect(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  adj: CameraAdjustments
) {
  const x = Math.max(0, Math.floor(rx));
  const y = Math.max(0, Math.floor(ry));
  const w = Math.min(ctx.canvas.width - x, Math.ceil(rw));
  const h = Math.min(ctx.canvas.height - y, Math.ceil(rh));
  if (w <= 0 || h <= 0) return;
  const lut = getAdjustmentLut(adj);
  const img = ctx.getImageData(x, y, w, h);
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = lut[data[i]];
    data[i + 1] = lut[data[i + 1]];
    data[i + 2] = lut[data[i + 2]];
  }
  ctx.putImageData(img, x, y);
}

function getStageCanvas(w: number, h: number): HTMLCanvasElement {
  if (!stageCanvas) stageCanvas = document.createElement("canvas");
  if (stageCanvas.width !== w) stageCanvas.width = w;
  if (stageCanvas.height !== h) stageCanvas.height = h;
  return stageCanvas;
}

function initWebGL(w: number, h: number): boolean {
  if (!glCanvas) glCanvas = document.createElement("canvas");
  if (glCanvas.width !== w) glCanvas.width = w;
  if (glCanvas.height !== h) glCanvas.height = h;

  if (!glCtx) {
    glCtx = glCanvas.getContext("webgl", {
      alpha: false,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    if (!glCtx) return false;

    const gl = glCtx;
    const vsSrc = `
      attribute vec2 aPos;
      attribute vec2 aUv;
      varying vec2 vUv;
      uniform float uZoom;
      uniform float uTilt;
      uniform float uRotX;
      uniform float uRotY;
      uniform vec2 uOffset;
      uniform float uAspect;
      void main() {
        vUv = aUv;
        float x = aPos.x * uAspect;
        float y = aPos.y;
        float z = 0.0;

        float cz = cos(uTilt);
        float sz = sin(uTilt);
        float x1 = x * cz + y * sz;
        float y1 = -x * sz + y * cz;
        float z1 = z;

        float cy = cos(uRotY);
        float sy = sin(uRotY);
        float x2 = x1 * cy + z1 * sy;
        float y2 = y1;
        float z2 = -x1 * sy + z1 * cy;

        float cx = cos(uRotX);
        float sx = sin(uRotX);
        float x3 = x2;
        float y3 = y2 * cx - z2 * sx;
        float z3 = y2 * sx + z2 * cx;

        float dist = 2.6;
        float persp = dist / max(0.35, dist - z3);
        float outX = (x3 * persp / uAspect) * uZoom + uOffset.x;
        float outY = (y3 * persp) * uZoom + uOffset.y;
        gl_Position = vec4(outX, outY, 0.0, 1.0);
      }
    `;

    const fsSrc = `
      precision mediump float;
      varying vec2 vUv;
      uniform sampler2D uTex;
      uniform float uBlack;
      uniform float uWhite;
      uniform float uBrightness;
      uniform float uInvert;
      uniform vec4 uContentRect;
      void main() {
        vec4 col = texture2D(uTex, vUv);
        float topY = 1.0 - vUv.y;
        if (
          vUv.x < uContentRect.x ||
          vUv.x > uContentRect.z ||
          topY < uContentRect.y ||
          topY > uContentRect.w
        ) {
          gl_FragColor = vec4(0.031, 0.039, 0.059, 1.0);
          return;
        }
        float span = max(0.0196, uWhite - uBlack);
        vec3 rgb = clamp((col.rgb - uBlack) / span, 0.0, 1.0);
        rgb = clamp(rgb + uBrightness, 0.0, 1.0);
        if (uInvert > 0.5) {
          rgb = 1.0 - rgb;
        }
        gl_FragColor = vec4(rgb, 1.0);
      }
    `;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        gl.deleteShader(s);
        return null;
      }
      return s;
    };

    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return false;

    const prog = gl.createProgram();
    if (!prog) return false;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;

    glProgram = prog;
    gl.useProgram(prog);

    const verts = new Float32Array([
      -1, -1, 0, 0,
       1, -1, 1, 0,
      -1,  1, 0, 1,
       1,  1, 1, 1,
    ]);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(prog, "aPos");
    const aUv = gl.getAttribLocation(prog, "aUv");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 16, 8);

    glTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, glTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    glUniforms = {
      zoom: gl.getUniformLocation(prog, "uZoom"),
      tilt: gl.getUniformLocation(prog, "uTilt"),
      rotX: gl.getUniformLocation(prog, "uRotX"),
      rotY: gl.getUniformLocation(prog, "uRotY"),
      offset: gl.getUniformLocation(prog, "uOffset"),
      aspect: gl.getUniformLocation(prog, "uAspect"),
      black: gl.getUniformLocation(prog, "uBlack"),
      white: gl.getUniformLocation(prog, "uWhite"),
      brightness: gl.getUniformLocation(prog, "uBrightness"),
      invert: gl.getUniformLocation(prog, "uInvert"),
      contentRect: gl.getUniformLocation(prog, "uContentRect"),
    };
  }

  return Boolean(glCtx && glProgram && glTex && glUniforms);
}

function drawFittedSource(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  source: HTMLCanvasElement | HTMLVideoElement | HTMLImageElement,
  adjustments?: CameraAdjustments
): { dx: number; dy: number; dw: number; dh: number } {
  const sw =
    source instanceof HTMLVideoElement
      ? source.videoWidth || w
      : source instanceof HTMLImageElement
      ? source.naturalWidth || source.width || w
      : source.width || w;
  const sh =
    source instanceof HTMLVideoElement
      ? source.videoHeight || h
      : source instanceof HTMLImageElement
      ? source.naturalHeight || source.height || h
      : source.height || h;

  const cropL = adjustments ? Math.max(0, Math.min(45, adjustments.cropLeft)) : 0;
  const cropR = adjustments ? Math.max(0, Math.min(45, adjustments.cropRight)) : 0;
  const cropT = adjustments ? Math.max(0, Math.min(45, adjustments.cropTop)) : 0;
  const cropB = adjustments ? Math.max(0, Math.min(45, adjustments.cropBottom)) : 0;
  const hasCrop = cropL > 0 || cropR > 0 || cropT > 0 || cropB > 0;

  const sx = hasCrop ? (cropL / 100) * sw : 0;
  const sy = hasCrop ? (cropT / 100) * sh : 0;
  const sWidth = hasCrop ? Math.max(8, ((100 - cropL - cropR) / 100) * sw) : sw;
  const sHeight = hasCrop ? Math.max(8, ((100 - cropT - cropB) / 100) * sh) : sh;

  ctx.fillStyle = "#080a0f";
  ctx.fillRect(0, 0, w, h);

  if (!hasCrop && sw === w && sh === h) {
    ctx.drawImage(source, 0, 0);
    return { dx: 0, dy: 0, dw: w, dh: h };
  }

  const scale = Math.min(w / sWidth, h / sHeight);
  const dw = sWidth * scale;
  const dh = sHeight * scale;
  const dx = (w - dw) / 2;
  const dy = (h - dh) / 2;
  ctx.drawImage(source, sx, sy, sWidth, sHeight, dx, dy, dw, dh);
  return { dx, dy, dw, dh };
}

export function renderTransformedSourceToCanvas(
  targetCanvas: HTMLCanvasElement,
  source: HTMLCanvasElement | HTMLVideoElement | HTMLImageElement,
  transform: CanvasTransform,
  adjustments?: CameraAdjustments
) {
  const ctx = targetCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;

  const w = targetCanvas.width;
  const h = targetCanvas.height;
  const posX = transform.posX ?? 0;
  const posY = transform.posY ?? 0;
  const has3D =
    Math.abs(transform.rotateXDeg) > 0.05 || Math.abs(transform.rotateYDeg) > 0.05;
  const has2D =
    Math.abs(transform.zoom - 1) > 0.005 ||
    Math.abs(transform.tiltDeg) > 0.05 ||
    Math.abs(posX) > 0.05 ||
    Math.abs(posY) > 0.05;

  const adj = adjustments ?? DEFAULT_CAMERA_ADJUSTMENTS;
  const hasColorAdjust =
    Boolean(adjustments) &&
    (adj.blackLevel > 0 ||
      adj.whiteLevel < 255 ||
      adj.brightness !== 0 ||
      adj.invert);

  if (!has3D && !has2D) {
    const rect = drawFittedSource(ctx, w, h, source, adjustments);
    if (hasColorAdjust) {
      applyLutToRect(ctx, rect.dx, rect.dy, rect.dw, rect.dh, adj);
    }
    return;
  }

  const stage = getStageCanvas(w, h);
  const sCtx = stage.getContext("2d", { willReadFrequently: true });
  if (!sCtx) return;

  const rect = drawFittedSource(sCtx, w, h, source, adjustments);

  if (has3D && initWebGL(w, h) && glCtx && glCanvas && glProgram && glTex && glUniforms) {
    const gl = glCtx;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0.031, 0.039, 0.059, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(glProgram);
    gl.bindTexture(gl.TEXTURE_2D, glTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, stage);

    gl.uniform1f(glUniforms.zoom, transform.zoom);
    gl.uniform1f(glUniforms.tilt, (transform.tiltDeg * Math.PI) / 180);
    gl.uniform1f(glUniforms.rotX, (transform.rotateXDeg * Math.PI) / 180);
    gl.uniform1f(glUniforms.rotY, (transform.rotateYDeg * Math.PI) / 180);
    gl.uniform2f(glUniforms.offset, (posX / 100) * 2.0, -(posY / 100) * 2.0);
    gl.uniform1f(glUniforms.aspect, w / h);

    if (hasColorAdjust) {
      const b = Math.max(0, Math.min(250, adj.blackLevel)) / 255;
      const wh = Math.max(b + 5 / 255, Math.min(1, adj.whiteLevel / 255));
      gl.uniform1f(glUniforms.black, b);
      gl.uniform1f(glUniforms.white, wh);
      gl.uniform1f(glUniforms.brightness, adj.brightness / 255);
      gl.uniform1f(glUniforms.invert, adj.invert ? 1.0 : 0.0);
    } else {
      gl.uniform1f(glUniforms.black, 0.0);
      gl.uniform1f(glUniforms.white, 1.0);
      gl.uniform1f(glUniforms.brightness, 0.0);
      gl.uniform1f(glUniforms.invert, 0.0);
    }
    gl.uniform4f(
      glUniforms.contentRect,
      rect.dx / w,
      rect.dy / h,
      (rect.dx + rect.dw) / w,
      (rect.dy + rect.dh) / h
    );

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    ctx.fillStyle = "#080a0f";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(glCanvas, 0, 0);
    return;
  }

  if (hasColorAdjust) {
    applyLutToRect(sCtx, rect.dx, rect.dy, rect.dw, rect.dh, adj);
  }
  const scaleX = transform.zoom * Math.cos((transform.rotateYDeg * Math.PI) / 180);
  const scaleY = transform.zoom * Math.cos((transform.rotateXDeg * Math.PI) / 180);
  const dxPx = (posX / 100) * w;
  const dyPx = (posY / 100) * h;

  ctx.fillStyle = "#080a0f";
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2 + dxPx, h / 2 + dyPx);
  ctx.rotate((transform.tiltDeg * Math.PI) / 180);
  ctx.scale(scaleX, scaleY);
  ctx.drawImage(stage, -w / 2, -h / 2);
  ctx.restore();
}
