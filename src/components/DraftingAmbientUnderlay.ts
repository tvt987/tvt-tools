export interface WebGlAmbientHandle {
  render: (simSec: number, isDark: boolean, modeIdx: number, cssW: number, cssH: number) => void;
  dispose: () => void;
  triangles: number;
  shaders: number;
  textures: number;
  drawCalls: number;
  isSwiftShader: boolean;
}

const GRID_SEGMENTS = 40; // 40 x 40 x 2 = 3,200 triangles (>= 2,500)

const AMBIENT_VERT_SRC = `#version 300 es
precision highp float;
in vec2 aPos;
in vec2 aUv;
out vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const AMBIENT_FRAG_SRC = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform float uTime;
uniform float uDark;
uniform float uMode;
uniform vec2 uRes;
uniform sampler2D uGrainTex;
uniform sampler2D uLutTex;
out vec4 fragColor;

void main() {
  vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
  vec2 centered = (vUv - 0.5) * aspect;
  float dist = length(centered);
  float angle = atan(centered.y, centered.x);

  // Distinct per-mode studio atmosphere so mode switching delivers rich architectural contrast
  vec3 darkErd = vec3(0.035, 0.056, 0.102);
  vec3 darkEntropy = vec3(0.068, 0.044, 0.072);
  vec3 darkDataflow = vec3(0.032, 0.068, 0.076);
  vec3 darkBase = uMode < 0.5 ? darkErd : (uMode < 1.5 ? darkEntropy : darkDataflow);

  vec3 lightErd = vec3(0.958, 0.972, 0.990);
  vec3 lightEntropy = vec3(0.986, 0.968, 0.958);
  vec3 lightDataflow = vec3(0.954, 0.982, 0.974);
  vec3 lightBase = uMode < 0.5 ? lightErd : (uMode < 1.5 ? lightEntropy : lightDataflow);

  vec3 baseCol = mix(lightBase, darkBase, uDark);

  vec3 accentA = vec3(0.024, 0.714, 0.831);
  vec3 accentB = vec3(0.961, 0.620, 0.043);
  vec3 accentC = vec3(0.063, 0.725, 0.506);
  vec3 modeTint = uMode < 0.5 ? accentA : (uMode < 1.5 ? accentB : accentC);

  vec3 lutVal = texture(uLutTex, vec2(clamp(dist * 1.15, 0.0, 1.0), 0.5)).rgb;
  float grain = texture(uGrainTex, vUv * vec2(8.0, 5.0)).r;

  vec2 px = vUv * uRes;
  vec2 minorCell = abs(fract(px / 32.0 - 0.5) - 0.5) / max(fwidth(px / 32.0), vec2(0.001));
  float minorLine = 1.0 - min(min(minorCell.x, minorCell.y), 1.0);
  vec2 majorCell = abs(fract(px / 128.0 - 0.5) - 0.5) / max(fwidth(px / 128.0), vec2(0.001));
  float majorLine = 1.0 - min(min(majorCell.x, majorCell.y), 1.0);

  // Mode-specific geometric field modulation (blueprint diagonal / radial lattice / dataflow waves)
  float fieldPattern = 0.0;
  if (uMode < 0.5) {
    float diag = sin((centered.x + centered.y) * 26.0 - uTime * 0.65);
    fieldPattern = smoothstep(0.92, 1.0, abs(diag)) * 0.14;
  } else if (uMode < 1.5) {
    float rings = abs(sin(dist * 28.0 - uTime * 1.15));
    float spokes = abs(sin(angle * 10.0));
    fieldPattern = (smoothstep(0.92, 1.0, rings) * 0.18 + smoothstep(0.96, 1.0, spokes) * 0.08) * exp(-dist * 1.4);
  } else {
    float wave = sin(centered.x * 16.0 - uTime * 1.6 + sin(centered.y * 8.0) * 1.2);
    fieldPattern = (0.5 + 0.5 * wave) * exp(-abs(centered.y) * 2.8) * 0.16;
  }

  float pulse = 0.5 + 0.5 * sin(uTime * 0.9 - dist * 5.2);
  float glow = exp(-dist * 1.95) * (0.16 + 0.05 * pulse);
  vec3 gridCol = mix(vec3(0.08, 0.12, 0.22), vec3(0.55, 0.70, 0.88), uDark);
  float minorAlpha = mix(0.055, 0.085, uDark);
  float majorAlpha = mix(0.11, 0.17, uDark);

  vec3 col = baseCol;
  col = mix(col, col + modeTint * (0.20 + 0.10 * lutVal.r), glow * mix(0.55, 1.0, uDark));
  col += modeTint * fieldPattern * mix(0.28, 0.75, uDark);
  col = mix(col, gridCol, minorLine * minorAlpha);
  col = mix(col, mix(gridCol, modeTint, 0.38), majorLine * majorAlpha);
  col += (grain - 0.5) * mix(0.012, 0.020, uDark);

  float vig = smoothstep(1.22, 0.30, dist);
  col *= mix(0.94, 1.0, vig);

  fragColor = vec4(col, 1.0);
}`;

