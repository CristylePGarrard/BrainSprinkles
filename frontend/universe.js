import * as THREE from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
    CSS2DRenderer,
    CSS2DObject
} from 'three/addons/renderers/CSS2DRenderer.js';
// ----------------------------------------
// SCENE
// ----------------------------------------

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x100820);

const camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
);

camera.position.z = 5;

function getViewPosition(xPercent, yPercent, z) {
    const distance = camera.position.z - z;

    const visibleHeight =
        2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * distance;

    const visibleWidth = visibleHeight * camera.aspect;

    return {
        x: (xPercent / 100) * visibleWidth / 2,
        y: (yPercent / 100) * visibleHeight / 2,
        z
    };
}

// ----------------------------------------
// RENDERER
// ----------------------------------------

const renderer = new THREE.WebGLRenderer({
    antialias: true
});

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

document.body.appendChild(renderer.domElement);
// ----------------------------------------
// HOLOGRAPHIC LABEL RENDERER
// ----------------------------------------

const labelRenderer = new CSS2DRenderer();

labelRenderer.setSize(
    window.innerWidth,
    window.innerHeight
);

labelRenderer.domElement.style.position = 'absolute';
labelRenderer.domElement.style.top = '0';
labelRenderer.domElement.style.left = '0';
labelRenderer.domElement.style.pointerEvents = 'none';
labelRenderer.domElement.style.zIndex = '1';

document.body.appendChild(labelRenderer.domElement);

const composer = new EffectComposer(renderer);

const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.2,  // Strength
    0.25,  // Radius
    0.2  // Threshold
);

composer.addPass(bloomPass);

// ----------------------------------------
// 3D NAVIGATION
// ----------------------------------------

const navigation = {
    yaw: 0,
    pitch: 0,
    sensitivity: 0.0025,
    speed: 8,
    boostSpeed: 16,
    acceleration: 6,
    dragging: false,
    keys: {}
};

const navigationStart = {
    position: camera.position.clone(),
    yaw: navigation.yaw,
    pitch: navigation.pitch
};

//const navigationClock = new THREE.Clock();
const navigationTimer = new THREE.Timer();
const navigationVelocity = new THREE.Vector3();
// ----------------------------------------
// CAMERA OBJECT FOCUS
// ----------------------------------------

const cameraFocus = {
    active: false,
    elapsed: 0,
    duration: 0.8,
    targetSize: 5,
    startPosition: new THREE.Vector3(),
    targetPosition: new THREE.Vector3()
};


// Smoothly move the camera to center an object.
function focusOnObject(object) {

    if (!object) return;

    // Get the object's center in world coordinates.
    const objectPosition = new THREE.Vector3();
    object.getWorldPosition(objectPosition);

    // Get the object's approximate world-space size.
    const bounds = new THREE.Box3().setFromObject(object);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const objectSize = Math.max(
        size.x,
        size.y,
        size.z
    );

    // Calculate a consistent viewing distance.
    const distance = Math.max(
        objectSize * 2,
        cameraFocus.targetSize
    );

    // Preserve the current viewing direction.
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);

    cameraFocus.startPosition.copy(camera.position);

    cameraFocus.targetPosition
        .copy(objectPosition)
        .addScaledVector(forward, -distance);

    cameraFocus.elapsed = 0;
    cameraFocus.active = true;

    navigationVelocity.set(0, 0, 0);
}

const navigationForward = new THREE.Vector3();
const navigationRight = new THREE.Vector3();
const navigationUp = new THREE.Vector3(0, 1, 0);
const navigationMovement = new THREE.Vector3();

renderer.domElement.style.touchAction = 'none';

// Keyboard controls
window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();

    // Reset camera to its starting view.
    if (key === 'r') {
        camera.position.copy(navigationStart.position);

        navigation.yaw = navigationStart.yaw;
        navigation.pitch = navigationStart.pitch;

        camera.rotation.order = 'YXZ';
        camera.rotation.set(0, 0, 0);

        navigationVelocity.set(0, 0, 0);
        return;
    }

    if (['w', 'a', 's', 'd', ' ', 'control', 'shift'].includes(key)) {
        event.preventDefault();
        navigation.keys[key] = true;
    }
});

window.addEventListener('keyup', (event) => {
    navigation.keys[event.key.toLowerCase()] = false;
});

// Stop movement if the window loses focus
window.addEventListener('blur', () => {
    navigation.keys = {};
});

// Mouse / trackpad look controls
renderer.domElement.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;

    navigation.dragging = true;
    renderer.domElement.setPointerCapture(event.pointerId);
});

renderer.domElement.addEventListener('pointermove', (event) => {
    if (!navigation.dragging) return;

    navigation.yaw -= event.movementX * navigation.sensitivity;
    navigation.pitch -= event.movementY * navigation.sensitivity;

    const pitchLimit = Math.PI / 2 - 0.05;

    navigation.pitch = THREE.MathUtils.clamp(
        navigation.pitch,
        -pitchLimit,
        pitchLimit
    );

    camera.rotation.order = 'YXZ';
    camera.rotation.set(
        navigation.pitch,
        navigation.yaw,
        0
    );
});

renderer.domElement.addEventListener('pointerup', () => {
    navigation.dragging = false;
});

renderer.domElement.addEventListener('pointercancel', () => {
    navigation.dragging = false;
});

// Trackpad / mouse-wheel navigation.
renderer.domElement.addEventListener('wheel', (event) => {
    event.preventDefault();

    const zoomSensitivity = 0.012;
    const strafeSensitivity = 0.012;

    camera.getWorldDirection(navigationForward);

    // Vertical scrolling: forward / backward.
    camera.position.addScaledVector(
        navigationForward,
        event.deltaY * zoomSensitivity
    );

    // Horizontal scrolling: left / right.
    navigationRight.crossVectors(
        navigationForward,
        navigationUp
    ).normalize();

    camera.position.addScaledVector(
        navigationRight,
        -event.deltaX * strafeSensitivity
    );

    // Prevent existing momentum from fighting trackpad movement.
    navigationVelocity.set(0, 0, 0);

}, { passive: false });

// Calculate smooth 3D movement
function updateNavigation(delta) {
    const inputX =
        (navigation.keys['d'] ? 1 : 0) -
        (navigation.keys['a'] ? 1 : 0);

    const inputY =
        (navigation.keys[' '] ? 1 : 0) -
        (navigation.keys['control'] ? 1 : 0);

    const inputZ =
        (navigation.keys['w'] ? 1 : 0) -
        (navigation.keys['s'] ? 1 : 0);

    camera.getWorldDirection(navigationForward);

    navigationRight.crossVectors(
        navigationForward,
        navigationUp
    ).normalize();

    navigationMovement.set(0, 0, 0);

    navigationMovement.addScaledVector(
        navigationForward,
        inputZ
    );

    navigationMovement.addScaledVector(
        navigationRight,
        inputX
    );

    navigationMovement.addScaledVector(
        navigationUp,
        inputY
    );

    if (navigationMovement.lengthSq() > 0) {
        navigationMovement.normalize();
    }

    const speed = navigation.keys['shift']
        ? navigation.boostSpeed
        : navigation.speed;

    const targetVelocity = navigationMovement.multiplyScalar(speed);

    const smoothness =
        1 - Math.exp(-navigation.acceleration * delta);

    navigationVelocity.lerp(targetVelocity, smoothness);

    camera.position.addScaledVector(
        navigationVelocity,
        delta
    );
}

// Animate camera movement toward a selected object.
function updateCameraFocus(delta) {

    if (!cameraFocus.active) return;

    cameraFocus.elapsed += delta;

    const progress = Math.min(
        cameraFocus.elapsed / cameraFocus.duration,
        1
    );

    // Smooth easing: starts gently and slows at the end.
    const easedProgress =
        progress * progress * (3 - 2 * progress);

    camera.position.lerpVectors(
        cameraFocus.startPosition,
        cameraFocus.targetPosition,
        easedProgress
    );

    if (progress >= 1) {
        camera.position.copy(cameraFocus.targetPosition);
        cameraFocus.active = false;
    }
}
// ----------------------------------------
// STARFIELD
// ----------------------------------------

const starCount = 1200;
const starGeometry = new THREE.BufferGeometry();

const positions = new Float32Array(starCount * 3);
const colors = new Float32Array(starCount * 3);
const sizes = new Float32Array(starCount);

const palette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xff66cc),
    new THREE.Color(0x66ccff),
    new THREE.Color(0xc084fc),
    new THREE.Color(0x99ffcc)
];

for (let i = 0; i < starCount; i++) {
    const i3 = i * 3;

    positions[i3] = (Math.random() - 0.5) * 100;
    positions[i3 + 1] = (Math.random() - 0.5) * 60;
    positions[i3 + 2] = (Math.random() - 0.5) * 80;

    const color = palette[
        Math.floor(Math.random() * palette.length)
    ];

    colors[i3] = color.r;
    colors[i3 + 1] = color.g;
    colors[i3 + 2] = color.b;

    sizes[i] = Math.random();
}

starGeometry.setAttribute(
    'position',
    new THREE.BufferAttribute(positions, 3)
);

starGeometry.setAttribute(
    'color',
    new THREE.BufferAttribute(colors, 3)
);

const starMaterial = new THREE.PointsMaterial({
    size: 0.12,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    sizeAttenuation: true
});

const stars = new THREE.Points(starGeometry, starMaterial);
scene.add(stars);
// ----------------------------------------
// CELESTIAL OBJECTS
// ----------------------------------------

const celestialObjects = [];

const celestialColors = {
    turquoise: 0x36f1d0,
    pink: 0xff6ec7,
    lavender: 0xb99aff,
    blue: 0x55aaff,
    gold: 0xffd477
};

// Create a soft circular radial glow.
function createGlowTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;

    const ctx = canvas.getContext('2d');

    const gradient = ctx.createRadialGradient(
        64, 64, 0,
        64, 64, 64
    );

    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.2, 'rgba(255,255,255,0.8)');
    gradient.addColorStop(0.5, 'rgba(255,255,255,0.25)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    return texture;
}

const celestialGlowTexture = createGlowTexture();

