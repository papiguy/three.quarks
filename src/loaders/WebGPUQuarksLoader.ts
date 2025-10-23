import * as THREE from 'three/webgpu';
import { WebGPUParticleSystem, ParticleSystemConfig } from '../core/WebGPUParticleSystem';
import { WebGPUBatchedRenderer } from '../core/WebGPUBatchedRenderer';
import * as Behaviors from '../behaviors/WebGPUBehaviors';
import * as EmitterShapes from '../emitters/WebGPUEmitterShapes';

/**
 * WebGPU QuarksLoader - Loads three.quarks JSON format and converts to WebGPU particle systems
 */
export class WebGPUQuarksLoader {
    private textureLoader: THREE.TextureLoader;
    private loadedTextures: Map<string, THREE.Texture> = new Map();
    
    constructor() {
        this.textureLoader = new THREE.TextureLoader();
    }
    
    /**
     * Load particle system from JSON
     */
    public async load(
        url: string,
        onLoad?: (particleSystem: THREE.Object3D) => void,
        onProgress?: (event: ProgressEvent) => void,
        onError?: (error: Error) => void
    ): Promise<THREE.Object3D> {
        try {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`Failed to load: ${response.statusText}`);
            }
            
            const json = await response.json();
            const particleSystem = await this.parse(json);
            
            if (onLoad) {
                onLoad(particleSystem);
            }
            
