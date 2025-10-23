import * as THREE from 'three/webgpu';
import {
    vec3,
    float,
    Fn,
    sin,
    cos,
    sqrt,
    PI,
    hash,
    instanceIndex,
} from 'three/tsl';

/**
 * WebGPU Emitter Shapes for three.quarks
 * Shapes define how particles are emitted in 3D space
 */

export abstract class WebGPUEmitterShape {
    protected transform: THREE.Matrix4 = new THREE.Matrix4();
    
    abstract getEmissionNode(): any;
    
    public setTransform(transform: THREE.Matrix4): void {
        this.transform.copy(transform);
    }
}

/**
 * PointEmitter - Emits particles from a single point
 */
export class PointEmitter extends WebGPUEmitterShape {
    private position: THREE.Vector3;
    
    constructor(position: THREE.Vector3 = new THREE.Vector3(0, 0, 0)) {
        super();
        this.position = position;
    }
    
    getEmissionNode(): any {
        return Fn(({ particleIndex, random }: { particleIndex: any, random: any }) => {
            return vec3(this.position.x, this.position.y, this.position.z);
        });
    }
}

/**
 * SphereEmitter - Emits particles from within or on the surface of a sphere
 */
export class SphereEmitter extends WebGPUEmitterShape {
    private radius: number;
    private emitFromShell: boolean;
    
    constructor(radius: number = 1, emitFromShell: boolean = false) {
        super();
        this.radius = radius;
        this.emitFromShell = emitFromShell;
    }
    
    getEmissionNode(): any {
        return Fn(() => {
            // Generate random spherical coordinates using hash
            const id = instanceIndex;
            const random1 = hash(id);
            const random2 = hash(id.add(1));
            const random3 = hash(id.add(2));
            const theta = random1.mul(PI.mul(2));
            const phi = random2.mul(PI);
            
            let r: any = float(this.radius);
            if (!this.emitFromShell) {
                // Emit from within the sphere volume
                r = r.mul(sqrt(sqrt(random3)));
            }
            
            const x = r.mul(sin(phi)).mul(cos(theta));
            const y = r.mul(sin(phi)).mul(sin(theta));
            const z = r.mul(cos(phi));
            
            return vec3(x, y, z);
        });
    }
}

/**
 * BoxEmitter - Emits particles from within a box volume
 */
export class BoxEmitter extends WebGPUEmitterShape {
    private size: THREE.Vector3;
    
    constructor(size: THREE.Vector3 = new THREE.Vector3(1, 1, 1)) {
        super();
        this.size = size;
    }
    
    getEmissionNode(): any {
        return Fn(() => {
            const id = instanceIndex;
            const random1 = hash(id);
            const random2 = hash(id.add(1));
            const random3 = hash(id.add(2));
            const x = random1.sub(0.5).mul(float(this.size.x));
            const y = random2.sub(0.5).mul(float(this.size.y));
            const z = random3.sub(0.5).mul(float(this.size.z));
            
            return vec3(x, y, z);
        });
    }
}

/**
 * ConeEmitter - Emits particles from a cone shape
 */
export class ConeEmitter extends WebGPUEmitterShape {
    private angle: number;
    private radius: number;
    private height: number;
    private emitFromBase: boolean;
    
    constructor(
        angle: number = Math.PI / 4,
        radius: number = 1,
        height: number = 1,
        emitFromBase: boolean = false
    ) {
        super();
        this.angle = angle;
        this.radius = radius;
        this.height = height;
        this.emitFromBase = emitFromBase;
    }
    
    getEmissionNode(): any {
        return Fn(() => {
            const id = instanceIndex;
            const random1 = hash(id);
            const random2 = hash(id.add(1));
            const random3 = hash(id.add(2));
            const h = this.emitFromBase ? float(0) : random1.mul(float(this.height));
            const r = h.div(float(this.height)).mul(float(this.radius));
            
            const theta = random2.mul(PI.mul(2));
            const radiusAtHeight = r.mul(sqrt(random3));
            
            const x = radiusAtHeight.mul(cos(theta));
            const y = h;
            const z = radiusAtHeight.mul(sin(theta));
            
            return vec3(x, y, z);
        });
    }
}

/**
 * CircleEmitter - Emits particles from a circle/disc
 */
export class CircleEmitter extends WebGPUEmitterShape {
    private radius: number;
    private arc: number;
    private emitFromEdge: boolean;
    
    constructor(
        radius: number = 1,
        arc: number = Math.PI * 2,
        emitFromEdge: boolean = false
    ) {
        super();
        this.radius = radius;
        this.arc = arc;
        this.emitFromEdge = emitFromEdge;
    }
    
    getEmissionNode(): any {
        return Fn(() => {
            const id = instanceIndex;
            const random1 = hash(id);
            const random2 = hash(id.add(1));
            const theta = random1.mul(float(this.arc));
            
            let r: any = float(this.radius);
            if (!this.emitFromEdge) {
                r = r.mul(sqrt(random2));
            }
            
            const x = r.mul(cos(theta));
            const y = float(0);
            const z = r.mul(sin(theta));
            
            return vec3(x, y, z);
        });
    }
}