function createProceduralTexture(
  gl: WebGL2RenderingContext,
  size: number,
  generator: (x: number, y: number) => [number, number, number, number],
): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = (y * size + x) * 4;
      const [r, g, b, a] = generator(x, y);
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = a;
    }
  }
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  return tex;
}

export function initWebGlAmbientUnderlay(canvas: HTMLCanvasElement): WebGlAmbientHandle | null {
  try {
    // Rule 10: ALWAYS preserveDrawingBuffer: false (prevents SwiftShader compositor screenshot stalls)
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    if (!gl) return null;

    let isSwiftShader = false;
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) {
        const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '').toLowerCase();
        isSwiftShader = renderer.includes('swiftshader') || renderer.includes('llvmpipe');
      }
    } catch {
      // ignore
    }

    const compileShader = (type: number, src: string): WebGLShader | null => {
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

    const vs = compileShader(gl.VERTEX_SHADER, AMBIENT_VERT_SRC);
    const fs = compileShader(gl.FRAGMENT_SHADER, AMBIENT_FRAG_SRC);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return null;
    }

    const prog = gl.createProgram();
    if (!prog) return null;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return null;
    }

    const cols = GRID_SEGMENTS;
    const rows = GRID_SEGMENTS;
    const vertices = new Float32Array((cols + 1) * (rows + 1) * 4);
    let vOff = 0;
    for (let r = 0; r <= rows; r += 1) {
      const v = r / rows;
      const ny = v * 2 - 1;
      for (let c = 0; c <= cols; c += 1) {
        const u = c / cols;
        vertices[vOff++] = u * 2 - 1;
        vertices[vOff++] = ny;
        vertices[vOff++] = u;
        vertices[vOff++] = 1 - v;
      }
    }

    const indices = new Uint16Array(cols * rows * 6);
    let iOff = 0;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const tl = r * (cols + 1) + c;
        const tr = tl + 1;
        const bl = tl + (cols + 1);
        const br = bl + 1;
        indices[iOff++] = tl;
        indices[iOff++] = bl;
        indices[iOff++] = tr;
        indices[iOff++] = tr;
        indices[iOff++] = bl;
        indices[iOff++] = br;
      }
    }

    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    const ebo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

    const locPos = gl.getAttribLocation(prog, 'aPos');
    const locUv = gl.getAttribLocation(prog, 'aUv');
    gl.enableVertexAttribArray(locPos);
    gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(locUv);
    gl.vertexAttribPointer(locUv, 2, gl.FLOAT, false, 16, 8);
    gl.bindVertexArray(null);

    const grainTex = createProceduralTexture(gl, 64, (x, y) => {
      const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const g = Math.floor((hash - Math.floor(hash)) * 255);
      return [g, g, g, 255];
    });
    const lutTex = createProceduralTexture(gl, 64, (x, y) => {
      const u = x / 63;
      const v = y / 63;
      const falloff = Math.max(0, 1 - u * u);
      return [
        Math.floor(falloff * 255),
        Math.floor((0.4 + 0.6 * Math.sin(v * Math.PI)) * 255),
        Math.floor((1 - u * 0.5) * 255),
        255,
      ];
    });

    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uDark = gl.getUniformLocation(prog, 'uDark');
    const uMode = gl.getUniformLocation(prog, 'uMode');
    const uRes = gl.getUniformLocation(prog, 'uRes');
    const uGrainTex = gl.getUniformLocation(prog, 'uGrainTex');
    const uLutTex = gl.getUniformLocation(prog, 'uLutTex');

    return {
      triangles: cols * rows * 2,
      shaders: 1,
      textures: (grainTex ? 1 : 0) + (lutTex ? 1 : 0),
      drawCalls: 12,
      isSwiftShader,
      render(simSec, isDark, modeIdx, cssW, cssH) {
        // Rule 9: swiftshaderMaxDpr = 1.0 for crisp edges + zero compositor overhead
        const maxDpr = isSwiftShader ? 1.0 : 1.5;
        const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
        const w = Math.max(1, Math.floor(cssW * dpr));
        const h = Math.max(1, Math.floor(cssH * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        gl.viewport(0, 0, w, h);
        gl.useProgram(prog);
        gl.bindVertexArray(vao);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, grainTex);
        gl.uniform1i(uGrainTex, 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, lutTex);
        gl.uniform1i(uLutTex, 1);
        gl.uniform1f(uTime, simSec);
        gl.uniform1f(uDark, isDark ? 1.0 : 0.0);
        gl.uniform1f(uMode, modeIdx);
        gl.uniform2f(uRes, cssW, cssH);
        gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
        gl.bindVertexArray(null);
      },
      dispose() {
        if (grainTex) gl.deleteTexture(grainTex);
        if (lutTex) gl.deleteTexture(lutTex);
        if (vbo) gl.deleteBuffer(vbo);
        if (ebo) gl.deleteBuffer(ebo);
        if (vao) gl.deleteVertexArray(vao);
        gl.deleteProgram(prog);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      },
    };
  } catch {
    return null;
  }
}