// Create a glowing celestial orb.
function createCelestialOrb({
    x,
    y,
    z,
    size,
    color,
    glowSize = 2.8,
    rotationSpeed = 0.002,
    ring = false,
    ringColor = color,
    ringTilt = 1.1,
    ringScale = 2.3
}) {
    const group = new THREE.Group();

    const geometry = new THREE.SphereGeometry(
        size,
        32,
        32
    );

    const material = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.7,
        roughness: 0.35,
        metalness: 0.15
    });

    const planet = new THREE.Mesh(
        geometry,
        material
    );

    group.add(planet);

    if (ring) {
        const ringGeometry = new THREE.RingGeometry(
            size * 1.35,
            size * ringScale,
            96
        );

        const ringMaterial = new THREE.MeshStandardMaterial({
            color: ringColor,
            emissive: ringColor,
            emissiveIntensity: 0.45,
            roughness: 0.4,
            metalness: 0.25,
            transparent: true,
            opacity: 0.75,
            side: THREE.DoubleSide,
            depthWrite: false
        });

        const planetRing = new THREE.Mesh(
            ringGeometry,
            ringMaterial
        );

        planetRing.rotation.set(ringTilt, 0, -0.25);

        group.add(planetRing);
    }

    // Soft glowing halo.
    const glowMaterial = new THREE.SpriteMaterial({
        map: celestialGlowTexture,
        color,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    const glow = new THREE.Sprite(glowMaterial);

    glow.scale.set(
        size * glowSize * 1.6,
        size * glowSize * 1.6,
        1
    );

    group.add(glow);

    group.position.set(x, y, z);

    scene.add(group);

    celestialObjects.push({
        group,
        planet,
        rotationSpeed,

        originalX: x,
        originalY: y,

        floatOffset: Math.random() * Math.PI * 2,
        floatSpeed: 0.2 + Math.random() * 0.25,
        floatAmount: 0.12 + Math.random() * 0.18,

        driftOffsetX: Math.random() * Math.PI * 2,
        driftOffsetY: Math.random() * Math.PI * 2,

        driftSpeedX: 0.08 + Math.random() * 0.12,
        driftSpeedY: 0.06 + Math.random() * 0.10,

        driftAmountX: 0.25 + Math.random() * 0.35,
        driftAmountY: 0.15 + Math.random() * 0.25
    });

    return group;
}
// ----------------------------------------
// INITIAL CELESTIAL COLLECTION
// ----------------------------------------

const celestialLayout = [
    {
        x: -85, y: 65, z: -18, size: 0.48,
        color: celestialColors.turquoise, glowSize: 3.5, ring: true
    },
    {
        x: 85, y: 75, z: -22, size: 0.38,
        color: celestialColors.pink, glowSize: 3.8
    },
    {
        x: -55, y: 35, z: -24, size: 0.32,
        color: celestialColors.lavender
    },
    {
        x: 65, y: 30, z: -20, size: 0.28,
        color: celestialColors.gold
    },
    {
        x: -90, y: 10, z: -17, size: 0.35,
        color: celestialColors.blue
    },
    {
        x: 90, y: 10, z: -25, size: 0.42,
        color: celestialColors.pink, glowSize: 3.8, ring: true, ringColor: celestialColors.lavender
    },
    {
        x: 5, y: 85, z: -28, size: 0.22,
        color: celestialColors.gold, ring: true, ringColor: celestialColors.turquoise, ringTilt: 0.5
    },
    {
        x: 15, y: 45, z: -22, size: 0.20,
        color: celestialColors.turquoise, glowSize: 4
    }
];

celestialLayout.forEach((orb) => {
    const position = getViewPosition(orb.x, orb.y, orb.z);

    createCelestialOrb({
        ...orb,
        ...position
    });
});

// Distant spiral galaxy
function createSpiralGalaxy() {
    const galaxyGroup = new THREE.Group();

    const particleCount = 3500;
    const armCount = 4;
    const galaxyRadius = 17;

    const positions = [];
    const colors = [];

    const coreColor = new THREE.Color(0xffe4c4);
    const pinkColor = new THREE.Color(0xff6ec7);
    const purpleColor = new THREE.Color(0xb99aff);
    const blueColor = new THREE.Color(0x55aaff);

    for (let i = 0; i < particleCount; i++) {
        const radius = Math.pow(Math.random(), 0.7) * galaxyRadius;

        const arm = i % armCount;
        const armAngle = (arm / armCount) * Math.PI * 2;

        const spiralAngle = armAngle + radius * 0.32;

        const scatter = (Math.random() - 0.5) * 0.35;

        const angle = spiralAngle + scatter;

        const x = Math.cos(angle) * radius +
            (Math.random() - 0.5) * 0.5;

        const y = Math.sin(angle) * radius * 0.65 +
            (Math.random() - 0.5) * 0.5;

        const z = (Math.random() - 0.5) * 0.8;

        positions.push(x, y, z);

        const color = new THREE.Color();
        const t = radius / galaxyRadius;

        if (t < 0.3) {
            color.copy(coreColor).lerp(pinkColor, t / 0.3);
        } else if (t < 0.7) {
            color.copy(pinkColor).lerp(purpleColor, (t - 0.3) / 0.4);
        } else {
            color.copy(purpleColor).lerp(blueColor, (t - 0.7) / 0.3);
        }

        colors.push(color.r, color.g, color.b);
    }

    const geometry = new THREE.BufferGeometry();

    geometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(positions, 3)
    );

    geometry.setAttribute(
        'color',
        new THREE.Float32BufferAttribute(colors, 3)
    );

    const material = new THREE.PointsMaterial({
        size: 0.10,
        vertexColors: true,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true
    });

    const galaxy = new THREE.Points(geometry, material);
    galaxyGroup.add(galaxy);

    // Soft glowing galaxy core
    const coreMaterial = new THREE.SpriteMaterial({
        map: celestialGlowTexture,
        color: 0xffa6df,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    const core = new THREE.Sprite(coreMaterial);
    core.scale.set(5, 5, 1);

    galaxyGroup.add(core);

    // Place it far behind the clouds and planets
    galaxyGroup.position.set(22, 15, -48);

    // Tilt the galaxy slightly
    galaxyGroup.rotation.x = 0.45;
    galaxyGroup.rotation.z = -0.25;

    scene.add(galaxyGroup);

    return galaxyGroup;
}

const spiralGalaxy = createSpiralGalaxy();

const shootingStars = [];

const shootingStarColors = [
    0xffffff,
    0x36f1d0,
    0xff6ec7,
    0xb99aff
];

function createShootingStar() {
    const group = new THREE.Group();

    const color = shootingStarColors[
        Math.floor(Math.random() * shootingStarColors.length)
    ];
    const direction = Math.random() < 0.5 ? 1 : -1;
    const slope = 0.3 + Math.random() * 0.5;
    // Bright star head
    const headGeometry = new THREE.SphereGeometry(0.045, 8, 8);

    const headMaterial = new THREE.MeshBasicMaterial({
        color: 0xffffff
    });

    const head = new THREE.Mesh(headGeometry, headMaterial);
    group.add(head);

    // Glowing trail
    const trailGeometry = new THREE.BufferGeometry();
    const trailPositions = new Float32Array([
        0, 0, 0,
        -direction * 1.8,
        -slope * 1.8,
        0
    ]);

    trailGeometry.setAttribute(
        'position',
        new THREE.BufferAttribute(trailPositions, 3)
    );

    const trailMaterial = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: 0.8
    });

    const trail = new THREE.Line(trailGeometry, trailMaterial);
    group.add(trail);

    // Glow around the star
    const glowMaterial = new THREE.SpriteMaterial({
        map: celestialGlowTexture,
        color,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    const glow = new THREE.Sprite(glowMaterial);
    glow.scale.set(0.65, 0.65, 1);
    group.add(glow);

    group.position.set(
        direction === 1 ? -22 : 22,
        4 + Math.random() * 12,
        -15 - Math.random() * 15
    );

    scene.add(group);

    shootingStars.push({
        group,
        trailMaterial,
        glowMaterial,
        direction,
        slope,
        speed: 0.12 + Math.random() * 0.10,
        life: 0,
        maxLife: 55 + Math.random() * 35,
        active: true
    });
}

// ----------------------------------------
// ATMOSPHERIC HORIZON GLOW
// ----------------------------------------

//// Create a soft radial gradient using a canvas
//const glowCanvas = document.createElement('canvas');
//glowCanvas.width = 1024;
//glowCanvas.height = 512;
//
//const glowContext = glowCanvas.getContext('2d');
//
//const glowGradient = glowContext.createRadialGradient(
//    512, 300, 20,
//    512, 300, 450
//);
//
//glowGradient.addColorStop(0, 'rgba(255, 70, 210, 0.30)');
//glowGradient.addColorStop(0.2, 'rgba(200, 70, 255, 0.17)');
//glowGradient.addColorStop(0.4, 'rgba(130, 75, 255, 0.00)');
//glowGradient.addColorStop(0.65, 'rgba(75, 55, 160, 0.025)');
//glowGradient.addColorStop(0.85, 'rgba(35, 20, 75, 0.006)');
//glowGradient.addColorStop(1, 'rgba(16, 8, 32, 0)');
//
//glowContext.fillStyle = glowGradient;
//glowContext.fillRect(0, 0, 1024, 512);
//
//const glowTexture = new THREE.CanvasTexture(glowCanvas);
//
//const glowMaterial = new THREE.SpriteMaterial({
//    map: glowTexture,
//    transparent: true,
//    opacity: 0.75,
//    blending: THREE.AdditiveBlending,
//    depthWrite: false
//});
//
//const horizonGlow = new THREE.Sprite(glowMaterial);
//
//horizonGlow.scale.set(90, 17.5, 1);
//horizonGlow.position.set(0, -1.2, -24);
//
//scene.add(horizonGlow);

// ----------------------------------------
// PROCEDURAL COSMIC CLOUDS
// ----------------------------------------

function smoothStep(edge0, edge1, value) {
    const t = THREE.MathUtils.clamp(
        (value - edge0) / (edge1 - edge0),
        0,
        1
    );

    return t * t * (3 - 2 * t);
}

// Create a random noise grid.
function createNoiseGrid(columns, rows) {
    const values = new Float32Array(
        (columns + 1) * (rows + 1)
    );

    for (let i = 0; i < values.length; i++) {
        values[i] = Math.random();
    }

    return { values, columns, rows };
}

// Smoothly interpolate between noise grid points.
function sampleNoise(grid, u, v) {
    const x = u * grid.columns;
    const y = v * grid.rows;

    const x0 = Math.floor(x);
    const y0 = Math.floor(y);

    const x1 = Math.min(x0 + 1, grid.columns);
    const y1 = Math.min(y0 + 1, grid.rows);

    const tx = x - x0;
    const ty = y - y0;

    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);

    const get = (col, row) =>
        grid.values[row * (grid.columns + 1) + col];

    const top = THREE.MathUtils.lerp(
        get(x0, y0),
        get(x1, y0),
        sx
    );

    const bottom = THREE.MathUtils.lerp(
        get(x0, y1),
        get(x1, y1),
        sx
    );

    return THREE.MathUtils.lerp(top, bottom, sy);
}

// ----------------------------------------
// MAGICAL 3D CLOUD FORMATION
// ----------------------------------------

// Lighting for soft, dimensional cloud shading.
const cloudAmbientLight = new THREE.HemisphereLight(
    0xffeaff,
    0x554477,
    1.8
);
scene.add(cloudAmbientLight);

const cloudKeyLight = new THREE.DirectionalLight(
    0xffffff,
    2.0
);
cloudKeyLight.position.set(-5, 8, 10);
scene.add(cloudKeyLight);


// ----------------------------------------
// CLOUD COLOR PALETTES
// ----------------------------------------

const cloudPalettes = {
    cottonCandy: [
        0xffe5ec,
        0xffc2d1,
        0xffb3c6,
        0xff8fab,
        0xfb6f92
    ],

    rainbowDream: [
        0xff99c8,
        0xfcf6bd,
        0xd0f4de,
        0xa9def9,
        0xe4c1f9
    ],

    unicornSky: [
        0x03045E,
        0x023E8A,
        0x0077B6,
        0x0096C7,
        0x00B4D8,
        0x48CAE4
    ],

    candyCloud: [
        0xcdb4db,
        0xffc8dd,
        0xffafcc,
        0xbde0fe,
        0xa2d2ff
    ],
    sunrise: [
        0x3d348b,
        0x7678ed,
        0xf7b801,
        0xf18701,
        0xf35b04
    ],
    summerBreeze: [
        0xc2f970,
        0x44344f,
        0x564d80,
        0x98a6d4,
        0xd3fcd5
    ],
    greenOasis: [
        0x114b5f,
        0x1a936f,
        0x88d498,
        0xc6dabf,
        0xf3e9d2
    ],
    cherryBlossom: [
        0x1b2021,
        0x30343f,
        0x89023e,
        0xea638c,
        0xffd9da
    ],
    blueMagic: [
        0x3943b7,
        0x0e0e52,
        0x150578,
        0x449dd1,
        0x78c0e0
    ],
    sunsetSymphony: [
        0x485696,
        0xe7e7e7,
        0xf9c784,
        0xfc7a1e,
        0xf24c00
    ],
    vibrantSunsetHues: [
         0x731dd8,
         0x05a8aa,
         0xf44708,
         0xffae03,
         0x944bbb
    ],
    vibrantColorFiesta: [
        0xffbe0b,
        0xfb5607,
        0xff006e,
        0x8338ec,
        0x3a86ff
    ],
    brightBoldColors: [
        0xf9c80e,
        0xf86624,
        0xea3546,
        0x662e9b,
        0x43bccd
    ]
};

const activeCloudPalette = cloudPalettes.cottonCandy;


// Blend smoothly between the three palette colors.
function getCloudGradientColor(t, palette) {
    const scaled = t * (palette.length - 1);

    const index = Math.min(
        Math.floor(scaled),
        palette.length - 2
    );

    const blend = THREE.MathUtils.smoothstep(
        scaled - index,
        0,
        1
    );

    return new THREE.Color(palette[index]).lerp(
        new THREE.Color(palette[index + 1]),
        blend
    );
}


// ----------------------------------------
// CLOUD GENERATOR
// ----------------------------------------

// Shared geometry for all fluffy cloud puffs.
const puffGeometry = new THREE.IcosahedronGeometry(1, 3);


// ----------------------------------------
// FLUFFY CLOUD TEMPLATE
// ----------------------------------------

const fluffyCloudLayout = [
    { x: 0,     y: 0,     z: 0,     w: .95, h: .97, d: .96 },
    { x: -1.15, y: -0.15,  z: 0.35,  w: 0.75, h: 0.77, d: 0.95 },
    { x: 1.15,  y: -0.25, z: 0.07,  w: .86, h: .87,  d: .75 },
    { x: -1.19, y: 0.55,  z: 0.05,  w: 0.57, h: 0.57, d: 0.57 },
    { x: 1.19,  y: -0.35,  z: 0.1,     w: .67, h: .68, d: 0.63 },
    { x: -0.97, y: 0.85,  z: 0.03,     w: 0.47, h: 0.47, d: 0.47 },
    { x: -0.18,  y: 1.13,   z: 0.05,     w: 0.34,  h: 0.34,  d: 0.34 },
    { x: -0.47,  y: 0.79,  z: 0.02,     w: 0.47, h: 0.47, d: .49 },
    { x: -0.83, y: -0.82, z: -0.25,  w: .37, h: .37, d: .36 },
    { x: -0.55, y: 1.15,  z: 0.1,   w: 0.56, h: 0.56, d: 0.56 },
    { x: 1.15,  y: 0.43,  z: -0.1,  w: 0.89, h: 0.89,  d: 0.85 },
    { x: 0.2,   y: -0.89, z: 0.15,  w: 0.42,  h: 0.42,  d: .42 },
    { x: -1.13,  y: 0.15,  z: -0.15, w: 0.78,  h: 0.78,  d: 0.78 }
];


// ----------------------------------------
// WISPY CLOUD TEMPLATE
// ----------------------------------------

const wispyCloudLayout = [
    // Long central foundation
    { x: 0,    y: 0,     z: 0,     w: 1.25,  h: 0.25, d: 0.45 },

    // Left extensions
    { x: -1.5, y: 0.35,  z: 0.19,   w: 1.1,  h: 0.16, d: 0.35 },
    { x: -1.5, y: -0.25,  z: 0.2,   w: .95,  h: 0.16, d: 0.35 },
    { x: -2.7, y: 0.28,  z: 0.15,  w: 1.0,  h: 0.12, d: 0.3 },
    { x: -3.2, y: -0.18,  z: 0.15,  w: .75,  h: 0.17, d: 0.3 },

    // Right extensions
    { x: 1.6,  y: -0.18, z: -0.1,  w: 1.18,  h: 0.18, d: 0.1 },
    { x: 2.8,  y: -0.38, z: -0.15, w: .65, h: 0.12, d: 0.3 },
    { x: 3.25,  y: -0.48, z: -0.35, w: .56, h: 0.12, d: 0.3 },

    // Upper wisps
    { x: -0.8, y: 0.38,  z: -0.1,  w: .86,  h: 0.13, d: 0.4 },
    { x: 0.9,  y: 0.32,  z: 0.1,   w: .70,  h: 0.14, d: 0.35 },
    { x: 0.54,  y: 0.27,  z: 0.1,   w: .24,  h: 0.24, d: 0.35 },
    { x: -0.62,  y: -0.32,  z: 0.1,   w: .14,  h: 0.14, d: 0.35 },

    // Lower wisps
    { x: -1.2, y: -0.35, z: 0.15,  w: 1.2,  h: 0.12, d: 0.25 },
    { x: 1.3,  y: -0.32, z: -0.1,  w: .93,  h: 0.15, d: 0.35 },

    // Smaller trailing fragments
    { x: -3.4, y: 0.5,  z: -0.2,  w: 0.45, h: 0.09, d: 0.22 },
    { x: 3.5,  y: 0.45,  z: 0.2,   w: 0.5,  h: 0.1,  d: 0.25 },
    { x: 0.1,  y: 0.62,  z: -0.2,  w: 0.63,  h: 0.1,  d: 0.19 },
    { x: -2.8, y: 0.25,  z: -0.2,  w: 0.25, h: 0.09, d: 0.22 }
];


// ----------------------------------------
// STRETCHED CLOUD TEMPLATE
// ----------------------------------------

const stretchedCloudLayout = [

    // Central elongated body
    { x: 0,     y: 0,     z: 0,     w: 2.5,  h: 0.65, d: 1.1 },
    { x: -1.3,  y: 0.05,  z: 0.15,  w: 1.7,  h: 0.55, d: 0.9 },
    { x: 1.35,  y: -0.05, z: -0.1,  w: 1.5,  h: 0.6,  d: 0.95 },

    // Upper elongated sections
    { x: -0.8,  y: 0.65,  z: 0.05,  w: 1.15, h: 0.65, d: 0.85 },
    { x: 0.85,  y: 0.7,   z: -0.1,  w: 1.2,  h: 0.7,  d: 0.9 },

    // Lower elongated sections
    { x: -0.95, y: -0.55, z: -0.1,  w: 2.25, h: 0.45, d: 0.9 },
    { x: 0.9,   y: -0.6,  z: 0.1,   w: 1.15,  h: 0.5,  d: 0.85 },

    // Rounded puffs breaking up the silhouette
    { x: -1.7,  y: 0.65,  z: 0.2,   w: 0.85,  h: 0.85, d: 0.85 },
    { x: 1.75,  y: 0.55,  z: -0.15, w: 0.9, h: 0.9,  d: 0.8 },
    { x: -0.3,  y: 0.95,  z: 0,     w: 0.85,  h: 0.85, d: 0.85 },
    { x: 0.4,   y: -0.9,  z: 0.15,  w: 0.85, h: 0.85,  d: 0.9 },

    // Smaller outer puffs
    { x: -2.4,  y: 0.15,  z: 0,     w: 0.7,  h: 0.75, d: 1.05 },
    { x: 2.45,  y: 0.05,  z: 0.1,   w: 0.75, h: 0.8,  d: 0.95 },
    { x: -1.8,  y: -0.65, z: -0.2,  w: 0.5,  h: 0.5,  d: 0.75 }
];


// ----------------------------------------
// GENERATOR HELPERS
// ----------------------------------------

function randomRange(min, max) {
    return min + Math.random() * (max - min);
}

function randomRotation() {
    return [
        randomRange(-0.25, 0.25),
        randomRange(0, Math.PI * 2),
        randomRange(-0.15, 0.15)
    ];
}

function randomCloudPosition(bounds, minDistance = 18) {

    let position;
    let attempts = 0;

    do {
        position = new THREE.Vector3(
            randomRange(...bounds.x),
            randomRange(...bounds.y),
            randomRange(...bounds.z)
        );

        attempts++;

    } while (
        position.distanceTo(camera.position) < minDistance &&
        attempts < 100
    );

    return [position.x, position.y, position.z];
}

function shuffleArray(array) {
    const shuffled = [...array];

    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));

        [shuffled[i], shuffled[j]] = [
            shuffled[j],
            shuffled[i]
        ];
    }

    return shuffled;
}

function createCloudHaloTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;

    const context = canvas.getContext('2d');

    const gradient = context.createRadialGradient(
        64, 64, 5,
        64, 64, 64
    );

    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
    gradient.addColorStop(0.35, 'rgba(255, 255, 255, 0.2)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);

    return new THREE.CanvasTexture(canvas);
}
const cloudHaloTexture = createCloudHaloTexture();


// ----------------------------------------
// FLUFFY CLOUD GENERATOR
// ----------------------------------------

function createFluffyCloud({
    palette = 'unicornSky', //  cottonCandy
    puffCount = Math.floor(randomRange(6, 16))
} = {}) {

    const cloudGroup = new THREE.Group();

    const selectedPalette = cloudPalettes[palette];

    if (!selectedPalette) {
        throw new Error(`Unknown cloud palette: ${palette}`);
    }

    // Keep the central foundation and randomly
    // select the remaining puffs.
    puffCount = THREE.MathUtils.clamp(
        Math.floor(puffCount),
        6,
        fluffyCloudLayout.length
    );

    const remaining = shuffleArray(
        fluffyCloudLayout.slice(1)
    );

    const selectedPuffs = [
        fluffyCloudLayout[0],
        ...remaining.slice(0, puffCount - 1)
    ];

    // Find the vertical range for gradient coloring.
    const minY = Math.min(...selectedPuffs.map(puff => puff.y));
    const maxY = Math.max(...selectedPuffs.map(puff => puff.y));

    selectedPuffs.forEach((puff) => {

        // Use vertical position to blend through the palette.
        const gradientPosition = maxY === minY
            ? 0.5
            : (puff.y - minY) / (maxY - minY);

        const material = new THREE.MeshStandardMaterial({
            color: getCloudGradientColor(
                gradientPosition,
                selectedPalette
            ),
            roughness: 1,
            metalness: 0,
            flatShading: true,
            emissive: selectedPalette,
            emissiveIntensity: 0.2
        });

        const mesh = new THREE.Mesh(puffGeometry, material);

        // Slightly vary each puff's position.
        mesh.position.set(
            puff.x + randomRange(-0.13, 0.13),
            puff.y + randomRange(-0.13, 0.13),
            puff.z + randomRange(-0.25, 0.25)
        );

        // Vary width, height, and depth independently.
        mesh.scale.set(
            puff.w * randomRange(0.95, 1.25),
            puff.h * randomRange(0.85, 1.15),
            puff.d * randomRange(0.85, 1.35)
        );

        cloudGroup.add(mesh);
    });

    return cloudGroup;
}


