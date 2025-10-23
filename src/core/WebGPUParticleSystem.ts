import * as THREE from 'three/webgpu';
import {
    attribute,
    compute,
    float,
    instanceIndex,
    storage,
    vec3,
    vec4,
    Fn,
    uniform,
    texture,
    uv,
    mix,
    sin,
    cos,
} from 'three/tsl';

import { WebGPUBehavior } from '../behaviors/WebGPUBehaviors';

/**
 * WebGPU-based Particle System for three.quarks
 * This is a modern implementation using compute shaders for particle simulation
 */

export interface ParticleSystemConfig {
    maxParticles?: number;
    duration?: number;
    looping?: boolean;
    worldSpace?: boolean;

    // Emission
    emissionRate?: number;
    emissionBursts?: Array<{
        time: number;
        count: number;
        cycle?: number;
        interval?: number;
        probability?: number;
    }>;
    
    // Particle properties
    startLife?: { min: number; max: number };
    startSpeed?: { min: number; max: number };
    startSize?: { min: number; max: number };
    startColor?: THREE.Vector4;
    startRotation?: { min: number; max: number };
    
    // Shape
    emitterShape?: 'point' | 'sphere' | 'box' | 'cone' | 'mesh';
    shapeRadius?: number;
    shapeAngle?: number;
    
    // Material
    texture?: THREE.Texture;
    blending?: THREE.Blending;
    transparent?: boolean;
    
    // Render
    renderMode?: 'billboard' | 'stretchedBillboard' | 'mesh' | 'trail';
    renderOrder?: number;
}

export class WebGPUParticleSystem extends THREE.Object3D {
    private config: ParticleSystemConfig;
    public particleCount: number;
    private time: number = 0;
    private isPlaying: boolean = false;
    
    // WebGPU compute resources
    private computeShader: any;
    private particleBufferNode: any;
    private velocityBufferNode: any;
    private lifeBufferNode: any;
    private colorBufferNode: any;
    
    // Rendering resources
    public geometry!: THREE.BufferGeometry;
    declare public material: THREE.PointsNodeMaterial | THREE.MeshBasicNodeMaterial;
    public points!: THREE.Points | THREE.InstancedMesh;
    
    // Uniform nodes
    private timeUniform: any;
    private deltaTimeUniform: any;
    private emitterPositionUniform: any;

    // Behaviors
    private behaviors: WebGPUBehavior[] = [];
    
    constructor(config: ParticleSystemConfig) {
        super();
        this.config = {
            maxParticles: 10000,
            duration: 5,
            looping: true,
            worldSpace: false,
            emissionRate: 100,
            startLife: { min: 1, max: 3 },
            startSpeed: { min: 1, max: 5 },
            startSize: { min: 0.1, max: 0.5 },
            startColor: new THREE.Vector4(1, 1, 1, 1),
            emitterShape: 'point',
            renderMode: 'billboard',
            blending: THREE.AdditiveBlending,
            transparent: true,
            ...config
        };
        
        this.particleCount = this.config.maxParticles || 10000;
        this.initializeWebGPU();
        this.initializeGeometry();
        this.initializeMaterial();
        this.initializeComputeShader();
        this.createParticleSystem();
    }
    
