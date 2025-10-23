import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import Stats from 'three/examples/jsm/libs/stats.module.js';
import {
    WebGPUParticleSystem,
    WebGPUBatchedRenderer,
    ColorOverLife,
    SizeOverLife,
    ForceOverLife,
    AttractorBehavior,
    SphereEmitter,
    BoxEmitter,
    ConeEmitter
} from '../dist/index.js';

let scene, camera, renderer, controls;
let batchRenderer;
let clock;
let fpsStats, msStats, memStats;
let systems = [];
let systemNames = [];
let stats = {
    fps: 0,
    frameCount: 0,
    lastTime: performance.now()
};

async function init() {
    // Scene setup
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000033);
    scene.fog = new THREE.Fog(0x000033, 10, 100);

    // Camera setup
    camera = new THREE.PerspectiveCamera(
        75,
        window.innerWidth / window.innerHeight,
        0.1,
        1000
    );
    camera.position.set(0, 8, 25);

    // WebGPU Renderer setup
    const canvas = document.getElementById('canvas');
    renderer = new THREE.WebGPURenderer({
        canvas,
        antialias: true
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);

    // Initialize WebGPU
    await renderer.init();

    // Controls
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.2);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(5, 10, 5);
    scene.add(directionalLight);

    // Add grid helper
    const gridHelper = new THREE.GridHelper(50, 50, 0x444444, 0x222222);
    scene.add(gridHelper);

    // Initialize batch renderer
    batchRenderer = new WebGPUBatchedRenderer({
        maxSystems: 10,
        sortSystems: true
    });
    batchRenderer.setRenderer(renderer);
    scene.add(batchRenderer);

    // Clock for delta time
    clock = new THREE.Clock();

    // Initialize multiple Stats monitors
    fpsStats = new Stats();
    fpsStats.showPanel(0); // FPS
    fpsStats.dom.style.cssText = 'position:absolute;top:0px;left:0px;';
    document.body.appendChild(fpsStats.dom);

    msStats = new Stats();
    msStats.showPanel(1); // MS
    msStats.dom.style.cssText = 'position:absolute;top:0px;left:80px;';
    document.body.appendChild(msStats.dom);

    memStats = new Stats();
    memStats.showPanel(2); // Memory
    memStats.dom.style.cssText = 'position:absolute;top:0px;left:160px;';
    document.body.appendChild(memStats.dom);

    // Create initial particle systems
    createFireEffect();
    createMagicEffect();
    createRainEffect();

    // Setup event listeners
    setupEventListeners();

    // Start animation loop
    animate();
}

function createFireEffect() {
    const config = {
        maxParticles: 5000,
        duration: 3,
        looping: true,
        worldSpace: false,
        emissionRate: 800,
        startLife: { min: 1, max: 2 },
        startSpeed: { min: 2, max: 5 },
        startSize: { min: 2.0, max: 4.0 },
        startColor: new THREE.Vector4(1, 0.5, 0.2, 1),
        emitterShape: 'cone',
        shapeAngle: Math.PI / 6,
        shapeRadius: 1,
        blending: THREE.AdditiveBlending,
        transparent: true,
        renderMode: 'billboard'
    };

    const fireSystem = new WebGPUParticleSystem(config);
    fireSystem.position.set(-15, 0, -5);

    // Add behaviors
    fireSystem.addBehavior(new ColorOverLife(
        new THREE.Vector4(1, 0.8, 0.2, 1),
        new THREE.Vector4(1, 0.2, 0.1, 0),
        'easeOut'
    ));
    fireSystem.addBehavior(new SizeOverLife(4.0, 0.5));
    fireSystem.addBehavior(new ForceOverLife(
        new THREE.Vector3(0, 3, 0),
        'world'
    ));

    const systemName = `fire_${Date.now()}`;
    batchRenderer.addSystem(fireSystem, systemName);
    systems.push(fireSystem);
    systemNames.push(systemName);
    fireSystem.play();
}

