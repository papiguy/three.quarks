/**
 * three.quarks WebGPU Migration
 * 
 * This is a modern WebGPU implementation of the three.quarks particle system library.
 * It leverages Three.js's WebGPU renderer and TSL (Three Shading Language) for
 * high-performance GPU-based particle simulation.
 * 
 * Key improvements over the original WebGL version:
 * - Compute shaders for particle simulation
 * - Better GPU utilization with storage buffers
 * - Modern TSL-based material system
 * - Improved batching and instancing
 * - Native WebGPU performance benefits
 */

// Core exports
export { WebGPUParticleSystem, type ParticleSystemConfig } from './core/WebGPUParticleSystem';
export { WebGPUBatchedRenderer, type BatchedRendererConfig } from './core/WebGPUBatchedRenderer';

// Import for default export
import { WebGPUParticleSystem } from './core/WebGPUParticleSystem';
import { WebGPUBatchedRenderer } from './core/WebGPUBatchedRenderer';
import { WebGPUQuarksLoader, WebGPUQuarksUtil } from './loaders/WebGPUQuarksLoader';

// Behaviors
export {
    WebGPUBehavior,
    ColorOverLife,
    SizeOverLife,
    RotationOverLife,
    ForceOverLife,
    NoiseMovement,
    AttractorBehavior,
    VortexBehavior,
    CollisionBehavior,
} from './behaviors/WebGPUBehaviors';

// Emitter Shapes
export {
    WebGPUEmitterShape,
    PointEmitter,
    SphereEmitter,
    BoxEmitter,
    ConeEmitter,
    CircleEmitter,
    HemisphereEmitter,
    LineEmitter,
    MeshSurfaceEmitter,
    RingEmitter,
    CustomEmitter,
} from './emitters/WebGPUEmitterShapes';

// Loaders and Utilities
export { WebGPUQuarksLoader, WebGPUQuarksUtil } from './loaders/WebGPUQuarksLoader';

// Re-export THREE for convenience
export * as THREE from 'three/webgpu';

// Version info
export const VERSION = '1.0.0-webgpu';

/**
 * Migration Guide from three.quarks to WebGPU version:
 * 
 * 1. Replace WebGLRenderer with WebGPURenderer:
 *    ```
 *    // Old
 *    const renderer = new THREE.WebGLRenderer();
 *    
 *    // New
 *    const renderer = new THREE.WebGPURenderer();
 *    await renderer.init();
 *    ```
 * 
 * 2. Replace BatchedRenderer with WebGPUBatchedRenderer:
 *    ```
 *    // Old
 *    const batchSystem = new BatchedRenderer();
 *    
 *    // New
 *    const batchSystem = new WebGPUBatchedRenderer();
 *    batchSystem.setRenderer(renderer);
 *    ```
 * 
 * 3. Replace ParticleSystem with WebGPUParticleSystem:
 *    ```
 *    // Old
 *    const system = new ParticleSystem(config);
 *    
 *    // New
 *    const system = new WebGPUParticleSystem(config);
 *    ```
 * 
 * 4. Update behaviors to use WebGPU versions:
 *    ```
 *    // All behaviors now use the WebGPU compute shader system
 *    system.addBehavior(new ColorOverLife(...));
 *    ```
 * 
 * 5. Update the render loop:
 *    ```
 *    function animate() {
 *        requestAnimationFrame(animate);
 *        
 *        const delta = clock.getDelta();
 *        batchSystem.update(delta);
 *        
 *        renderer.renderAsync(scene, camera);
 *    }
 *    ```
 * 
 * Benefits of the WebGPU version:
 * - Significantly better performance for large particle counts
 * - GPU-based physics simulation
 * - Modern compute shader support
 * - Better memory management with storage buffers
 * - Future-proof architecture
 */

// Default export for convenience
export default {
    WebGPUParticleSystem,
    WebGPUBatchedRenderer,
    WebGPUQuarksLoader,
    WebGPUQuarksUtil,
    VERSION,
};
