import * as THREE from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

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

const navigationClock = new THREE.Clock();
const navigationVelocity = new THREE.Vector3();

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

//const asteroid = createAsteroid({
//    size: 1.5,
//    position: [0, 0, -12],
//    color: 0x99918a
//});
//
//scene.add(asteroid);


const asteroids = [];

const asteroidConfigurations = [
    {
        size: [0.4, 1.5],
        position: [0, 0, -12],
        color: 0x99918a
    },
    {
        size: [0.2, 1.5],
        position: 'random',
        role: 'filler'
    }
];

asteroidConfigurations.forEach((configuration) => {
    const asteroid = createAsteroid(configuration);

    asteroids.push(asteroid);
    scene.add(asteroid);
});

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
// TEST CLOUD FIELD
// ----------------------------------------
//
//const clouds = [];
//
//const cloudConfigurations = [
//    {
//        type: 'fluffy_cloud',
//        palette: 'unicornSky',
//        position: [0, 0, 0],
//        scale: 1
//    },
//    {
//        type: 'wispy_cloud',
//        palette: 'rainbowDream'
////        position: [0, 5, -20]
//    },
//    {
//        type: 'fluffy_cloud',
//        palette: 'cottonCandy',
//        position: [0, 5, -20],
//        rotation: [0, 1.2, 0]
//    },
//    {
//        type: 'stretched_cloud',
//        palette: 'cottonCandy',
//        position: 'random',
//        scale: 0.9,
//        rotation: [0, 0.2, 0]
//    },
//    {
//        type: 'fluffy_cloud',
//        palette: 'rainbowDream',
//        position: 'random',
//        scale: 0.85
//    },
//    {
//        type: 'fluffy_cloud',
//        palette: 'unicornSky',
//        position: 'random',
//        scale: 1.0
//    },
//    {
//        type: 'fluffy_cloud',
//        palette: 'candyCloud',
//        position: 'random',
//        scale: 0.75
//    },
//    {
//        type: 'fluffy_cloud',
//        palette: 'sunrise',
//        position: 'random',
//        scale: 1.0
//    },
//    {
//        type: 'fluffy_cloud',
//        palette: 'summerBreeze',
//        position: 'random',
//        scale: 0.65
//    },
//    {
//        type: 'fluffy_cloud',
//        palette: 'greenOasis',
//        position: 'random',
//        scale: 0.85
//    },
//    {
//        type: 'fluffy_cloud',
//        palette: 'cherryBlossom',
//        position: 'random',
//        scale: 0.85
//    },
//    {
//        type: 'fluffy_cloud',
//        palette: 'brightBoldColors',
//        position: 'random',
//        scale: 0.75
//    },
//    {
//        type: 'fluffy_cloud',
//        palette: 'vibrantColorFiesta',
//        position: 'random',
//        scale: 0.75
//    },
//    {
//        type: 'fluffy_cloud',
//        palette: 'vibrantSunsetHues',
//        position: 'random',
//        scale: 0.75
//    },
//    {
//        type: 'fluffy_cloud',
//        palette: 'sunsetSymphony',
//        position: 'random',
//        scale: 0.75
//    },
//    {
//            type: 'fluffy_cloud',
//            palette: 'blueMagic',
//            position: 'random',
//            scale: 0.75
//        }
//];

//cloudConfigurations.forEach((configuration) => {
//    const cloud = createCloud(configuration);
//
//    clouds.push(cloud);
//    scene.add(cloud);
//});

// ----------------------------------------
// RANDOM CLOUD FIELD
// ----------------------------------------

const clouds = [];

const cloudTypes = Object.keys(cloudGenerators);
const paletteNames = Object.keys(cloudPalettes);

const totalClouds = 24;

for (let i = 0; i < totalClouds; i++) {

    const randomType =
        cloudTypes[Math.floor(Math.random() * cloudTypes.length)];

    const randomPalette =
        paletteNames[Math.floor(Math.random() * paletteNames.length)];

    const cloud = createCloud({
        type: randomType,
        palette: randomPalette,
        position: 'random',
        scale: randomRange(0.9, 1.75)
    });

    clouds.push(cloud);
    scene.add(cloud);
}

// ----------------------------------------
// ANIMATION
// ----------------------------------------
const universeClock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);

    const delta = Math.min(navigationClock.getDelta(), 0.05);
    const elapsedTime = universeClock.getElapsedTime();

    updateNavigation(delta);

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

    composer.render();
}

animate();

// ----------------------------------------
// RESIZE
// ----------------------------------------

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();

    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);

});