function createMagicEffect() {
    const config = {
        maxParticles: 3000,
        duration: 5,
        looping: true,
        worldSpace: true,
        emissionRate: 400,
        startLife: { min: 2, max: 4 },
        startSpeed: { min: 0.5, max: 2 },
        startSize: { min: 1.5, max: 3.0 },
        startColor: new THREE.Vector4(0.5, 0.2, 1, 1),
        emitterShape: 'sphere',
        shapeRadius: 2,
        blending: THREE.AdditiveBlending,
        transparent: true,
        renderMode: 'billboard'
    };

    const magicSystem = new WebGPUParticleSystem(config);
    magicSystem.position.set(5, 3, 5);

    // Add behaviors
    magicSystem.addBehavior(new ColorOverLife(
        new THREE.Vector4(0.5, 0.2, 1, 0.8),
        new THREE.Vector4(1, 0.5, 1, 0),
        'easeInOut'
    ));
    magicSystem.addBehavior(new SizeOverLife(3.0, 0.5));
    magicSystem.addBehavior(new AttractorBehavior(
        new THREE.Vector3(0, 5, 0),
        5,
        10,
        'inverseSquare'
    ));

    const systemName = `magic_${Date.now()}`;
    batchRenderer.addSystem(magicSystem, systemName);
    systems.push(magicSystem);
    systemNames.push(systemName);
    magicSystem.play();
}

function createRainEffect() {
    const config = {
        maxParticles: 8000,
        duration: 2,
        looping: true,
        worldSpace: true,
        emissionRate: 1500,
        startLife: { min: 2, max: 3 },
        startSpeed: { min: 5, max: 10 },
        startSize: { min: 0.8, max: 1.5 },
        startColor: new THREE.Vector4(0.6, 0.7, 1, 0.8),
        emitterShape: 'box',
        blending: THREE.NormalBlending,
        transparent: true,
        renderMode: 'stretchedBillboard'
    };

    const rainSystem = new WebGPUParticleSystem(config);
    rainSystem.position.set(15, 20, -10);

    // Scale the box emitter
    rainSystem.scale.set(10, 1, 10);

    // Add behaviors
    rainSystem.addBehavior(new ColorOverLife(
        new THREE.Vector4(0.6, 0.7, 1, 0.8),
        new THREE.Vector4(0.6, 0.7, 1, 0),
        'linear'
    ));
    rainSystem.addBehavior(new ForceOverLife(
        new THREE.Vector3(0, -15, 0),
        'world'
    ));

    const systemName = `rain_${Date.now()}`;
    batchRenderer.addSystem(rainSystem, systemName);
    systems.push(rainSystem);
    systemNames.push(systemName);
    rainSystem.play();
}

