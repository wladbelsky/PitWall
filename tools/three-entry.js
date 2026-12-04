// Entry for the vendored three.js bundle (tools/build_three.sh → js/three.min.js): three with WebGPURenderer and the
// node materials as one global THREE, TSL as THREE.TSL, plus the add-ons the wallpaper uses
export * from 'three/webgpu';
export * as TSL from 'three/tsl';
export { bloom } from 'three/addons/tsl/display/BloomNode.js';
export { ao } from 'three/addons/tsl/display/GTAONode.js';
export { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
export { fxaa } from 'three/addons/tsl/display/FXAANode.js';
export { traa } from 'three/addons/tsl/display/TRAANode.js';
export { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
