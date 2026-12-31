import { studioMesh } from './study-mesh.js';
import { vertex, fragment } from './study-shaders.js';

function program(gl) {
  const pipeline = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(pipeline, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(pipeline);
  if (!gl.getProgramParameter(pipeline, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(pipeline));
  gl.useProgram(pipeline);
  return pipeline;
}

// The study has its own small WebGL2 pass so it can draw while the
// rest of the site (including the C64's three.js renderer) streams in.
export function renderStudy(gl) {
  const pipeline = program(gl);
  const at = (name) => gl.getUniformLocation(pipeline, name);
  const uniforms = Object.fromEntries(
    ['camera', 'lamp', 'power', 'knobs', 'glow', 'focus', 'train'].map((name) => [name, at(name)]),
  );
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (const [index, width, offset] of [
    [0, 3, 0],
    [1, 2, 12],
    [2, 1, 20],
  ]) {
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, width, gl.FLOAT, false, 24, offset);
  }
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const maps = ['studio', 'cabinet', 'keyboard', 'deskLeft', 'deskRight', 'express'].map(
    (label, index) => {
      const texture = gl.createTexture();
      gl.uniform1i(at(label), index);
      let current;
      return (image) => {
        if (current === image) return;
        gl.activeTexture(gl.TEXTURE0 + index);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.generateMipmap(gl.TEXTURE_2D);
        current = image;
      };
    },
  );
  let count;
  return {
    resize(layout) {
      const { vertices, size, view } = studioMesh(layout);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform4f(at('room'), size.width, size.height, size.anchor, size.origin);
      gl.uniform4fv(at('hole'), view.bounds);
      gl.uniform4fv(at('crop'), view.crop);
      gl.uniform4f(
        at('line'),
        view.track,
        view.length,
        (view.length * view.width) / (view.height * 8),
        view.exit,
      );
      gl.uniform1f(at('floorY'), layout.floor);
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
      count = vertices.length / 6;
    },
    draw(pose, images, state) {
      maps[0](images.room);
      maps[1](images.cabinet);
      maps[2](images.keyboard);
      maps[3](images.left);
      maps[4](images.right);
      maps[5](state.car);
      gl.uniform1f(uniforms.train, state.train);
      gl.uniformMatrix4fv(uniforms.camera, false, pose.world);
      gl.uniform1f(uniforms.power, Number(state.on));
      gl.uniform1f(uniforms.lamp, state.light);
      gl.uniform3fv(uniforms.knobs, state.knobs);
      gl.uniform3fv(uniforms.glow, state.glow);
      gl.uniform1f(uniforms.focus, pose.ratio);
      gl.drawArrays(gl.TRIANGLES, 0, count);
    },
  };
}
