import * as THREE from 'three/webgpu';
import {
    vec3,
    vec4,
    float,
    Fn,
    mix,
    sin,
    cos,
    pow,
    clamp,
    smoothstep,
    length,
    normalize,
    cross,
    dot,
} from 'three/tsl';

/**
 * WebGPU Particle Behaviors for three.quarks
 * Behaviors are compute shader functions that modify particle properties
 */

export abstract class WebGPUBehavior {
    protected enabled: boolean = true;
    
    abstract getComputeNode(): any;
    
    public setEnabled(enabled: boolean): void {
        this.enabled = enabled;
    }
    
    public isEnabled(): boolean {
        return this.enabled;
    }
}

/**
 * ColorOverLife - Changes particle color over its lifetime
 */
export class ColorOverLife extends WebGPUBehavior {
    private startColor: THREE.Vector4;
    private endColor: THREE.Vector4;
    private ease: 'linear' | 'easeIn' | 'easeOut' | 'easeInOut';
    
    constructor(
        startColor: THREE.Vector4 = new THREE.Vector4(1, 1, 1, 1),
        endColor: THREE.Vector4 = new THREE.Vector4(1, 1, 1, 0),
        ease: 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' = 'linear'
    ) {
        super();
        this.startColor = startColor;
        this.endColor = endColor;
        this.ease = ease;
    }
    
    getComputeNode(): any {
        return Fn(({ life, maxLife, color }: { life: any, maxLife: any, color: any }) => {
            const t = life.div(maxLife);
            
            let easedT = t;
            if (this.ease === 'easeIn') {
                easedT = pow(t, 2);
            } else if (this.ease === 'easeOut') {
                easedT = float(1).sub(pow(float(1).sub(t), 2));
            } else if (this.ease === 'easeInOut') {
                easedT = smoothstep(0, 1, t);
            }
            
            const newColor = mix(
                vec4(this.startColor.x, this.startColor.y, this.startColor.z, this.startColor.w),
                vec4(this.endColor.x, this.endColor.y, this.endColor.z, this.endColor.w),
                easedT
            );
            
            color.assign(newColor);
        });
    }
}

/**
 * SizeOverLife - Changes particle size over its lifetime
 */
export class SizeOverLife extends WebGPUBehavior {
    private startSize: number;
    private endSize: number;
    private curve?: (t: number) => number;
    
    constructor(
        startSize: number = 1,
        endSize: number = 0,
        curve?: (t: number) => number
    ) {
        super();
        this.startSize = startSize;
        this.endSize = endSize;
        this.curve = curve;
    }
    
    getComputeNode(): any {
        return Fn(({ life, maxLife, size }: { life: any, maxLife: any, size: any }) => {
            const t = life.div(maxLife);
            
            let sizeMultiplier = t;
            if (this.curve) {
                // Apply custom curve if provided
                // This would need to be converted to GPU-compatible function
                sizeMultiplier = t; // Simplified for now
            }
            
            const newSize = mix(
                float(this.startSize),
                float(this.endSize),
                sizeMultiplier
            );
            
            size.assign(newSize);
        });
    }
}

/**
 * RotationOverLife - Rotates particles over their lifetime
 */
export class RotationOverLife extends WebGPUBehavior {
    private angularVelocity: THREE.Vector3;
    
    constructor(angularVelocity: THREE.Vector3 = new THREE.Vector3(0, 0, 1)) {
        super();
        this.angularVelocity = angularVelocity;
    }
    
    getComputeNode(): any {
        return Fn(({ life, rotation, deltaTime }: { life: any, rotation: any, deltaTime: any }) => {
            const angVel = vec3(
                this.angularVelocity.x,
                this.angularVelocity.y,
                this.angularVelocity.z
            );
            
            const deltaRotation = angVel.mul(deltaTime);
            rotation.addAssign(deltaRotation);
        });
    }
}

/**
 * ForceOverLife - Applies forces to particles
 */
export class ForceOverLife extends WebGPUBehavior {
    private force: THREE.Vector3;
    private space: 'world' | 'local';
    