            return particleSystem;
        } catch (error) {
            if (onError) {
                onError(error as Error);
            }
            throw error;
        }
    }
    
    /**
     * Parse JSON data into WebGPU particle system
     */
    public async parse(json: any): Promise<THREE.Object3D> {
        const container = new THREE.Object3D();
        
        // Handle both single system and multiple systems
        if (json.emitters) {
            // Multiple emitters
            for (const emitterData of json.emitters) {
                const system = await this.parseEmitter(emitterData);
                container.add(system);
            }
        } else if (json.emitter) {
            // Single emitter
            const system = await this.parseEmitter(json.emitter);
            container.add(system);
        } else {
            // Direct system configuration
            const system = await this.parseEmitter(json);
            container.add(system);
        }
        
        return container;
    }
    
    /**
     * Parse individual emitter configuration
     */
    private async parseEmitter(emitterData: any): Promise<WebGPUParticleSystem> {
        // Load texture if specified
        let texture: THREE.Texture | undefined;
        if (emitterData.texture || emitterData.material?.texture) {
            const textureUrl = emitterData.texture || emitterData.material.texture;
            texture = await this.loadTexture(textureUrl);
        }
        
        // Convert old format to new WebGPU config
        const config: ParticleSystemConfig = {
            maxParticles: emitterData.maxParticle || emitterData.maxParticles || 1000,
            duration: emitterData.duration || 5,
            looping: emitterData.looping !== false,
            worldSpace: emitterData.worldSpace || false,
            
            // Emission
            emissionRate: this.parseValue(emitterData.emissionOverTime) || 10,
            emissionBursts: this.parseEmissionBursts(emitterData.emissionBursts),
            
            // Particle properties
            startLife: this.parseRange(emitterData.startLife, 1, 3),
            startSpeed: this.parseRange(emitterData.startSpeed, 1, 5),
            startSize: this.parseRange(emitterData.startSize, 0.1, 0.5),
            startColor: this.parseColor(emitterData.startColor),
            startRotation: this.parseRange(emitterData.startRotation, 0, 0),
            
            // Shape
            emitterShape: this.parseShapeType(emitterData.shape),
            shapeRadius: emitterData.shape?.radius || 1,
            shapeAngle: emitterData.shape?.angle || Math.PI / 4,
            
            // Material
            texture,
            blending: this.parseBlending(emitterData.material?.blending || emitterData.blending),
            transparent: emitterData.material?.transparent !== false,
            
            // Render
            renderMode: this.parseRenderMode(emitterData.renderMode),
            renderOrder: emitterData.renderOrder || 0,
        };
        
        // Create particle system
        const system = new WebGPUParticleSystem(config);
        
        // Set position if specified
        if (emitterData.position) {
            system.position.set(
                emitterData.position.x || 0,
                emitterData.position.y || 0,
                emitterData.position.z || 0
            );
        }
        
        // Add behaviors
        if (emitterData.behaviors) {
            this.parseBehaviors(emitterData.behaviors, system);
        }
        
        // Set name if specified
        if (emitterData.name) {
            system.name = emitterData.name;
        }
        
        return system;
    }
    
    /**
     * Parse value from old format
     */
    private parseValue(value: any): number | undefined {
        if (value === undefined || value === null) {
            return undefined;
        }
        
        if (typeof value === 'number') {
            return value;
        }
        
        if (value.value !== undefined) {
            return value.value;
        }
        
        if (value.constant !== undefined) {
            return value.constant;
        }
        
        return undefined;
    }
    
    /**
     * Parse range values
     */
    private parseRange(value: any, defaultMin: number, defaultMax: number): { min: number; max: number } {
        if (!value) {
            return { min: defaultMin, max: defaultMax };
        }
        
        if (typeof value === 'number') {
            return { min: value, max: value };
        }
        
        if (value.min !== undefined && value.max !== undefined) {
            return { min: value.min, max: value.max };
        }
        
        if (value.a !== undefined && value.b !== undefined) {
            return { min: value.a, max: value.b };
        }
        
        return { min: defaultMin, max: defaultMax };
    }
    
    /**
     * Parse color value
     */
    private parseColor(value: any): THREE.Vector4 {
        if (!value) {
            return new THREE.Vector4(1, 1, 1, 1);
        }
        
        if (value.r !== undefined) {
            return new THREE.Vector4(value.r, value.g || 0, value.b || 0, value.a || 1);
        }
        
        if (value.x !== undefined) {
            return new THREE.Vector4(value.x, value.y || 0, value.z || 0, value.w || 1);
        }
        
        if (Array.isArray(value)) {
            return new THREE.Vector4(value[0] || 1, value[1] || 1, value[2] || 1, value[3] || 1);
        }
        
        return new THREE.Vector4(1, 1, 1, 1);
    }
    
    /**
     * Parse emission bursts
     */
    private parseEmissionBursts(bursts: any): Array<any> | undefined {
        if (!bursts || !Array.isArray(bursts)) {
            return undefined;
        }
        
        return bursts.map(burst => ({
            time: burst.time || 0,
            count: this.parseValue(burst.count) || 1,
            cycle: burst.cycle || 1,
            interval: burst.interval || 0.01,
            probability: burst.probability || 1,
        }));
    }
    
    /**
     * Parse shape type
     */
    private parseShapeType(shape: any): 'point' | 'sphere' | 'box' | 'cone' | 'mesh' {
        if (!shape) {
            return 'point';
        }
        
        const type = shape.type || shape.constructor?.name || 'point';
        
        switch (type.toLowerCase()) {
            case 'point':
            case 'pointemitter':
                return 'point';
            case 'sphere':
            case 'sphereemitter':
                return 'sphere';
            case 'box':
            case 'boxemitter':
                return 'box';
            case 'cone':
            case 'coneemitter':
                return 'cone';
            case 'mesh':
            case 'meshemitter':
                return 'mesh';
            default:
                return 'point';
        }
    }
    
    /**
     * Parse blending mode
     */
    private parseBlending(blending: any): THREE.Blending {
        if (typeof blending === 'number') {
            return blending as THREE.Blending;
        }
        
        switch (blending?.toLowerCase()) {
            case 'additive':
            case 'additiveblending':
                return THREE.AdditiveBlending;
            case 'subtractive':
            case 'subtractiveblending':
                return THREE.SubtractiveBlending;
            case 'multiply':
            case 'multiplyblending':
                return THREE.MultiplyBlending;
            case 'normal':
            case 'normalblending':
                return THREE.NormalBlending;
            default:
                return THREE.NormalBlending;
        }
    }
    
    /**
     * Parse render mode
     */
    private parseRenderMode(mode: any): 'billboard' | 'stretchedBillboard' | 'mesh' | 'trail' {
        if (!mode) {
            return 'billboard';
        }
        
        const modeStr = (typeof mode === 'string' ? mode : mode.type || 'billboard').toLowerCase();
        
        switch (modeStr) {
            case 'billboard':
            case 'billboardbatch':
                return 'billboard';
            case 'stretchedbillboard':
            case 'stretched':
                return 'stretchedBillboard';
            case 'mesh':
            case 'meshbatch':
                return 'mesh';
            case 'trail':
            case 'trailbatch':
                return 'trail';
            default:
                return 'billboard';
        }
    }
    
    /**
     * Parse and add behaviors to the system
     */
    private parseBehaviors(behaviors: any[], system: WebGPUParticleSystem): void {
        for (const behaviorData of behaviors) {
            const behavior = this.createBehavior(behaviorData);
            if (behavior) {
                // Note: The actual WebGPUParticleSystem would need an addBehavior method
                // This is a placeholder for the actual implementation
                (system as any).addBehavior?.(behavior);
            }
        }
    }
    
    /**
     * Create behavior from JSON data
     */
    private createBehavior(behaviorData: any): Behaviors.WebGPUBehavior | null {
        const type = behaviorData.type || behaviorData.constructor?.name;
        
        switch (type) {
            case 'ColorOverLife':
                return new Behaviors.ColorOverLife(
                    this.parseColor(behaviorData.startColor || behaviorData.colorA),
                    this.parseColor(behaviorData.endColor || behaviorData.colorB),
                    behaviorData.ease || 'linear'
                );
                
            case 'SizeOverLife':
                return new Behaviors.SizeOverLife(
                    this.parseValue(behaviorData.startSize) || 1,
                    this.parseValue(behaviorData.endSize) || 0
                );
                
            case 'RotationOverLife':
                return new Behaviors.RotationOverLife(
                    new THREE.Vector3(
                        behaviorData.angularVelocity?.x || 0,
                        behaviorData.angularVelocity?.y || 0,
                        behaviorData.angularVelocity?.z || 1
                    )
                );
                
            case 'ForceOverLife':
            case 'Force':
                return new Behaviors.ForceOverLife(
                    new THREE.Vector3(
                        behaviorData.force?.x || behaviorData.fx || 0,
                        behaviorData.force?.y || behaviorData.fy || -9.8,
                        behaviorData.force?.z || behaviorData.fz || 0
                    ),
                    behaviorData.space || 'world'
                );
                
            default:
                console.warn(`Unknown behavior type: ${type}`);
                return null;
        }
    }
    
    /**
     * Load texture with caching
     */
    private async loadTexture(url: string): Promise<THREE.Texture> {
        if (this.loadedTextures.has(url)) {
            return this.loadedTextures.get(url)!;
        }
        
        return new Promise((resolve, reject) => {
            this.textureLoader.load(
                url,
                (texture) => {
                    this.loadedTextures.set(url, texture);
                    resolve(texture);
                },
                undefined,
                (error) => {
                    reject(error);
                }
            );
        });
    }
    
    /**
     * Dispose of loaded resources
     */
    public dispose(): void {
        this.loadedTextures.forEach(texture => {
            texture.dispose();
        });
        this.loadedTextures.clear();
    }
}