    private initializeWebGPU(): void {
        // Initialize storage buffers for particle data
        const particleArray = new Float32Array(this.particleCount * 4); // x, y, z, w
        const velocityArray = new Float32Array(this.particleCount * 4);
        const lifeArray = new Float32Array(this.particleCount * 2); // current, max
        const colorArray = new Float32Array(this.particleCount * 4);
        
        // Initialize particle positions
        for (let i = 0; i < this.particleCount; i++) {
            const idx = i * 4;
            particleArray[idx] = 0;
            particleArray[idx + 1] = 0;
            particleArray[idx + 2] = 0;
            particleArray[idx + 3] = 1; // active flag
            
            // Random initial velocities
            velocityArray[idx] = (Math.random() - 0.5) * 2;
            velocityArray[idx + 1] = Math.random() * 2;
            velocityArray[idx + 2] = (Math.random() - 0.5) * 2;
            velocityArray[idx + 3] = 0;
            
            // Life values
            lifeArray[i * 2] = 0; // current life
            lifeArray[i * 2 + 1] = this.config.startLife!.min + Math.random() * 
                (this.config.startLife!.max - this.config.startLife!.min); // max life
            
            // Colors
            colorArray[idx] = this.config.startColor!.x;
            colorArray[idx + 1] = this.config.startColor!.y;
            colorArray[idx + 2] = this.config.startColor!.z;
            colorArray[idx + 3] = this.config.startColor!.w;
        }
        
        // Create storage buffer nodes using StorageBufferAttribute
        // Use count and itemSize parameters instead of passing typed arrays directly
        this.particleBufferNode = storage(new THREE.StorageBufferAttribute(this.particleCount, 4), 'vec4');
        this.velocityBufferNode = storage(new THREE.StorageBufferAttribute(this.particleCount, 4), 'vec4');
        this.lifeBufferNode = storage(new THREE.StorageBufferAttribute(this.particleCount, 2), 'vec2');
        this.colorBufferNode = storage(new THREE.StorageBufferAttribute(this.particleCount, 4), 'vec4');

        // Copy initialized data to the buffers
        this.particleBufferNode.value.array.set(particleArray);
        this.velocityBufferNode.value.array.set(velocityArray);
        this.lifeBufferNode.value.array.set(lifeArray);
        this.colorBufferNode.value.array.set(colorArray);
        
        // Create uniforms
        this.timeUniform = uniform(0);
        this.deltaTimeUniform = uniform(0.016);
        this.emitterPositionUniform = uniform(vec3(0, 0, 0));
    }
    
    private initializeGeometry(): void {
        if (this.config.renderMode === 'billboard') {
            // Create point geometry for billboard particles
            const positions = new Float32Array(this.particleCount * 3);
            const uvs = new Float32Array(this.particleCount * 2);
            const indices = new Float32Array(this.particleCount);
            
            for (let i = 0; i < this.particleCount; i++) {
                // Initialize positions to prevent NaN values
                positions[i * 3] = 0;
                positions[i * 3 + 1] = 0;
                positions[i * 3 + 2] = 0;

                indices[i] = i;
                uvs[i * 2] = (i % 32) / 32;
                uvs[i * 2 + 1] = Math.floor(i / 32) / 32;
            }
            
            this.geometry = new THREE.BufferGeometry();
            this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            this.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
            this.geometry.setAttribute('particleIndex', new THREE.BufferAttribute(indices, 1));
        } else if (this.config.renderMode === 'mesh') {
            // Use instanced mesh for mesh particles
            this.geometry = new THREE.SphereGeometry(0.5, 8, 8);
        }
    }
    
    private initializeMaterial(): void {
        // Create TSL-based material for WebGPU
        const particlePositions = this.particleBufferNode.element(instanceIndex);
        const particleVelocities = this.velocityBufferNode.element(instanceIndex);
        const particleLife = this.lifeBufferNode.element(instanceIndex);
        const particleColors = this.colorBufferNode.element(instanceIndex);
        
        // Vertex shader logic using TSL
        const vertexNode = Fn(() => {
            const pos = particlePositions.xyz;
            const life = particleLife.x;
            const maxLife = particleLife.y;
            const lifeRatio = life.div(maxLife);
            
            // Apply size over life
            const size = mix(float(this.config.startSize!.max), float(this.config.startSize!.min), lifeRatio);
            
            return vec4(pos, 1.0);
        });
        
        // Fragment shader logic using TSL
        const colorNode = Fn(() => {
            const life = particleLife.x;
            const maxLife = particleLife.y;
            const lifeRatio = life.div(maxLife);
            const color = particleColors;
            
            // Fade out based on life
            const alpha = mix(1.0, 0.0, lifeRatio);
            
            return vec4(color.xyz, color.w.mul(alpha));
        });
        
        if (this.config.renderMode === 'billboard') {
            this.material = new THREE.PointsNodeMaterial({
                transparent: this.config.transparent,
                blending: this.config.blending,
                depthWrite: false,
                sizeAttenuation: true,
            });
            
            this.material.positionNode = vertexNode();
            this.material.colorNode = colorNode();
            
            if (this.config.texture) {
                const textureNode = texture(this.config.texture as any);
                this.material.colorNode = (this.material.colorNode as any).mul(textureNode);
            }
        } else {
            this.material = new THREE.MeshBasicNodeMaterial({
                transparent: this.config.transparent,
                blending: this.config.blending,
            });
            
            this.material.positionNode = vertexNode();
            this.material.colorNode = colorNode();
        }
    }
    