    constructor(
        force: THREE.Vector3 = new THREE.Vector3(0, -9.8, 0),
        space: 'world' | 'local' = 'world'
    ) {
        super();
        this.force = force;
        this.space = space;
    }
    
    getComputeNode(): any {
        return Fn(({ velocity, deltaTime, emitterMatrix }: { velocity: any, deltaTime: any, emitterMatrix: any }) => {
            let forceVec = vec3(this.force.x, this.force.y, this.force.z);
            
            if (this.space === 'local') {
                // Transform force to local space using emitter matrix
                // This would require matrix multiplication
                forceVec = forceVec; // Simplified for now
            }
            
            const acceleration = forceVec.mul(deltaTime);
            velocity.addAssign(acceleration);
        });
    }
}

/**
 * NoiseMovement - Adds turbulence/noise to particle movement
 */
export class NoiseMovement extends WebGPUBehavior {
    private strength: number;
    private frequency: number;
    private octaves: number;
    
    constructor(
        strength: number = 1,
        frequency: number = 1,
        octaves: number = 1
    ) {
        super();
        this.strength = strength;
        this.frequency = frequency;
        this.octaves = octaves;
    }
    
    getComputeNode(): any {
        return Fn(({ position, time, velocity, deltaTime }: { position: any, time: any, velocity: any, deltaTime: any }) => {
            // Simplified noise implementation
            // In a real implementation, this would use proper 3D noise functions
            const noiseInput = position.mul(float(this.frequency)).add(time);
            
            const noise = vec3(
                sin(noiseInput.x.mul(12.9898).add(noiseInput.y.mul(78.233))),
                sin(noiseInput.y.mul(43.1234).add(noiseInput.z.mul(91.422))),
                sin(noiseInput.z.mul(67.8912).add(noiseInput.x.mul(23.112)))
            );
            
            const turbulence = noise.mul(float(this.strength)).mul(deltaTime);
            velocity.addAssign(turbulence);
        });
    }
}

/**
 * AttractorBehavior - Attracts or repels particles from a point
 */
export class AttractorBehavior extends WebGPUBehavior {
    private attractorPosition: THREE.Vector3;
    private strength: number;
    private radius: number;
    private falloff: 'linear' | 'inverse' | 'inverseSquare';
    
    constructor(
        position: THREE.Vector3 = new THREE.Vector3(0, 0, 0),
        strength: number = 10,
        radius: number = 10,
        falloff: 'linear' | 'inverse' | 'inverseSquare' = 'inverseSquare'
    ) {
        super();
        this.attractorPosition = position;
        this.strength = strength;
        this.radius = radius;
        this.falloff = falloff;
    }
    
    getComputeNode(): any {
        return Fn(({ position, velocity, deltaTime }: { position: any, velocity: any, deltaTime: any }) => {
            const attractorPos = vec3(
                this.attractorPosition.x,
                this.attractorPosition.y,
                this.attractorPosition.z
            );
            
            const toAttractor = attractorPos.sub(position);
            const distance = length(toAttractor);
            const direction = normalize(toAttractor);
            
            // Calculate falloff
            let falloffFactor: any = float(1);
            if (this.falloff === 'linear') {
                falloffFactor = clamp(float(1).sub(distance.div(float(this.radius))), 0, 1);
            } else if (this.falloff === 'inverse') {
                falloffFactor = float(1).div(distance.add(1));
            } else if (this.falloff === 'inverseSquare') {
                falloffFactor = float(1).div(distance.mul(distance).add(1));
            }
            
            const force = direction.mul(float(this.strength)).mul(falloffFactor).mul(deltaTime);
            velocity.addAssign(force);
        });
    }
}

/**
 * VortexBehavior - Creates a vortex/spiral movement
 */
export class VortexBehavior extends WebGPUBehavior {
    private center: THREE.Vector3;
    private axis: THREE.Vector3;
    private strength: number;
    private radius: number;
    