function createRandomFireEffect() {
    const config = {
        maxParticles: 3000 + Math.random() * 4000,
        duration: 2 + Math.random() * 4,
        looping: true,
        worldSpace: false,
        emissionRate: 400 + Math.random() * 600,
        startLife: { min: 0.5 + Math.random() * 0.5, max: 1.5 + Math.random() * 1.5 },
        startSpeed: { min: 1 + Math.random() * 3, max: 3 + Math.random() * 5 },
        startSize: { min: 1.5 + Math.random() * 1.5, max: 3 + Math.random() * 3 },
        startColor: new THREE.Vector4(
            0.8 + Math.random() * 0.2,
            0.3 + Math.random() * 0.4,
            Math.random() * 0.3,
            1
        ),
        emitterShape: 'cone',
        shapeAngle: Math.PI / 8 + Math.random() * Math.PI / 4,
        shapeRadius: 0.5 + Math.random() * 1.5,
        blending: THREE.NormalBlending,
        transparent: true,
        renderMode: 'billboard'
    };

    const fireSystem = new WebGPUParticleSystem(config);
    fireSystem.position.set(
        -10 + Math.random() * 20,
        Math.random() * 3,
        -5 + Math.random() * 15
    );

    // Random color variations
    const startHue = Math.random() * 0.2; // Red-orange range
    fireSystem.addBehavior(new ColorOverLife(
        new THREE.Vector4(1, 0.6 + Math.random() * 0.3, startHue, 1),
        new THREE.Vector4(1, 0.1 + Math.random() * 0.3, 0, 0),
        Math.random() > 0.5 ? 'easeOut' : 'linear'
    ));
    fireSystem.addBehavior(new SizeOverLife(
        2 + Math.random() * 3,
        0.2 + Math.random() * 0.5
    ));
    fireSystem.addBehavior(new ForceOverLife(
        new THREE.Vector3(
            -1 + Math.random() * 2,
            2 + Math.random() * 4,
            -1 + Math.random() * 2
        ),
        'world'
    ));

    const systemName = `fire_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    console.log(`Fire system position: ${fireSystem.position.x}, ${fireSystem.position.y}, ${fireSystem.position.z}`);
    console.log(`Fire system config:`, config);
    batchRenderer.addSystem(fireSystem, systemName);
    systems.push(fireSystem);
    systemNames.push(systemName);
    fireSystem.play();
    console.log(`Fire system created and added to scene`);
}

function createRandomMagicEffect() {
    const config = {
        maxParticles: 2000 + Math.random() * 3000,
        duration: 3 + Math.random() * 5,
        looping: true,
        worldSpace: true,
        emissionRate: 200 + Math.random() * 400,
        startLife: { min: 1.5 + Math.random() * 1, max: 3 + Math.random() * 3 },
        startSpeed: { min: 0.3 + Math.random() * 0.5, max: 1 + Math.random() * 2 },
        startSize: { min: 1 + Math.random() * 1, max: 2 + Math.random() * 2 },
        startColor: new THREE.Vector4(
            Math.random() * 0.8,
            Math.random() * 0.5,
            0.7 + Math.random() * 0.3,
            1
        ),
        emitterShape: Math.random() > 0.5 ? 'sphere' : 'box',
        shapeRadius: 1 + Math.random() * 2,
        blending: THREE.NormalBlending,
        transparent: true,
        renderMode: 'billboard'
    };

    const magicSystem = new WebGPUParticleSystem(config);
    magicSystem.position.set(
        -10 + Math.random() * 20,
        1 + Math.random() * 5,
        -10 + Math.random() * 20
    );
    console.log(`Magic system position: ${magicSystem.position.x}, ${magicSystem.position.y}, ${magicSystem.position.z}`);

    // Random magical colors
    const hue = Math.random();
    magicSystem.addBehavior(new ColorOverLife(
        new THREE.Vector4(hue, 0.2 + Math.random() * 0.3, 1, 0.8),
        new THREE.Vector4(1 - hue, 0.5 + Math.random() * 0.5, 1, 0),
        'easeInOut'
    ));
    magicSystem.addBehavior(new SizeOverLife(
        1.5 + Math.random() * 2,
        0.1 + Math.random() * 0.5
    ));
    magicSystem.addBehavior(new AttractorBehavior(
        new THREE.Vector3(
            magicSystem.position.x + (-5 + Math.random() * 10),
            magicSystem.position.y + 3 + Math.random() * 5,
            magicSystem.position.z + (-5 + Math.random() * 10)
        ),
        3 + Math.random() * 8,
        5 + Math.random() * 10,
        'inverseSquare'
    ));

    const systemName = `magic_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    batchRenderer.addSystem(magicSystem, systemName);
    systems.push(magicSystem);
    systemNames.push(systemName);
    magicSystem.play();
}