// ----------------------------------------
// WISPY CLOUD GENERATOR
// ----------------------------------------

function createWispyCloud({
    palette = 'cottonCandy',
    puffCount = Math.floor(randomRange(7, 14))
} = {}) {

    const cloudGroup = new THREE.Group();

    const selectedPalette = cloudPalettes[palette];

    if (!selectedPalette) {
        throw new Error(`Unknown cloud palette: ${palette}`);
    }

    puffCount = THREE.MathUtils.clamp(
        Math.floor(puffCount),
        7,
        wispyCloudLayout.length
    );

    const remaining = shuffleArray(
        wispyCloudLayout.slice(1)
    );

    const selectedPuffs = [
        wispyCloudLayout[0],
        ...remaining.slice(0, puffCount - 1)
    ];

    const minY = Math.min(...selectedPuffs.map(puff => puff.y));
    const maxY = Math.max(...selectedPuffs.map(puff => puff.y));

    selectedPuffs.forEach((puff) => {

        const gradientPosition = maxY === minY
            ? 0.5
            : (puff.y - minY) / (maxY - minY);

        const material = new THREE.MeshStandardMaterial({
            color: getCloudGradientColor(
                gradientPosition,
                selectedPalette
            ),
            roughness: 1,
            metalness: 0,
            flatShading: true,
            emissive: selectedPalette,
            emissiveIntensity: 0.2
        });

        const mesh = new THREE.Mesh(puffGeometry, material);

        mesh.position.set(
            puff.x + randomRange(-0.15, 0.25),
            puff.y + randomRange(-0.07, 0.07),
            puff.z + randomRange(-0.12, 0.12)
        );

        mesh.scale.set(
            puff.w * randomRange(0.85, 1.35),
            puff.h * randomRange(0.8, 1.25),
            puff.d * randomRange(0.85, 1.5)
        );

        cloudGroup.add(mesh);
    });

    return cloudGroup;
}


// ----------------------------------------
// STRETCHED CLOUD GENERATOR
// ----------------------------------------

function createStretchedCloud({
    palette = 'cottonCandy',
    puffCount = Math.floor(randomRange(9, 15))
} = {}) {

    const cloudGroup = new THREE.Group();

    const selectedPalette = cloudPalettes[palette];

    if (!selectedPalette) {
        throw new Error(`Unknown cloud palette: ${palette}`);
    }

    puffCount = THREE.MathUtils.clamp(
        Math.floor(puffCount),
        9,
        stretchedCloudLayout.length
    );

    // Keep the three main body sections.
    const foundation = stretchedCloudLayout.slice(0, 3);

    // Randomly select the remaining sections.
    const remaining = shuffleArray(
        stretchedCloudLayout.slice(3)
    );

    const selectedPuffs = [
        ...foundation,
        ...remaining.slice(0, puffCount - foundation.length)
    ];

    const minY = Math.min(...selectedPuffs.map(puff => puff.y));
    const maxY = Math.max(...selectedPuffs.map(puff => puff.y));

    selectedPuffs.forEach((puff) => {

        const gradientPosition = maxY === minY
            ? 0.5
            : (puff.y - minY) / (maxY - minY);

        const material = new THREE.MeshStandardMaterial({
            color: getCloudGradientColor(
                gradientPosition,
                selectedPalette
            ),
            roughness: 1,
            metalness: 0,
            flatShading: true,
            emissive: selectedPalette,
            emissiveIntensity: 0.2
        });

        const mesh = new THREE.Mesh(puffGeometry, material);

        mesh.position.set(
            puff.x + randomRange(-0.12, 0.12),
            puff.y + randomRange(-0.1, 0.1),
            puff.z + randomRange(-0.12, 0.12)
        );

        mesh.scale.set(
            puff.w * randomRange(0.9, 1.15),
            puff.h * randomRange(0.85, 1.15),
            puff.d * randomRange(0.85, 1.15)
        );

        cloudGroup.add(mesh);
    });

    return cloudGroup;
}

// ----------------------------------------
// CLOUD TYPE REGISTRY
// ----------------------------------------

const cloudGenerators = {
    fluffy_cloud: createFluffyCloud,
    wispy_cloud: createWispyCloud,
    stretched_cloud: createStretchedCloud
};


// ----------------------------------------
// UNIVERSAL CLOUD CREATION ENGINE
// ----------------------------------------

function createCloud({
    type = 'fluffy_cloud',
    palette = 'unicornSky',

    // Supply [x, y, z] or use 'random'.
    position = [0, 0, 0],

    // Used when position is 'random'.
    randomBounds = {
        x: [-45, 45],
        y: [-28, 28],
        z: [-65, 35]
    },
    minDistance = 18,

    scale = 1,
    rotation = null,
    puffCount
} = {}) {

    const generator = cloudGenerators[type];

    if (!generator) {
        throw new Error(`Unknown cloud type: ${type}`);
    }

    const cloudGroup = generator({
        palette,
        puffCount
    });

    // Resolve exact or random positioning.
    const finalPosition = position === 'random'
        ? randomCloudPosition(randomBounds, minDistance)
        : position;

    // Transform the entire cloud as one object.
    cloudGroup.position.set(...finalPosition);
    cloudGroup.scale.setScalar(scale);
    const finalRotation = rotation ?? randomRotation();

    cloudGroup.rotation.set(...finalRotation);

    // Useful for identifying clouds later.
    cloudGroup.userData.cloudType = type;
    cloudGroup.userData.palette = palette;

    cloudGroup.userData.drift = {
        x: randomRange(-0.12, 0.12),
        y: randomRange(-0.035, 0.035),
        z: randomRange(-0.08, 0.08)
    };
    cloudGroup.userData.bob = {
        amplitude: randomRange(0.08, 0.25),
        speed: randomRange(0.3, 0.7),
        offset: randomRange(0, Math.PI * 2)
    };

    cloudGroup.userData.baseY = cloudGroup.position.y;

    return cloudGroup;
}

// ----------------------------------------
// ASTEROIDS
// -----------------------------------------

function createAsteroid({
    size = 1,
    position = [0, 0, 0],
    randomBounds = {
        x: [-45, 45],
        y: [-28, 28],
        z: [-65, 35]
    },
    color = 0x88847f,
    roughness = 1,
    metalness = 0.25,
    rotation = null,
    role = 'filler',
    metadata = {}
} = {}) {

    // Resolve the asteroid's size.
    const finalSize = Array.isArray(size)
        ? randomRange(...size)
        : size;

    // Resolve its position.
    const finalPosition = position === 'random'
        ? [
            randomRange(...randomBounds.x),
            randomRange(...randomBounds.y),
            randomRange(...randomBounds.z)
        ]
        : position;

    // Create the rocky geometry.
    const geometry = new THREE.IcosahedronGeometry(1, 1);
    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        flatShading: true
    });

    const asteroid = new THREE.Mesh(geometry, material);

    // Apply position and size.
    asteroid.position.set(...finalPosition);
    asteroid.scale.setScalar(finalSize);

    // Random orientation unless one is provided.
    const finalRotation = rotation ?? [
        randomRange(0, Math.PI * 2),
        randomRange(0, Math.PI * 2),
        randomRange(0, Math.PI * 2)
    ];

    asteroid.rotation.set(...finalRotation);

    // Keep track of what this object represents.
    asteroid.userData = {
        ...metadata,
        objectType: 'asteroid',
        role
    };
    asteroid.userData.movement = {
        drift: {
            x: randomRange(-0.3, 0.3),
            y: randomRange(-0.15, 0.15),
            z: randomRange(-0.2, 0.2)
        },

        rotation: {
            x: randomRange(-0.25, 0.25),
            y: randomRange(-0.25, 0.25),
            z: randomRange(-0.25, 0.25)
        }
    };

    return asteroid;
}
// ----------------------------------------
// PUFFY WHIMSICAL STARS
// ----------------------------------------