    private initializeComputeShader(): void {
        // Create compute shader for particle simulation
        const computeFn = Fn(() => {
            const id = instanceIndex;
            const particle = this.particleBufferNode.element(id);
            const velocity = this.velocityBufferNode.element(id);
            const life = this.lifeBufferNode.element(id);
            
            const dt = this.deltaTimeUniform;
            const time = this.timeUniform;
            
            // Update life
            const currentLife = life.x;
            const maxLife = life.y;
            const newLife = currentLife.add(dt);
            
            // Check if particle should respawn
            const shouldRespawn = newLife.greaterThan(maxLife);
            
            // Update position
            const gravity = vec3(0, -9.8, 0);
            const newVelocity = velocity.xyz.add(gravity.mul(dt));
            const newPosition = particle.xyz.add(newVelocity.mul(dt));
            
            // Respawn logic
            const respawnPosition = this.emitterPositionUniform;
            const finalPosition = mix(newPosition, respawnPosition, shouldRespawn);
            const finalLife = mix(newLife, 0, shouldRespawn);
            
            // Write back
            particle.xyz.assign(finalPosition);
            velocity.xyz.assign(newVelocity);
            life.x.assign(finalLife);
        });

        this.computeShader = computeFn().compute(this.particleCount);
    }
    
    private createParticleSystem(): void {
        if (this.config.renderMode === 'billboard') {
            this.points = new THREE.Points(this.geometry, this.material);
            this.add(this.points);
        } else if (this.config.renderMode === 'mesh') {
            this.points = new THREE.InstancedMesh(
                this.geometry,
                this.material,
                this.particleCount
            );
            this.add(this.points);
        }
    }
    
    public play(): void {
        this.isPlaying = true;
    }
    
    public pause(): void {
        this.isPlaying = false;
    }
    
    public stop(): void {
        this.isPlaying = false;
        this.time = 0;
        this.resetParticles();
    }
    
    public update(deltaTime: number, renderer: THREE.WebGPURenderer): void {
        if (!this.isPlaying) return;
        
        this.time += deltaTime;
        
        // Update uniforms
        this.timeUniform.value = this.time;
        this.deltaTimeUniform.value = deltaTime;
        this.emitterPositionUniform.value.copy(this.position);
        
        // Execute compute shader
        renderer.computeAsync(this.computeShader);
        
        // Handle looping
        if (!this.config.looping && this.time >= (this.config.duration || 5)) {
            this.stop();
        } else if (this.config.looping && this.time >= (this.config.duration || 5)) {
            this.time = 0;
        }
    }
    
    private resetParticles(): void {
        // Reset all particles to initial state
        const particleArray = this.particleBufferNode.value;
        const lifeArray = this.lifeBufferNode.value;
        
        for (let i = 0; i < this.particleCount; i++) {
            lifeArray[i * 2] = 0;
        }
    }

    public addBehavior(behavior: WebGPUBehavior): void {
        this.behaviors.push(behavior);
        // Note: For full behavior integration, the compute shader would need to be rebuilt
        // with the behavior's compute nodes. This is a simplified implementation.
    }

    public removeBehavior(behavior: WebGPUBehavior): void {
        const index = this.behaviors.indexOf(behavior);
        if (index > -1) {
            this.behaviors.splice(index, 1);
        }
    }

    public getBehaviors(): WebGPUBehavior[] {
        return [...this.behaviors];
    }

    public dispose(): void {
        this.geometry.dispose();
        if (this.material) {
            this.material.dispose();
        }
        if (this.points) {
            this.remove(this.points);
        }
    }
}

// Export additional types and utilities
export { THREE };