function createRandomRainEffect() {
    const config = {
        maxParticles: 5000 + Math.random() * 5000,
        duration: 1.5 + Math.random() * 2,
        looping: true,
        worldSpace: true,
        emissionRate: 800 + Math.random() * 1000,
        startLife: { min: 1.5 + Math.random() * 1, max: 2.5 + Math.random() * 1.5 },
        startSpeed: { min: 3 + Math.random() * 4, max: 6 + Math.random() * 8 },
        startSize: { min: 0.3 + Math.random() * 0.5, max: 0.8 + Math.random() * 1 },
        startColor: new THREE.Vector4(
            0.4 + Math.random() * 0.4,
            0.5 + Math.random() * 0.4,
            0.8 + Math.random() * 0.2,
            0.6 + Math.random() * 0.3
        ),
        emitterShape: 'box',
        blending: THREE.NormalBlending,
        transparent: true,
        renderMode: Math.random() > 0.3 ? 'stretchedBillboard' : 'billboard'
    };

    const rainSystem = new WebGPUParticleSystem(config);
    rainSystem.position.set(
        -25 + Math.random() * 50,
        15 + Math.random() * 10,
        -25 + Math.random() * 50
    );

    // Random scale for the box emitter
    rainSystem.scale.set(
        5 + Math.random() * 15,
        1,
        5 + Math.random() * 15
    );

    // Slight color variation
    const tint = Math.random();
    rainSystem.addBehavior(new ColorOverLife(
        new THREE.Vector4(0.4 + tint * 0.3, 0.6 + tint * 0.2, 1, 0.8),
        new THREE.Vector4(0.4 + tint * 0.3, 0.6 + tint * 0.2, 1, 0),
        'linear'
    ));
    rainSystem.addBehavior(new ForceOverLife(
        new THREE.Vector3(
            -2 + Math.random() * 4,
            -12 - Math.random() * 8,
            -2 + Math.random() * 4
        ),
        'world'
    ));

    const systemName = `rain_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    batchRenderer.addSystem(rainSystem, systemName);
    systems.push(rainSystem);
    systemNames.push(systemName);
    rainSystem.play();
}

function setupEventListeners() {
    // Window resize
    window.addEventListener('resize', onWindowResize);

    // Control buttons
    document.getElementById('playBtn').addEventListener('click', () => {
        systems.forEach(system => system.play());
    });

    document.getElementById('pauseBtn').addEventListener('click', () => {
        systems.forEach(system => system.pause());
    });

    document.getElementById('resetBtn').addEventListener('click', () => {
        systems.forEach(system => {
            system.stop();
            system.play();
        });
    });

    document.getElementById('addSystemBtn').addEventListener('click', () => {
        const types = ['fire', 'magic', 'rain'];
        const type = types[Math.floor(Math.random() * types.length)];

        console.log(`Adding new ${type} system`);

        switch(type) {
            case 'fire':
                console.log('Creating random fire effect...');
                createRandomFireEffect();
                console.log('Fire effect created successfully');
                break;
            case 'magic':
                console.log('Creating random magic effect...');
                createRandomMagicEffect();
                console.log('Magic effect created successfully');
                break;
            case 'rain':
                console.log('Creating random rain effect...');
                createRandomRainEffect();
                console.log('Rain effect created successfully');
                break;
        }

        console.log(`Total systems: ${systems.length}`);
    });

    document.getElementById('removeSystemBtn').addEventListener('click', () => {
        if (systems.length > 0) {
            const system = systems.pop();
            const systemName = systemNames.pop();
            batchRenderer.removeSystem(systemName);
            console.log(`Removed system: ${systemName}`);
        }
    });
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function updateStats() {
    stats.frameCount++;
    const currentTime = performance.now();
    const elapsed = currentTime - stats.lastTime;

    if (elapsed >= 1000) {
        stats.fps = Math.round((stats.frameCount * 1000) / elapsed);
        stats.frameCount = 0;
        stats.lastTime = currentTime;

        // Update UI
        document.getElementById('fps').textContent = stats.fps;

        const batchStats = batchRenderer.getStats();
        document.getElementById('particles').textContent = batchStats.totalParticles;
        document.getElementById('systems').textContent = batchStats.systemCount;
    }
}

async function animate() {
    fpsStats.begin();
    msStats.begin();
    memStats.begin();

    requestAnimationFrame(animate);

    const deltaTime = clock.getDelta();

    // Update controls
    controls.update();

    // Update particle systems
    batchRenderer.update(deltaTime);

    // Render scene
    await renderer.renderAsync(scene, camera);

    // Update stats
    updateStats();

    fpsStats.end();
    msStats.end();
    memStats.end();
}

// Initialize on load
init().catch(console.error);