    constructor(
        center: THREE.Vector3 = new THREE.Vector3(0, 0, 0),
        axis: THREE.Vector3 = new THREE.Vector3(0, 1, 0),
        strength: number = 10,
        radius: number = 10
    ) {
        super();
        this.center = center;
        this.axis = axis.normalize();
        this.strength = strength;
        this.radius = radius;
    }
    
    getComputeNode(): any {
        return Fn(({ position, velocity, deltaTime }: { position: any, velocity: any, deltaTime: any }) => {
            const vortexCenter = vec3(this.center.x, this.center.y, this.center.z);
            const vortexAxis = vec3(this.axis.x, this.axis.y, this.axis.z);
            
            const toCenter = vortexCenter.sub(position);
            const distance = length(toCenter);
            
            // Calculate tangent direction
            const tangent = cross(vortexAxis, normalize(toCenter));
            
            // Apply vortex force with falloff
            const falloff = clamp(float(1).sub(distance.div(float(this.radius))), 0, 1);
            const vortexForce = tangent.mul(float(this.strength)).mul(falloff).mul(deltaTime);
            
            velocity.addAssign(vortexForce);
        });
    }
}

/**
 * CollisionBehavior - Simple collision with planes or spheres
 */
export class CollisionBehavior extends WebGPUBehavior {
    private collisionType: 'plane' | 'sphere';
    private collisionPoint: THREE.Vector3;
    private collisionNormal?: THREE.Vector3;
    private collisionRadius?: number;
    private bounciness: number;
    
    constructor(
        type: 'plane' | 'sphere',
        point: THREE.Vector3,
        normalOrRadius: THREE.Vector3 | number,
        bounciness: number = 0.5
    ) {
        super();
        this.collisionType = type;
        this.collisionPoint = point;
        
        if (type === 'plane' && normalOrRadius instanceof THREE.Vector3) {
            this.collisionNormal = normalOrRadius.normalize();
        } else if (type === 'sphere' && typeof normalOrRadius === 'number') {
            this.collisionRadius = normalOrRadius;
        }
        
        this.bounciness = bounciness;
    }
    
    getComputeNode(): any {
        if (this.collisionType === 'plane' && this.collisionNormal) {
            return Fn(({ position, velocity }: { position: any, velocity: any }) => {
                const planePoint = vec3(
                    this.collisionPoint.x,
                    this.collisionPoint.y,
                    this.collisionPoint.z
                );
                const planeNormal = vec3(
                    this.collisionNormal!.x,
                    this.collisionNormal!.y,
                    this.collisionNormal!.z
                );
                
                // Distance to plane
                const toParticle = position.sub(planePoint);
                const distance = dot(toParticle, planeNormal);
                
                // If particle is on the wrong side of the plane
                const shouldBounce = distance.lessThan(0);
                
                // Reflect velocity
                const reflected = velocity.sub(
                    planeNormal.mul(dot(velocity, planeNormal).mul(2))
                );
                
                velocity.assign(
                    mix(velocity, reflected.mul(float(this.bounciness)), shouldBounce)
                );
                
                // Push particle to correct side
                position.assign(
                    mix(position, position.sub(planeNormal.mul(distance)), shouldBounce)
                );
            });
        } else if (this.collisionType === 'sphere' && this.collisionRadius) {
            return Fn(({ position, velocity }: { position: any, velocity: any }) => {
                const sphereCenter = vec3(
                    this.collisionPoint.x,
                    this.collisionPoint.y,
                    this.collisionPoint.z
                );
                
                const toParticle = position.sub(sphereCenter);
                const distance = length(toParticle);
                
                // Check if inside sphere
                const shouldBounce = distance.lessThan(float(this.collisionRadius!));
                
                // Reflect velocity
                const normal = normalize(toParticle);
                const reflected = velocity.sub(
                    normal.mul(dot(velocity, normal).mul(2))
                );
                
                velocity.assign(
                    mix(velocity, reflected.mul(float(this.bounciness)), shouldBounce)
                );
                
                // Push particle outside
                const newPosition = sphereCenter.add(normal.mul(float(this.collisionRadius!)));
                position.assign(mix(position, newPosition, shouldBounce));
            });
        }
        
        return Fn(() => {});
    }
}