function createWhimsicalStar({
    opacity = 0.18,
    size = 1,
    position = [0, 0, 0],
    color = 0xffdf55,
    role = 'filler',
    metadata = {}
} = {}) {

    const finalSize = Array.isArray(size)
        ? randomRange(...size)
        : size;

    // Build a rounded five-point star shape.
    const shape = new THREE.Shape();

    const points = [];

    const outerRadius = 1;
    const innerRadius = 0.48;

    for (let i = 0; i < 10; i++) {

        const angle = -Math.PI / 2 + i * Math.PI / 5;

        const radius = i % 2 === 0
            ? outerRadius
            : innerRadius;

        points.push({
            x: Math.cos(angle) * radius,
            y: Math.sin(angle) * radius
        });
    }

    // Start halfway between the last and first points.
    const midpoint = (a, b) => ({
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2
    });

    const firstMidpoint = midpoint(
        points[9],
        points[0]
    );

    shape.moveTo(firstMidpoint.x, firstMidpoint.y);

    // Curve around each point to create rounded edges.
    for (let i = 0; i < 10; i++) {

        const current = points[i];
        const next = points[(i + 1) % 10];

        const nextMidpoint = midpoint(current, next);

        shape.quadraticCurveTo(
            current.x,
            current.y,
            nextMidpoint.x,
            nextMidpoint.y
        );
    }

    shape.closePath();

    // Give the star some depth and rounded, puffy edges.
    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: 0.18,
        bevelEnabled: true,
        bevelThickness: 0.09,
        bevelSize: 0.07,
        bevelSegments: 5,
        curveSegments: 8,
        steps: 1
    });

    geometry.center();

    const material = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.12,
        roughness: 0.55,
        metalness: 0.0
    });

    const star = new THREE.Mesh(geometry, material);

    const group = new THREE.Group();

    group.add(star);

    // Soft golden glow surrounding the star.
    const glowMaterial = new THREE.SpriteMaterial({
        map: celestialGlowTexture,
        color: 0xffdf55,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    const glow = new THREE.Sprite(glowMaterial);

    glow.scale.set(
        finalSize * 2.2,
        finalSize * 2.2,
        1
    );

    group.add(glow);

    group.scale.setScalar(finalSize);
    group.position.set(...position);

    group.userData = {
        ...metadata,
        objectType: 'whimsical_star',
        role,

        star,
        glow,

        rotationSpeed: randomRange(0.08, 0.2),
        floatAmplitude: randomRange(0.15, 0.35),
        floatSpeed: randomRange(0.3, 0.6),
        driftAmplitude: randomRange(0.15, 0.3),
        driftSpeed: randomRange(0.15, 0.3),

        basePosition: [...position],
        phase: Math.random() * Math.PI * 2,

        // Individual sparkle timing.
        sparkleSpeed: randomRange(0.8, 1.5),
        sparkleOffset: Math.random() * Math.PI * 2
    };

    return group;
}
// ----------------------------------------
// PLANETS
// ----------------------------------------
// ----------------------------------------
// PLANET TEXTURE GENERATOR
// ----------------------------------------

function createPlanetTexture(paletteName) {

    const palette = cloudPalettes[paletteName] ??
        cloudPalettes.cottonCandy;

    const width = 1024;
    const height = 512;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d');
    const imageData = context.createImageData(width, height);

    const colors = palette.map((hex) => ({
        r: (hex >> 16) & 255,
        g: (hex >> 8) & 255,
        b: hex & 255
    }));

    // ----------------------------------------
    // NOISE HELPERS
    // ----------------------------------------

    // Deterministic random value at a grid point.
    function hashNoise(x, y) {
        const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
        return (value - Math.floor(value)) * 2 - 1;
    }

    // Smooth interpolation.
    function fade(t) {
        return t * t * t * (t * (t * 6 - 15) + 10);
    }

    // Two-dimensional value noise.
    // X wraps around so the texture joins at the sphere seam.
    function valueNoise(u, v, frequencyX, frequencyY) {

        const x = u * frequencyX;
        const y = v * frequencyY;

        const rawX = Math.floor(x);
        const rawY = Math.floor(y);

        const x0 = ((rawX % frequencyX) + frequencyX) % frequencyX;
        const x1 = (x0 + 1) % frequencyX;

        const y0 = Math.max(0, Math.min(frequencyY, rawY));
        const y1 = Math.max(0, Math.min(frequencyY, rawY + 1));

        const tx = fade(x - rawX);
        const ty = fade(y - rawY);

        const topLeft = hashNoise(x0, y0);
        const topRight = hashNoise(x1, y0);

        const bottomLeft = hashNoise(x0, y1);
        const bottomRight = hashNoise(x1, y1);

        const top = topLeft + (topRight - topLeft) * tx;
        const bottom = bottomLeft + (bottomRight - bottomLeft) * tx;

        return top + (bottom - top) * ty;
    }

    // ----------------------------------------
    // LAYERED TERRAIN NOISE
    // ----------------------------------------

    function fractalNoise(u, v) {

        const layers = [
            { x: 4,  y: 2,  weight: 0.50 },
            { x: 8,  y: 4,  weight: 0.25 },
            { x: 16, y: 8,  weight: 0.125 },
            { x: 32, y: 16, weight: 0.0625 },
            { x: 64, y: 32, weight: 0.03125 }
        ];

        let total = 0;
        let totalWeight = 0;

        layers.forEach((layer) => {

            const noise = valueNoise(
                u,
                v,
                layer.x,
                layer.y
            );

            total += noise * layer.weight;
            totalWeight += layer.weight;
        });

        return total / totalWeight;
    }


    // ----------------------------------------
    // GENERATE SURFACE
    // ----------------------------------------

    for (let y = 0; y < height; y++) {

        for (let x = 0; x < width; x++) {

            const u = x / width;
            const v = y / height;

            // Large and small terrain variations.
            const broadNoise = valueNoise(u, v, 4, 2);
            const mediumNoise = valueNoise(u, v, 16, 8);
            const fineNoise = valueNoise(u, v, 64, 32);

            const terrain = fractalNoise(u, v);

            // Convert terrain into a palette position.
            const normalized = Math.max(
                0,
                Math.min(0.999, (terrain + 1) / 2)
            );

            const colorPosition = normalized * (colors.length - 1);

            const colorIndex = Math.floor(colorPosition);
            const blend = colorPosition - colorIndex;

            const colorA = colors[colorIndex];
            const colorB = colors[Math.min(
                colorIndex + 1,
                colors.length - 1
            )];

            // Surface brightness variation.
            const brightness = 0.58 + (mediumNoise + 1.2) * 0.10;

            // A little extra variation from smaller terrain features.
            const detail = 1 + fineNoise * 0.06;

            const index = (y * width + x) * 4;

            imageData.data[index] =
                (colorA.r + (colorB.r - colorA.r) * blend) *
                brightness * detail;

            imageData.data[index + 1] =
                (colorA.g + (colorB.g - colorA.g) * blend) *
                brightness * detail;

            imageData.data[index + 2] =
                (colorA.b + (colorB.b - colorA.b) * blend) *
                brightness * detail;

            imageData.data[index + 3] = 255;
        }
    }

    context.putImageData(imageData, 0, 0);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    return texture;
}

function createRockyPlanetMaterial(
    paletteName,
    roughness = 0.8,
    metalness = 0.1
) {

    const palette = cloudPalettes[paletteName] ??
        cloudPalettes.cottonCandy;

    // Convert palette colors into Three.js colors.
    const paletteColors = palette.map(
        (hex) => new THREE.Color(hex)
    );

    // Our shader supports up to six colors.
    // Pad shorter palettes with their final color.
    while (paletteColors.length < 6) {
        paletteColors.push(
            paletteColors[paletteColors.length - 1].clone()
        );
    }

    const material = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: Math.max(roughness, 0.75),
        metalness: 0.05
    });

    material.onBeforeCompile = (shader) => {

        // Pass palette colors to the GPU.
        shader.uniforms.uPlanetPalette = {
            value: paletteColors
        };

        shader.uniforms.uPlanetPaletteSize = {
            value: palette.length
        };

        // ----------------------------------------
        // VERTEX SHADER
        // ----------------------------------------

        shader.vertexShader = shader.vertexShader.replace(
            '#include <common>',
            `
            #include <common>

            varying vec3 vPlanetPosition;

            // ----------------------------------------
            // TERRAIN NOISE
            // ----------------------------------------

            float hash31(vec3 p) {
                return fract(
                    sin(dot(
                        p,
                        vec3(127.1, 311.7, 74.7)
                    )) * 43758.5453
                );
            }

            float valueNoise3D(vec3 p) {

                vec3 i = floor(p);
                vec3 f = fract(p);

                f = f * f * (3.0 - 2.0 * f);

                float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
                float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
                float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
                float n110 = hash31(i + vec3(1.0, 1.0, 0.0));

                float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
                float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
                float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
                float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

                float x00 = mix(n000, n100, f.x);
                float x10 = mix(n010, n110, f.x);
                float x01 = mix(n001, n101, f.x);
                float x11 = mix(n011, n111, f.x);

                float y0 = mix(x00, x10, f.y);
                float y1 = mix(x01, x11, f.y);

                return mix(y0, y1, f.z);
            }

            float fractalNoise(vec3 p) {

                float total = 0.0;
                float amplitude = 0.5;
                float frequency = 1.0;
                float totalAmplitude = 0.0;

                for (int i = 0; i < 4; i++) {

                    total += valueNoise3D(p * frequency) * amplitude;

                    totalAmplitude += amplitude;

                    frequency *= 2.0;
                    amplitude *= 0.5;
                }

                return total / totalAmplitude;
            }
            // ----------------------------------------
            // PROCEDURAL CRATER FIELD
            // ----------------------------------------

            float getCraterDisplacement(vec3 direction) {

                float totalDisplacement = 0.0;

                // Number of crater centers distributed over the planet.
                for (int i = 0; i < 64; i++) {

                    float index = float(i);

                    // Fibonacci sphere distribution.
                    // This spreads crater centers evenly over the surface.
                    float y = 1.0 - 2.0 * ((index + 0.5) / 64.0);

                    float horizontalRadius = sqrt(1.0 - y * y);

                    float angle = index * 2.39996323;

                    vec3 craterCenter = vec3(
                        cos(angle) * horizontalRadius,
                        y,
                        sin(angle) * horizontalRadius
                    );

                    // Give each crater a repeatable random size.
                    float randomSize = hash31(
                        vec3(index, 41.7, 9.2)
                    );

                    float craterRadius = mix(
                        0.035,
                        0.085,
                        randomSize
                    );

                    // Measure distance from this surface point to the crater.
                    float craterDistance = length(
                        direction - craterCenter
                    );

                    float normalizedDistance =
                        craterDistance / craterRadius;

                    // ----------------------------------------
                    // CRATER BOWL
                    // ----------------------------------------

                    float bowlShape = 1.0 - smoothstep(
                        0.0,
                        1.0,
                        normalizedDistance
                    );

                    float bowl = -0.075 * bowlShape;

                    // ----------------------------------------
                    // RAISED CRATER RIM
                    // ----------------------------------------

                    float rimDistance =
                        (normalizedDistance - 0.88) / 0.12;

                    float rim = 0.035 * exp(
                        -rimDistance * rimDistance
                    );

                    // Combine the crater features.
                    totalDisplacement += bowl + rim;
                }

                return totalDisplacement;
            }
            `
        );

        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>

            // Original direction from the planet's center.
            vec3 planetDirection = normalize(position);

            // Sample the same terrain layers used for surface coloring.
            float broadTerrain = fractalNoise(
                planetDirection * 4.0
            );

            float mediumTerrain = fractalNoise(
                planetDirection * 12.0
            );

            float fineTerrain = fractalNoise(
                planetDirection * 28.0
            );

            float terrain =
                broadTerrain * 0.75 +
                mediumTerrain * 0.35 +
                fineTerrain * 0.12;

            // Raise and lower the surface along its normal.
            // Base terrain elevation.
            float elevation = (terrain - 0.5) * 0.21;

            // Add impact crater depressions and raised rims.
            float craterDisplacement =
                getCraterDisplacement(planetDirection);

            // Combine both surface features.
            elevation += craterDisplacement;

            transformed += planetDirection * elevation;

            vPlanetPosition = planetDirection;
            `
        );

        // ----------------------------------------
        // FRAGMENT SHADER
        // ----------------------------------------

        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <common>',
            `
            #include <common>

            varying vec3 vPlanetPosition;

            uniform vec3 uPlanetPalette[6];
            uniform int uPlanetPaletteSize;

            // Pseudo-random value from a 3D coordinate.
            float hash31(vec3 p) {
                return fract(
                    sin(dot(
                        p,
                        vec3(127.1, 311.7, 74.7)
                    )) * 43758.5453
                );
            }

            // Smooth 3D value noise.
            float valueNoise3D(vec3 p) {

                vec3 i = floor(p);
                vec3 f = fract(p);

                f = f * f * (3.0 - 2.0 * f);

                float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
                float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
                float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
                float n110 = hash31(i + vec3(1.0, 1.0, 0.0));

                float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
                float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
                float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
                float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

                float x00 = mix(n000, n100, f.x);
                float x10 = mix(n010, n110, f.x);
                float x01 = mix(n001, n101, f.x);
                float x11 = mix(n011, n111, f.x);

                float y0 = mix(x00, x10, f.y);
                float y1 = mix(x01, x11, f.y);

                return mix(y0, y1, f.z);
            }

            // Multiple layers of noise.
            float fractalNoise(vec3 p) {

                float total = 0.0;
                float amplitude = 0.5;
                float frequency = 1.0;
                float totalAmplitude = 0.0;

                for (int i = 0; i < 4; i++) {

                    total += valueNoise3D(p * frequency) * amplitude;

                    totalAmplitude += amplitude;

                    frequency *= 2.0;
                    amplitude *= 0.5;
                }

                return total / totalAmplitude;
            }

            // Blend between the selected palette colors.
            vec3 getPlanetColor(float terrain) {

                float p = clamp(terrain, 0.0, 0.9999) *
                    float(uPlanetPaletteSize - 1);

                if (p < 1.0) {
                    return mix(
                        uPlanetPalette[0],
                        uPlanetPalette[1],
                        p
                    );
                }

                if (p < 2.0) {
                    return mix(
                        uPlanetPalette[1],
                        uPlanetPalette[2],
                        p - 1.0
                    );
                }

                if (p < 3.0) {
                    return mix(
                        uPlanetPalette[2],
                        uPlanetPalette[3],
                        p - 2.0
                    );
                }

                if (p < 4.0) {
                    return mix(
                        uPlanetPalette[3],
                        uPlanetPalette[4],
                        p - 3.0
                    );
                }

                return mix(
                    uPlanetPalette[4],
                    uPlanetPalette[5],
                    p - 4.0
                );
            }
            `
        );

        // Generate the rocky surface color.
        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <color_fragment>',
            `
            #include <color_fragment>

            float broadTerrain = fractalNoise(
                vPlanetPosition * 4.0
            );

            float mediumTerrain = fractalNoise(
                vPlanetPosition * 12.0
            );

            float fineTerrain = fractalNoise(
                vPlanetPosition * 28.0
            );

            float terrain =
                broadTerrain * 0.65 +
                mediumTerrain * 0.25 +
                fineTerrain * 0.10;

            diffuseColor.rgb = getPlanetColor(terrain);
            `
        );
    };

    material.customProgramCacheKey = () => 'rocky-planet-v1';

    return material;
}


function createGasGiantMaterial(
    paletteName,
    roughness = 0.9
) {

    const palette = cloudPalettes[paletteName] ??
        cloudPalettes.cottonCandy;

    const paletteColors = palette.map(
        (hex) => new THREE.Color(hex)
    );

    while (paletteColors.length < 6) {
        paletteColors.push(
            paletteColors[paletteColors.length - 1].clone()
        );
    }

    const material = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness,
        metalness: 0.0
    });

    material.onBeforeCompile = (shader) => {

        shader.uniforms.uGasPalette = {
            value: paletteColors
        };

        shader.uniforms.uGasPaletteSize = {
            value: palette.length
        };

        // ----------------------------------------
        // FRAGMENT SHADER
        // ----------------------------------------

        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <common>',
            `
            #include <common>

            varying vec3 vGasPosition;

            uniform vec3 uGasPalette[6];
            uniform int uGasPaletteSize;

            // ----------------------------------------
            // 3D NOISE
            // ----------------------------------------

            float gasHash(vec3 p) {
                return fract(
                    sin(dot(
                        p,
                        vec3(127.1, 311.7, 74.7)
                    )) * 43758.5453
                );
            }

            float gasNoise(vec3 p) {

                vec3 i = floor(p);
                vec3 f = fract(p);

                f = f * f * (3.0 - 2.0 * f);

                float a = gasHash(i);
                float b = gasHash(i + vec3(1.0, 0.0, 0.0));
                float c = gasHash(i + vec3(0.0, 1.0, 0.0));
                float d = gasHash(i + vec3(1.0, 1.0, 0.0));

                float e = gasHash(i + vec3(0.0, 0.0, 1.0));
                float f1 = gasHash(i + vec3(1.0, 0.0, 1.0));
                float g = gasHash(i + vec3(0.0, 1.0, 1.0));
                float h = gasHash(i + vec3(1.0, 1.0, 1.0));

                float x1 = mix(a, b, f.x);
                float x2 = mix(c, d, f.x);
                float x3 = mix(e, f1, f.x);
                float x4 = mix(g, h, f.x);

                float y1 = mix(x1, x2, f.y);
                float y2 = mix(x3, x4, f.y);

                return mix(y1, y2, f.z);
            }

            float gasFractalNoise(vec3 p) {

                float total = 0.0;
                float amplitude = 0.5;

                for (int i = 0; i < 4; i++) {

                    total += gasNoise(p) * amplitude;

                    p *= 2.0;
                    amplitude *= 0.5;
                }

                return total / 0.9375;
            }

            // ----------------------------------------
            // PALETTE BLENDING
            // ----------------------------------------

            vec3 getGasColor(float value) {

                float p = clamp(value, 0.0, 0.9999) *
                    float(uGasPaletteSize - 1);

                int index = int(floor(p));

                float blend = fract(p);

                vec3 colorA = uGasPalette[index];
                vec3 colorB = uGasPalette[min(
                    index + 1,
                    uGasPaletteSize - 1
                )];

                return mix(colorA, colorB, blend);
            }
            `
        );

        // ----------------------------------------
        // VERTEX SHADER
        // ----------------------------------------

        shader.vertexShader = shader.vertexShader.replace(
            '#include <common>',
            `
            #include <common>

            varying vec3 vGasPosition;
            `
        );

        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>

            vGasPosition = normalize(position);
            `
        );

        // ----------------------------------------
        // GAS GIANT COLORS
        // ----------------------------------------

        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <color_fragment>',
            `
            #include <color_fragment>

            // Broad atmospheric distortion.
            float broadNoise = gasFractalNoise(
                vGasPosition * vec3(3.0, 5.0, 3.0)
            );

            // Smaller turbulent details.
            float fineNoise = gasFractalNoise(
                vGasPosition * vec3(8.0, 14.0, 8.0)
            );

            // Distort the horizontal atmospheric bands.
            float distortedLatitude =
                vGasPosition.y +
                (broadNoise - 0.5) * 0.22 +
                (fineNoise - 0.5) * 0.06;

            // Generate flowing bands.
            float bands = sin(
                distortedLatitude * 38.0
            );

            // Blend the bands into a smooth color range.
            float bandPattern = bands * 0.5 + 0.5;

            float colorValue = mix(
                bandPattern,
                broadNoise,
                0.18
            );

            diffuseColor.rgb = getGasColor(colorValue);
            `
        );
    };

    material.customProgramCacheKey = () => 'gas-giant-v1';

    return material;
}

