// Extend the THREE namespace with missing types
declare module 'three' {
    // Core Three.js classes that should be available
    export class Object3D {
        add(object: Object3D): this;
        remove(object: Object3D): this;
        position: Vector3;
        name: string;
        children: Object3D[];
        material?: Material | Material[];
        traverse(callback: (object: Object3D) => void): void;
    }

    export class Vector3 {
        constructor(x?: number, y?: number, z?: number);
        x: number;
        y: number;
        z: number;
        normalize(): this;
        distanceTo(v: Vector3): number;
        set(x: number, y: number, z: number): this;
    }

    export class Vector4 {
        constructor(x?: number, y?: number, z?: number, w?: number);
        x: number;
        y: number;
        z: number;
        w: number;
    }

    export class BufferGeometry {
        constructor();
        dispose(): void;
        setAttribute(name: string, attribute: BufferAttribute): this;
        getAttribute(name: string): BufferAttribute | undefined;
        attributes: { [name: string]: BufferAttribute };
    }

    export class BufferAttribute {
        constructor(array: TypedArray, itemSize: number);
        array: TypedArray;
    }

    export class SphereGeometry extends BufferGeometry {
        constructor(radius?: number, widthSegments?: number, heightSegments?: number);
    }

    export class Points extends Object3D {
        constructor(geometry?: BufferGeometry, material?: Material);
    }

    export class Mesh extends Object3D {
        constructor(geometry?: BufferGeometry, material?: Material);
        geometry: BufferGeometry;
    }

    export class InstancedMesh extends Object3D {
        constructor(geometry: BufferGeometry, material: Material, count: number);
    }

    export class Material {
        constructor();
        type: string;
        blending: Blending;
        transparent: boolean;
        dispose(): void;
    }

    export class TextureLoader {
        constructor();
        load(url: string, onLoad?: (texture: Texture) => void, onProgress?: (event: ProgressEvent) => void, onError?: (event: ErrorEvent) => void): Texture;
    }

    export class Texture {
        constructor();
        isTexture: boolean;
        id: number;
        uuid: string;
        name: string;
        dispose(): void;
    }

    export class Matrix4 {
        constructor();
        copy(m: Matrix4): this;
    }

    export class Renderer {
        constructor();
    }

    // WebGPU Renderer types
    export class WebGPURenderer extends Renderer {
        constructor(parameters?: any);
        init(): Promise<void>;
        xr: any;
        getContext(): any;
        computeAsync(computeNode: any): Promise<any>;
    }

    // WebGPU Material types
    export class PointsNodeMaterial extends Material {
        constructor(parameters?: any);
        positionNode: any;
        colorNode: any;
        map: Texture | null;
    }

    export class MeshNodeMaterial extends Material {
        constructor(parameters?: any);
        positionNode: any;
        colorNode: any;
        map: Texture | null;
    }

    // Storage Buffer types
    export class StorageBufferAttribute {
        constructor(array: TypedArray, itemSize: number);
        isStorageInstancedBufferAttribute?: boolean;
        meshPerAttribute?: number;
        isInstancedBufferAttribute?: boolean;
        id?: number;
    }

    export class StorageInstancedBufferAttribute extends StorageBufferAttribute {
        isStorageInstancedBufferAttribute: boolean;
        meshPerAttribute: number;
        isInstancedBufferAttribute: boolean;
    }

    // Blending constants
    export const AdditiveBlending: number;
    export const NormalBlending: number;
    export const SubtractiveBlending: number;
    export const MultiplyBlending: number;

    export type Blending = number;
}