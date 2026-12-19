// Headless test shim: real three.js, but with a no-op WebGL renderer
export * from '../node_modules/three/build/three.module.js';
export class WebGLRenderer {
  constructor() { this.shadowMap = {}; this.calls = 0; }
  setPixelRatio() {} setSize() {} render() { this.calls++; }
}