function createPlanet({
    size = 1,
    position = [0, 0, 0],
    randomBounds = {
        x: [-45, 45],
        y: [-28, 28],
        z: [-65, 35]
    },
    palette = 'cottonCandy',
    roughness = 0.8,
    metalness = 0.1,
    rotation = null,
    role = 'filler',
    rings = null,
    metadata = {}
} = {}) {

    // Resolve planet size.
    const finalSize = Array.isArray(size)
        ? randomRange(...size)
        : size;

    // Resolve planet position.
    const finalPosition = position === 'random'
        ? [
            randomRange(...randomBounds.x),
            randomRange(...randomBounds.y),
            randomRange(...randomBounds.z)
        ]
        : position;

    // Create the planet group.
    const planetGroup = new THREE.Group();

    // Create the planet surface.
    const geometry = new THREE.SphereGeometry(
        1,
        96,
        64
    );

    const planetPalette = cloudPalettes[palette] ?? cloudPalettes.cottonCandy;

    const material = createRockyPlanetMaterial(
        palette,
        roughness,
        metalness
    );

    const planet = new THREE.Mesh(geometry, material);

    planetGroup.add(planet);

    if (rings) {
        addPlanetRings(planetGroup, rings);
    }

    // Apply size and position.
    planetGroup.scale.setScalar(finalSize);
    planetGroup.position.set(...finalPosition);

    // Random orientation unless specified.
    const finalRotation = rotation ?? [
        randomRange(0, Math.PI * 2),
        randomRange(0, Math.PI * 2),
        randomRange(0, Math.PI * 2)
    ];

    planetGroup.rotation.set(...finalRotation);

    // Store object information.
    planetGroup.userData = {
        ...metadata,
        objectType: 'planet',
        role
    };
    addPlanetMotion(planetGroup, finalPosition);
    return planetGroup;
}

function createGasGiant({
    size = 1,
    position = [0, 0, 0],
    randomBounds = {
        x: [-45, 45],
        y: [-28, 28],
        z: [-65, 35]
    },
    palette = 'sunsetSymphony',
    roughness = 0.9,
    rotation = null,
    role = 'filler',
    rings = null,
    metadata = {}
} = {}) {

    // Resolve planet size.
    const finalSize = Array.isArray(size)
        ? randomRange(...size)
        : size;

    // Resolve planet position.
    const finalPosition = position === 'random'
        ? [
            randomRange(...randomBounds.x),
            randomRange(...randomBounds.y),
            randomRange(...randomBounds.z)
        ]
        : position;

    // Create the planet group.
    const planetGroup = new THREE.Group();

    // Create the gas giant sphere.
    const geometry = new THREE.SphereGeometry(
        1,
        96,
        64
    );

    const material = createGasGiantMaterial(
        palette,
        roughness
    );

    const planet = new THREE.Mesh(
        geometry,
        material
    );

    planetGroup.add(planet);

    if (rings) {
        addPlanetRings(planetGroup, rings);
    }

    // Apply size and position.
    planetGroup.scale.setScalar(finalSize);
    planetGroup.position.set(...finalPosition);

    // Random orientation unless specified.
    const finalRotation = rotation ?? [
        randomRange(0, Math.PI * 2),
        randomRange(0, Math.PI * 2),
        randomRange(0, Math.PI * 2)
    ];

    planetGroup.rotation.set(...finalRotation);

    // Store object information.
    planetGroup.userData = {
        ...metadata,
        objectType: 'gas_giant',
        role
    };
    addPlanetMotion(planetGroup, finalPosition);
    return planetGroup;
}

