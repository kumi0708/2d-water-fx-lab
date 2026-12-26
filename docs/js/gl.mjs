// WebGL2 を「2D の画像処理装置」として使うための薄い道具。
// 行列も深度バッファも持たない。あるのは板と、テクスチャと、重ね順だけ。

export function createGL(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance',
  });
  if (!gl) throw new Error('WebGL2 を使えません');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) {
    throw new Error('浮動小数点の描画先を使えません');
  }
  gl.getExtension('OES_texture_float_linear');
  gl.disable(gl.DEPTH_TEST);
  const emptyVao = gl.createVertexArray();

  function compile(type, source, name) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n' + source);
    gl.compileShader(shader);
    return { shader, name };
  }
  function check({ shader, name }) {
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return;
    const log = gl.getShaderInfoLog(shader);
    const at = /ERROR: \d+:(\d+)/.exec(log)?.[1];
    const lines = gl.getShaderSource(shader).split('\n');
    const near = at ? lines.slice(Math.max(0, at - 3), +at + 1).join('\n') : '';
    throw new Error(name + ': ' + log + '\n' + near);
  }

  // 値の型はシェーダー側の宣言から分かるので、呼び出し側は名前と値だけを渡す
  function program(name, vertex, fragment) {
    const parts = [compile(gl.VERTEX_SHADER, vertex, name + '.vert'), compile(gl.FRAGMENT_SHADER, fragment, name + '.frag')];
    const id = gl.createProgram();
    parts.forEach(({ shader }) => gl.attachShader(id, shader));
    gl.linkProgram(id);
    let slots = null;
    function locate() {
      parts.forEach(check);
      if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(name + ': ' + gl.getProgramInfoLog(id));
      slots = new Map();
      let unit = 0;
      for (let i = 0; i < gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); i++) {
        const info = gl.getActiveUniform(id, i);
        const key = info.name.replace(/\[0\]$/, '');
        const slot = { at: gl.getUniformLocation(id, info.name), type: info.type, unit: -1 };
        if (info.type === gl.SAMPLER_2D) slot.unit = unit++;
        slots.set(key, slot);
      }
    }
    return {
      use(...bags) {
        if (!slots) locate();
        gl.useProgram(id);
        for (const [key, slot] of slots) {
          let value;
          for (const bag of bags) if (bag[key] !== undefined) { value = bag[key]; break; }
          if (value === undefined) continue;
          if (slot.unit >= 0) {
            gl.activeTexture(gl.TEXTURE0 + slot.unit);
            gl.bindTexture(gl.TEXTURE_2D, value.texture ?? value);
            gl.uniform1i(slot.at, slot.unit);
          } else if (slot.type === gl.FLOAT) typeof value === 'number' ? gl.uniform1f(slot.at, value) : gl.uniform1fv(slot.at, value);
          else if (slot.type === gl.FLOAT_VEC2) gl.uniform2fv(slot.at, value);
          else if (slot.type === gl.FLOAT_VEC3) gl.uniform3fv(slot.at, value);
          else if (slot.type === gl.FLOAT_VEC4) gl.uniform4fv(slot.at, value);
          else if (slot.type === gl.INT) gl.uniform1i(slot.at, value);
        }
      },
    };
  }

  const formats = {
    rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT],
    rg16f: [gl.RG16F, gl.RG, gl.HALF_FLOAT],
    rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE],
  };
  function target(format, { filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, mips = false } = {}) {
    const texture = gl.createTexture(), buffer = gl.createFramebuffer();
    const [internal, layout, type] = formats[format];
    const self = {
      texture, buffer, width: 0, height: 0,
      resize(w, h) {
        w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
        if (w === self.width && h === self.height) return;
        self.width = w; self.height = h;
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, layout, type, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      },
      makeMips() { gl.bindTexture(gl.TEXTURE_2D, texture); gl.generateMipmap(gl.TEXTURE_2D); },
    };
    return self;
  }
  function into(where, clear) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, where ? where.buffer : null);
    gl.viewport(0, 0, where ? where.width : gl.drawingBufferWidth, where ? where.height : gl.drawingBufferHeight);
    if (clear) { gl.clearColor(...clear); gl.clear(gl.COLOR_BUFFER_BIT); }
  }
  // 画面をおおう三角形 1 枚
  function fill() { gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); }

  // 1 個 = float の並び、というインスタンス描画
  function instances(layout, capacity) {
    const stride = layout.reduce((a, b) => a + b, 0), data = new Float32Array(capacity * stride);
    const vao = gl.createVertexArray(), vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    let offset = 0;
    layout.forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, offset * 4);
      gl.vertexAttribDivisor(i, 1);
      offset += size;
    });
    gl.bindVertexArray(null);
    return {
      data, stride, capacity,
      draw(count, vertices = 4) {
        if (!count) return;
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * stride);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, vertices, count);
      },
    };
  }
  function drawEmpty(vertices, count) { gl.bindVertexArray(emptyVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, vertices, count); }
  function blend(mode) {
    if (!mode) { gl.disable(gl.BLEND); return; }
    gl.enable(gl.BLEND);
    if (mode === 'add') gl.blendFunc(gl.ONE, gl.ONE);
    if (mode === 'over') gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // 色だけを重ね、アルファに入れてあるレイヤー番号は残す
    if (mode === 'keep') gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
  }
  return { gl, program, target, into, fill, instances, drawEmpty, blend };
}

export const fullVertex = `
out vec2 uv;
void main(){
  uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