/**
 * HemisphereEmitter - Emits particles from a hemisphere
 */
export class HemisphereEmitter extends WebGPUEmitterShape {
    private radius: number;
    private emitFromShell: boolean;
    
    constructor(radius: number = 1, emitFromShell: boolean = false) {
        super();
        this.radius = radius;
        this.emitFromShell = emitFromShell;
    }
    
    getEmissionNode(): any {
        return Fn(() => {
            const id = instanceIndex;
            const random1 = hash(id);
            const random2 = hash(id.add(1));
            const random3 = hash(id.add(2));
            const theta = random1.mul(PI.mul(2));
            const phi = random2.mul(PI.div(2)); // Only upper hemisphere
            
            let r: any = float(this.radius);
            if (!this.emitFromShell) {
                r = r.mul(sqrt(sqrt(random3)));
            }
            
            const x = r.mul(sin(phi)).mul(cos(theta));
            const y = r.mul(cos(phi)); // Always positive for hemisphere
            const z = r.mul(sin(phi)).mul(sin(theta));
            
            return vec3(x, y, z);
        });
    }
}

/**
 * LineEmitter - Emits particles along a line
 */
export class LineEmitter extends WebGPUEmitterShape {
    private start: THREE.Vector3;
    private end: THREE.Vector3;
    
    constructor(
        start: THREE.Vector3 = new THREE.Vector3(-1, 0, 0),
        end: THREE.Vector3 = new THREE.Vector3(1, 0, 0)
    ) {
        super();
        this.start = start;
        this.end = end;
    }
    
    getEmissionNode(): any {
        return Fn(() => {
            const id = instanceIndex;
            const random1 = hash(id);
            const startVec = vec3(this.start.x, this.start.y, this.start.z);
            const endVec = vec3(this.end.x, this.end.y, this.end.z);

            // Linearly interpolate between start and end
            const position = startVec.add(endVec.sub(startVec).mul(random1));
            
            return position;
        });
    }
}

/**
 * MeshSurfaceEmitter - Emits particles from the surface of a mesh
 */
export class MeshSurfaceEmitter extends WebGPUEmitterShape {
    private mesh: THREE.Mesh;
    private useFaceNormal: boolean;
    
    constructor(mesh: THREE.Mesh, useFaceNormal: boolean = false) {
        super();
        this.mesh = mesh;
        this.useFaceNormal = useFaceNormal;
    }
    
    getEmissionNode(): any {
        // This is a simplified version - actual implementation would need
        // to sample triangles from the mesh geometry
        return Fn(() => {
            const id = instanceIndex;
            const random1 = hash(id);
            const random2 = hash(id.add(1));
            const random3 = hash(id.add(2));
            // Note: meshVertices and meshNormals would need to be passed as uniforms
            // Sample a random triangle
            // This would require access to mesh geometry data in a buffer
            
            // For now, return a simple sphere distribution as placeholder
            const theta = random1.mul(PI.mul(2));
            const phi = random2.mul(PI);
            const r = float(1);
            
            const x = r.mul(sin(phi)).mul(cos(theta));
            const y = r.mul(sin(phi)).mul(sin(theta));
            const z = r.mul(cos(phi));
            
            return vec3(x, y, z);
        });
    }
    
    // Helper method to prepare mesh data for GPU
    public prepareMeshData(): {
        vertices: Float32Array;
        normals: Float32Array;
        triangleCount: number;
    } {
        const geometry = this.mesh.geometry;
        const positions = geometry.getAttribute('position');
        const normals = geometry.getAttribute('normal');
        
        // Extract vertex and normal data
        const vertices = new Float32Array(positions?.array || []);
        const normalsArray = normals ? new Float32Array(normals.array) : new Float32Array(vertices.length);
        
        return {
            vertices,
            normals: normalsArray,
            triangleCount: vertices.length / 9
        };
    }
}

/**
 * RingEmitter - Emits particles from a ring/torus shape
 */
export class RingEmitter extends WebGPUEmitterShape {
    private radius: number;
    private thickness: number;
    
    constructor(radius: number = 1, thickness: number = 0.1) {
        super();
        this.radius = radius;
        this.thickness = thickness;
    }
    
    getEmissionNode(): any {
        return Fn(() => {
            const id = instanceIndex;
            const random1 = hash(id);
            const random2 = hash(id.add(1));
            const random3 = hash(id.add(2));
            // Generate point on torus
            const theta = random1.mul(PI.mul(2));
            const phi = random2.mul(PI.mul(2));
            
            const r = float(this.radius).add(float(this.thickness).mul(cos(phi)));
            
            const x = r.mul(cos(theta));
            const y = float(this.thickness).mul(sin(phi));
            const z = r.mul(sin(theta));
            
            return vec3(x, y, z);
        });
    }
}

/**
 * CustomEmitter - Allows for custom emission functions
 */
export class CustomEmitter extends WebGPUEmitterShape {
    private emissionFunction: Function;
    
    constructor(emissionFunction: Function) {
        super();
        this.emissionFunction = emissionFunction;
    }
    
    getEmissionNode(): any {
        return this.emissionFunction;
    }
}