// ----------------------------------------
// PLANET RINGS
// ----------------------------------------

function addPlanetRings(planetGroup, options = {}) {

    const {
        color = 0xcbb6ff,
        innerRadius = 1.25,
        outerRadius = 2.1,
        opacity = 0.7
    } = options;

    const geometry = new THREE.RingGeometry(
        innerRadius,
        outerRadius,
        128
    );

    const material = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.85,
        metalness: 0.05,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthWrite: false
    });

    const ring = new THREE.Mesh(geometry, material);

    // Orient the ring around the planet's equator.
    ring.rotation.x = Math.PI / 2;

    planetGroup.add(ring);

    return ring;
}

// ----------------------------------------
// PLANET MOVEMENT
// ----------------------------------------

function addPlanetMotion(planet, position) {

    planet.userData.motion = {
        basePosition: [...position],

        // Gentle floating movement.
        floatAmplitude: randomRange(0.12, 0.3),
        floatSpeed: randomRange(0.35, 0.65),

        // Very subtle space drift.
        driftAmplitude: randomRange(0.08, 0.2),
        driftSpeed: randomRange(0.15, 0.3),

        // Different starting points in the movement cycle.
        phase: Math.random() * Math.PI * 2,

        // Slow axial rotation.
        rotationSpeed: randomRange(0.025, 0.06),

        // Slight, randomized axial tilt.
        axialTilt: randomRange(-0.18, 0.18),

        startingRotation: planet.rotation.y
    };
}

// ----------------------------------------
// DATABASE ENTRY VISUAL MAPPING
// ----------------------------------------

const entryVisualFactories = {

    // Thoughts become fluffy clouds.
    thought: (position) => createCloud({
        type: 'fluffy_cloud',
        palette: 'cottonCandy',
        position,
        scale: randomRange(0.8, 1.2)
    }),

    // To-dos become wispy clouds.
    'to-do': (position) => createCloud({
        type: 'wispy_cloud',
        palette: 'unicornSky',
        position,
        scale: randomRange(0.7, 1.0)
    }),

    // Ideas become stretched clouds.
    idea: (position) => createCloud({
        type: 'stretched_cloud',
        palette: 'rainbowDream',
        position,
        scale: randomRange(0.7, 1.0)
    }),

    // Memories become asteroids.
    memory: (position) => createAsteroid({
        size: [0.7, 1.2],
        position,
        role: 'data'
    }),

    // Projects become rocky planets.
    project: (position) => createPlanet({
        size: [1.2, 1.7],
        position,
        palette: 'brightBoldColors',
        role: 'data'
    }),

    // Journal entries become gas giants.
    journal: (position) => createGasGiant({
        size: [1.5, 2.0],
        position,
        palette: 'sunsetSymphony',
        role: 'data'
    }),

    // Uncategorized entries become sparkly stars.
    entry: (position) => createWhimsicalStar({
        size: [0.8, 1.2],
        position,
        role: 'data'
    })
};

// Keep track of database objects by their entry ID.
const databaseObjects = new Map();

// ----------------------------------------
// DATABASE HOLOGRAPHIC LABELS
// ----------------------------------------

function createDatabaseLabel(entry, object) {

    const labelElement = document.createElement('div');
    labelElement.className = 'database-label';

    // Allow the label to receive mouse clicks.
    labelElement.style.pointerEvents = 'auto';
    labelElement.style.cursor = 'pointer';

    // Label header.
    const header = document.createElement('div');
    header.className = 'database-label-header';
    header.textContent = 'DATABASE OBJECT';

    // Entry title.
    const title = document.createElement('div');
    title.className = 'database-label-title';
    title.textContent = entry.title?.trim() || 'Untitled Entry';

    // Shortened database ID.
    const id = document.createElement('div');
    id.className = 'database-label-id';

    const shortId = `${entry.id.slice(0, 8)}...${entry.id.slice(-5)}`;
    id.textContent = `ID: ${shortId}`;

    labelElement.appendChild(header);
    labelElement.appendChild(title);
    labelElement.appendChild(id);

    // Convert the HTML element into a 3D label.
    const label = new CSS2DObject(labelElement);
    label.userData.isDatabaseLabel = true;

    // Position it above the object's center.
    label.position.set(0, 2.2, 0);

    // Attach it to the database object.
    object.add(label);

    // Open the database entry when its label is clicked.
    labelElement.addEventListener('click', (event) => {
        event.stopPropagation();

        focusOnObject(object);
        showEntryDisplay(entry, object);
    });
    return label;
}

function setDatabaseLabelsVisible(visible) {
    scene.traverse((object) => {
        if (object.userData.isDatabaseLabel) {
            object.visible = visible;
        }
    });
}

// ----------------------------------------
// HOLOGRAPHIC OBJECT INSPECTION
// ----------------------------------------

const entryDisplay = document.getElementById('entry-display');
const selectionFrame = document.getElementById('entry-selection-frame');
const closeEntryDisplay = document.getElementById('close-entry-display');

let selectedObject = null;


// Format database dates for display.
function formatEntryDate(dateString) {

    if (!dateString) return 'Unknown';

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) return 'Unknown';

    return date.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}


// Populate the holographic data labels.
function showEntryDisplay(entry, object) {

    if (!entry || !entryDisplay || !object) return;

    selectedObject = object;
    setDatabaseLabelsVisible(false);

    document.getElementById('entry-category').textContent =
        (entry.kind || 'Entry').toUpperCase();

    document.getElementById('entry-title').textContent =
        entry.title?.trim() || 'Untitled Entry';

    document.getElementById('entry-body').textContent =
        entry.body || 'No content available.';

    document.getElementById('entry-created').textContent =
        formatEntryDate(entry.created_at);

    document.getElementById('entry-updated').textContent =
        formatEntryDate(entry.updated_at);

    document.getElementById('entry-tags').textContent =
        entry.tags?.length
            ? entry.tags.join(', ')
            : 'No tags';

    document.getElementById('entry-favorite').textContent =
        entry.is_favorite ? '★ FAVORITE' : '☆ NOT FAVORITE';

    document.getElementById('entry-id').textContent =
        entry.id;

    entryDisplay.hidden = false;

    requestAnimationFrame(() => {
        entryDisplay.classList.add('visible');
        updateSelectionFrame();
    });
}


// Position the selection frame around the selected object.
function updateSelectionFrame() {

    if (!selectedObject || !selectionFrame) return;

    // Calculate the object's world-space bounds.
    const bounds = new THREE.Box3().setFromObject(selectedObject);

    if (bounds.isEmpty()) return;

    // Project all eight corners into screen coordinates.
    const corners = [];

    for (let x = 0; x <= 1; x++) {
        for (let y = 0; y <= 1; y++) {
            for (let z = 0; z <= 1; z++) {

                const corner = new THREE.Vector3(
                    x ? bounds.max.x : bounds.min.x,
                    y ? bounds.max.y : bounds.min.y,
                    z ? bounds.max.z : bounds.min.z
                );

                corner.project(camera);

                corners.push(corner);
            }
        }
    }

    const visibleCorners = corners.filter(
        corner => corner.z >= -1 && corner.z <= 1
    );

    if (visibleCorners.length === 0) {
        selectionFrame.style.display = 'none';
        return;
    }

    const screenX = visibleCorners.map(
        corner => (corner.x * 0.5 + 0.5) * window.innerWidth
    );

    const screenY = visibleCorners.map(
        corner => (-corner.y * 0.5 + 0.5) * window.innerHeight
    );

    const padding = 12;

    const left = Math.min(...screenX) - padding;
    const top = Math.min(...screenY) - padding;
    const right = Math.max(...screenX) + padding;
    const bottom = Math.max(...screenY) + padding;

    selectionFrame.style.display = 'block';
    selectionFrame.style.left = `${left}px`;
    selectionFrame.style.top = `${top}px`;
    selectionFrame.style.width = `${right - left}px`;
    selectionFrame.style.height = `${bottom - top}px`;
}


// Close the inspection display.
function hideEntryDisplay() {

    if (!entryDisplay) return;

    entryDisplay.classList.remove('visible');

    selectedObject = null;
    setDatabaseLabelsVisible(true);

    setTimeout(() => {
        if (!entryDisplay.classList.contains('visible')) {
            entryDisplay.hidden = true;
        }
    }, 250);
}


// Close button.
closeEntryDisplay?.addEventListener('click', (event) => {
    event.stopPropagation();
    hideEntryDisplay();
});


// Close when clicking outside the inspection area.
document.addEventListener('click', (event) => {
    if (!selectedObject) return;

    // Don't close when clicking inside the inspection frame.
    if (selectionFrame.contains(event.target)) return;

    // Don't close when clicking another database label.
    if (event.target.closest('.database-label')) return;

    hideEntryDisplay();
});


// Escape key.
document.addEventListener('keydown', (event) => {
    if (!selectedObject) return;

    if (event.key === 'Escape' || event.key.toLowerCase() === 'r') {
        hideEntryDisplay();
    }
});

// Create a visual object from one database entry.
function createEntryObject(entry, position = null) {

    if (!entry?.id) {
        console.warn('Cannot create object: entry has no ID.', entry);
        return null;
    }

    const kind = (entry.kind || 'Entry')
        .trim()
        .toLowerCase();

    const factory = entryVisualFactories[kind];

    if (!factory) {
        console.warn(`No visual mapping for entry type: ${entry.kind}`);
        return null;
    }

    // Give the object a position if one wasn't supplied.
    const finalPosition = position ?? randomCloudPosition({
        x: [-35, 35],
        y: [-20, 20],
        z: [-55, 10]
    });

    const object = factory(finalPosition);

    // Preserve the generator's existing userData.
    // Add the original database entry for future interaction.
    object.userData = {
        ...object.userData,
        entryId: entry.id,
        entry,
        entryKind: entry.kind || 'Entry',
        isDatabaseEntry: true,
        role: 'data'
    };

    // Give this database object its holographic label.
    createDatabaseLabel(entry, object);

    return object;
}
// ----------------------------------------
// REGISTER DATABASE OBJECTS
// ----------------------------------------

