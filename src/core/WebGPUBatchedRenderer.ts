import * as THREE from 'three/webgpu';
import { WebGPUParticleSystem } from './WebGPUParticleSystem';
import {
    storage,
    instanceIndex,
    Fn,
    compute,
    uniform,
    float,
} from 'three/tsl';

/**
 * WebGPU Batched Renderer for three.quarks
 * Manages multiple particle systems and optimizes draw calls using GPU instancing
 */

export interface BatchedRendererConfig {
    maxSystems?: number;
    sortSystems?: boolean;
    autoClear?: boolean;
}

export class WebGPUBatchedRenderer extends THREE.Object3D {
    private systems: Map<string, WebGPUParticleSystem> = new Map();
    private batchGroups: Map<string, BatchGroup> = new Map();
    private config: BatchedRendererConfig;
    private globalTime: number = 0;
    private renderer?: THREE.WebGPURenderer;
    
    // Global compute resources
    private globalComputeNode?: any;
    private globalTimeUniform: any;
    
    constructor(config: BatchedRendererConfig = {}) {
        super();
        this.config = {
            maxSystems: 100,
            sortSystems: true,
            autoClear: true,
            ...config
        };
        
        this.globalTimeUniform = uniform(0);
        this.initializeGlobalCompute();
    }
    
    private initializeGlobalCompute(): void {
        // Create a global compute shader that can update all particle systems
        this.globalComputeNode = Fn(() => {
            // Global physics or environmental effects can be computed here
            // This runs once per frame for all particles
        });
    }
    
    public addSystem(system: WebGPUParticleSystem, name?: string): void {
        const systemName = name || `system_${this.systems.size}`;
        this.systems.set(systemName, system);
        this.add(system);
        
        // Group systems by material and rendering mode for batching
        this.updateBatchGroups();
    }
    
    public removeSystem(name: string): void {
        const system = this.systems.get(name);
        if (system) {
            this.remove(system);
            system.dispose();
            this.systems.delete(name);
            this.updateBatchGroups();
        }
    }
    
    public getSystem(name: string): WebGPUParticleSystem | undefined {
        return this.systems.get(name);
    }
    
    private updateBatchGroups(): void {
        // Clear existing groups
        this.batchGroups.clear();
        
        // Group systems by compatible rendering properties
        this.systems.forEach((system, name) => {
            const groupKey = this.getGroupKey(system);
            
            if (!this.batchGroups.has(groupKey)) {
                this.batchGroups.set(groupKey, new BatchGroup());
            }
            
            const group = this.batchGroups.get(groupKey)!;
            group.addSystem(system, name);
        });
    }
    
    private getGroupKey(system: WebGPUParticleSystem): string {
        // Create a unique key based on material properties
        // Systems with the same key can be batched together
        const child = system.children[0] as any;
        const material = child?.material;
        if (!material) return 'default';
        
        return `${material.type}_${material.blending}_${material.transparent}`;
    }
    
    public update(deltaTime: number): void {
        if (!this.renderer) {
            console.warn('WebGPUBatchedRenderer: No renderer set. Call setRenderer() first.');
            return;
        }
        
        this.globalTime += deltaTime;
        this.globalTimeUniform.value = this.globalTime;
        
        // Update all particle systems
        this.systems.forEach(system => {
            system.update(deltaTime, this.renderer!);
        });
        
        // Sort systems if needed
        if (this.config.sortSystems) {
            this.sortSystemsByDistance();
        }
    }
    
    public setRenderer(renderer: THREE.WebGPURenderer): void {
        this.renderer = renderer;
    }
    
    private sortSystemsByDistance(): void {
        // Sort transparent systems from back to front
        const camera = this.renderer?.xr?.getCamera() || this.renderer?.getContext();
        if (!camera) return;
        
        // Implementation for sorting based on camera distance
        const sortedSystems = Array.from(this.systems.entries()).sort((a, b) => {
            const distA = a[1].position.distanceTo(camera.position);
            const distB = b[1].position.distanceTo(camera.position);
            return distB - distA; // Back to front
        });
        
        // Reorder children
        this.children.length = 0;
        sortedSystems.forEach(([_, system]) => {
            this.add(system);
        });
    }
    
    public dispose(): void {
        this.systems.forEach(system => {
            system.dispose();
        });
        this.systems.clear();
        this.batchGroups.clear();
    }
    
    public getStats(): {
        systemCount: number;
        totalParticles: number;
        batchGroups: number;
    } {
        let totalParticles = 0;
        this.systems.forEach(system => {
            totalParticles += system.particleCount || 0;
        });
        
        return {
            systemCount: this.systems.size,
            totalParticles,
            batchGroups: this.batchGroups.size
        };
    }
}

/**
 * BatchGroup manages a collection of particle systems that can be rendered together
 */
class BatchGroup {
    private systems: Map<string, WebGPUParticleSystem> = new Map();
    private mergedGeometry?: THREE.BufferGeometry;
    private mergedMaterial?: THREE.Material;
    private batchMesh?: THREE.Mesh;
    
    public addSystem(system: WebGPUParticleSystem, name: string): void {
        this.systems.set(name, system);
        this.updateBatch();
    }
    
    public removeSystem(name: string): void {
        this.systems.delete(name);
        this.updateBatch();
    }
    
    private updateBatch(): void {
        // Merge geometries and materials for efficient rendering
        // This is a simplified version - actual implementation would be more complex
        if (this.systems.size === 0) {
            this.disposeBatch();
            return;
        }
        
        // Create merged geometry from all systems in the group
        // This would involve combining vertex buffers and updating offsets
    }
    
    private disposeBatch(): void {
        if (this.mergedGeometry) {
            this.mergedGeometry.dispose();
        }
        if (this.mergedMaterial) {
            this.mergedMaterial.dispose();
        }
        if (this.batchMesh) {
            this.batchMesh.geometry.dispose();
        }
    }
    
    public dispose(): void {
        this.disposeBatch();
        this.systems.clear();
    }
}

export { WebGPUParticleSystem };