/**
 * Utility functions for working with WebGPU particle systems
 */
export class WebGPUQuarksUtil {
    /**
     * Add particle system to batch renderer
     */
    static addToBatchRenderer(
        particleSystem: THREE.Object3D,
        batchRenderer: WebGPUBatchedRenderer
    ): void {
        particleSystem.traverse(child => {
            if (child instanceof WebGPUParticleSystem) {
                batchRenderer.addSystem(child, child.name || undefined);
            }
        });
    }
    
    /**
     * Play all particle systems in an object
     */
    static play(object: THREE.Object3D): void {
        object.traverse(child => {
            if (child instanceof WebGPUParticleSystem) {
                child.play();
            }
        });
    }
    
    /**
     * Pause all particle systems in an object
     */
    static pause(object: THREE.Object3D): void {
        object.traverse(child => {
            if (child instanceof WebGPUParticleSystem) {
                child.pause();
            }
        });
    }
    
    /**
     * Stop all particle systems in an object
     */
    static stop(object: THREE.Object3D): void {
        object.traverse(child => {
            if (child instanceof WebGPUParticleSystem) {
                child.stop();
            }
        });
    }
    
    /**
     * Set auto-destroy for particle systems
     */
    static setAutoDestroy(object: THREE.Object3D, autoDestroy: boolean): void {
        object.traverse(child => {
            if (child instanceof WebGPUParticleSystem) {
                (child as any).autoDestroy = autoDestroy;
            }
        });
    }
}