function registerDatabaseObject(object, entry) {

    if (!object) return;

    const objectType = object.userData.objectType;
    const cloudType = object.userData.cloudType;

    // Add the object to the appropriate animation collection.
    if (cloudType) {
        clouds.push(object);

    } else if (objectType === 'asteroid') {
        asteroids.push(object);

    } else if (objectType === 'planet') {
        planets.push(object);

    } else if (objectType === 'gas_giant') {
        gasGiants.push(object);

    } else if (objectType === 'whimsical_star') {
        whimsicalStars.push(object);
    }

    // Add it to the scene.
    scene.add(object);

    // Keep a reference using its database ID.
    databaseObjects.set(entry.id, object);
}

// ----------------------------------------
// LOAD DATABASE UNIVERSE DATA
// ----------------------------------------

async function loadUniverseData() {

    try {
        const response = await fetch('/api/universe');

        if (!response.ok) {
            throw new Error(`HTTP error: ${response.status}`);
        }

        const universeData = await response.json();

        // Create visual objects for active database entries.
        universeData.entries.forEach((entry) => {

            // Don't display deleted entries.
            if (entry.deleted) return;

            const object = createEntryObject(entry);

            registerDatabaseObject(object, entry);
        });

        console.log('Universe data loaded:', universeData);

        console.log(
            `Entries loaded: ${databaseObjects.size}`,
            `Links available: ${universeData.links.length}`
        );

        return universeData;

    } catch (error) {
        console.error('Could not load universe data:', error);
        return null;
    }
}

// Test planets
const planets = [];

const planetConfigurations = [
    {
        size: 2.5,
        position: [0, 0, -18],
        palette: 'brightBoldColors'
    },
    {
        size: [0.8, 1.5],
        position: 'random',
        palette: 'sunrise'
    },
    {
        size: [1.2, 2.0],
        position: 'random',
        palette: 'vibrantColorFiesta'
    },
    {
        size: [0.7, 1.4],
        position: 'random',
        palette: 'greenOasis',
        rings: {
            color: 0xf4b8ff,
            innerRadius: 1.35,
            outerRadius: 1.55,
            opacity: 0.75
        }
    },
    {
        size: 2.5,
        position: [0, 0, -18],
        palette: 'brightBoldColors',

        rings: {
            color: 0xf4b8ff,
            innerRadius: 1.35,
            outerRadius: 1.55,
            opacity: 0.5
        }
    }
];

planetConfigurations.forEach((configuration) => {
    const planet = createPlanet(configuration);
    planets.push(planet);
    scene.add(planet);
});

// ----------------------------------------
// TEST GAS GIANTS
// ----------------------------------------

const gasGiants = [];

const gasGiantConfigurations = [
    {
        size: 3.0,
        position: [12, 2, -22],
        palette: 'sunsetSymphony'
    }
];

gasGiantConfigurations.forEach((configuration) => {
    const planet = createGasGiant(configuration);

    gasGiants.push(planet);
    scene.add(planet);
});
// ----------------------------------------
// RANDOM ASTEROID FIELD
// ----------------------------------------

const asteroids = [];

const totalAsteroids = 30;

for (let i = 0; i < totalAsteroids; i++) {

    const asteroid = createAsteroid({
        size: [0.4, .95],
        position: 'random'
    });

    asteroids.push(asteroid);
    scene.add(asteroid);
}

//const dataAsteroid = createAsteroid({
//    size: 1.5,
//    position: [12, 4, -20],
//    role: 'data',
//    metadata: {
//        entryId: 42,
//        entryType: 'idea'
//    }
//});
//
//scene.add(dataAsteroid);

// ----------------------------------------
// RANDOM CLOUD FIELD
// ----------------------------------------

const clouds = [];

const cloudTypes = Object.keys(cloudGenerators);
const paletteNames = Object.keys(cloudPalettes);

const totalClouds = 25;

for (let i = 0; i < totalClouds; i++) {

    const randomType =
        cloudTypes[Math.floor(Math.random() * cloudTypes.length)];

    const randomPalette =
        paletteNames[Math.floor(Math.random() * paletteNames.length)];

    const cloud = createCloud({
        type: randomType,
        palette: randomPalette,
        position: 'random',
        scale: randomRange(0.5, 1.5)
    });

    clouds.push(cloud);
    scene.add(cloud);
}

// ----------------------------------------
// TEST WHIMSICAL STARS
// ----------------------------------------

const whimsicalStars = [];

const starConfigurations = [
    {
        size: 1.3,
        position: [-8, 5, -16]
    },
    {
        size: 0.8,
        position: [8, -3, -20]
    },
    {
        size: 1.0,
        position: [-14, -5, -25]
    }
];

starConfigurations.forEach((configuration) => {

    const star = createWhimsicalStar(configuration);

    whimsicalStars.push(star);
    scene.add(star);
});
// ----------------------------------------
// PLANET ANIMATION
// ----------------------------------------

function animatePlanet(planet, elapsedTime) {

    const motion = planet.userData.motion;

    if (!motion) return;

    const {
        basePosition,
        floatAmplitude,
        floatSpeed,
        driftAmplitude,
        driftSpeed,
        phase,
        rotationSpeed,
        startingRotation
    } = motion;

    // Rotate around the planet's own axis.
    planet.rotation.z = motion.axialTilt;

    planet.rotation.y =
        startingRotation + elapsedTime * rotationSpeed;

    // Float gently up and down.
    planet.position.y =
        basePosition[1] +
        Math.sin(elapsedTime * floatSpeed + phase) *
        floatAmplitude;

    // Drift subtly through space.
    planet.position.x =
        basePosition[0] +
        Math.sin(elapsedTime * driftSpeed + phase) *
        driftAmplitude;

    planet.position.z =
        basePosition[2] +
        Math.cos(elapsedTime * driftSpeed + phase) *
        driftAmplitude;
}

// ----------------------------------------
// ANIMATION
// ----------------------------------------
const universeTimer = new THREE.Timer();

function animate() {
    requestAnimationFrame(animate);

    navigationTimer.update();
    const delta = Math.min(navigationTimer.getDelta(), 0.05);
    universeTimer.update();
    const elapsedTime = universeTimer.getElapsed();

    if (cameraFocus.active) {
        updateCameraFocus(delta);
    } else {
        updateNavigation(delta);
    }

    stars.rotation.y += 0.00015;
    stars.rotation.x += 0.00005;

    // Slowly drift and gently bob the cosmic clouds.
    clouds.forEach((cloud) => {
        const drift = cloud.userData.drift;
        const bob = cloud.userData.bob;

        cloud.position.x += drift.x * delta;
        cloud.position.z += drift.z * delta;

        cloud.position.y =
            cloud.userData.baseY +
            drift.y * elapsedTime +
            Math.sin(elapsedTime * bob.speed + bob.offset) *
            bob.amplitude;
    });
    // Asteroid movement and rotation.
    asteroids.forEach((asteroid) => {
        const movement = asteroid.userData.movement;

        // Travel through space.
        asteroid.position.x += movement.drift.x * delta;
        asteroid.position.y += movement.drift.y * delta;
        asteroid.position.z += movement.drift.z * delta;

        // Independently tumble on all three axes.
        asteroid.rotation.x += movement.rotation.x * delta;
        asteroid.rotation.y += movement.rotation.y * delta;
        asteroid.rotation.z += movement.rotation.z * delta;
    });

    // Gently float and rotate celestial objects.
    const elapsed = elapsedTime;

    celestialObjects.forEach((object) => {
        // Gentle planetary rotation.
        object.group.rotation.y += object.rotationSpeed;
        object.group.rotation.x += object.rotationSpeed * 0.4;

        // Independent horizontal wandering.
        object.group.position.x =
            object.originalX +
            Math.sin(
                elapsed * object.driftSpeedX + object.driftOffsetX
            ) * object.driftAmountX;

        // Vertical floating and wandering.
        object.group.position.y =
            object.originalY +
            Math.sin(
                elapsed * object.floatSpeed + object.floatOffset
            ) * object.floatAmount +
            Math.sin(
                elapsed * object.driftSpeedY + object.driftOffsetY
            ) * object.driftAmountY;
    });

    // Shooting star animation.
    for (let i = shootingStars.length - 1; i >= 0; i--) {
        const star = shootingStars[i];

        star.group.position.x += star.speed * star.direction;
        star.group.position.y += star.speed * star.slope;

        star.life++;

        const fadeIn = Math.min(star.life / 8, 1);
        const fadeOut = Math.max(
            1 - star.life / star.maxLife,
            0
        );

        const opacity = fadeIn * fadeOut;

        star.trailMaterial.opacity = opacity * 0.8;
        star.glowMaterial.opacity = opacity * 0.9;

        if (star.life >= star.maxLife) {
            scene.remove(star.group);

            star.group.children.forEach((child) => {
                child.geometry?.dispose();
                child.material?.dispose();
            });

            shootingStars.splice(i, 1);
        }
    }

    if (Math.random() < 0.008 && shootingStars.length < 3) {
        createShootingStar();
    }

    spiralGalaxy.rotation.z += 0.00055;

    // Planet animation
    planets.forEach(planet => {
        animatePlanet(planet, elapsedTime);
    });

    gasGiants.forEach(planet => {
        animatePlanet(planet, elapsedTime);
    });
    // ----------------------------------------
    // WHIMSICAL STAR ANIMATION
    // ----------------------------------------

    whimsicalStars.forEach((group) => {

        const data = group.userData;

        const {
            star,
            glow,
            rotationSpeed,
            floatAmplitude,
            floatSpeed,
            driftAmplitude,
            driftSpeed,
            basePosition,
            phase,
            sparkleSpeed,
            sparkleOffset
        } = data;

        // Slow rotation.
        group.rotation.z += rotationSpeed * delta;

        // Gentle floating and drifting.
        group.position.y =
            basePosition[1] +
            Math.sin(elapsedTime * floatSpeed + phase) *
            floatAmplitude;

        group.position.x =
            basePosition[0] +
            Math.sin(elapsedTime * driftSpeed + phase) *
            driftAmplitude;

        group.position.z =
            basePosition[2] +
            Math.cos(elapsedTime * driftSpeed + phase) *
            driftAmplitude;

        // Occasional soft sparkle.
        const sparkle = Math.pow(
            Math.max(
                0,
                Math.sin(elapsedTime * sparkleSpeed + sparkleOffset)
            ),
            12
        );

        star.material.emissiveIntensity = 0.12 + sparkle * 1.8;
        glow.material.opacity = 0.12 + sparkle * 0.25;

        const glowScale = 2.2 + sparkle * 0.5;

        glow.scale.set(
            group.scale.x * glowScale,
            group.scale.y * glowScale,
            1
        );
    });

    composer.render();
    labelRenderer.render(scene, camera);

    if (selectedObject) {
        updateSelectionFrame();
    }
}

animate();

// ----------------------------------------
// LOAD DATABASE UNIVERSE DATA
// ----------------------------------------

loadUniverseData();

// ----------------------------------------
// RESIZE
// ----------------------------------------

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();

    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);

    labelRenderer.setSize(
        window.innerWidth,
        window.innerHeight
    );
});