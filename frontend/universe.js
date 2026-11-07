import * as THREE from 'three';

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
        emissiveIntensity: 0.8,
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
// NEON GRID HORIZON
// ----------------------------------------

const gridGroup = new THREE.Group();

// Grid dimensions
const gridWidth = 100;
const gridDepth = 100;
const gridSegments = 50;

const gridMaterial = new THREE.LineBasicMaterial({
    color: 0x8b35ff,
    transparent: true,
    opacity: 0.65
});

// Horizontal grid lines
for (let i = 0; i <= gridSegments; i++) {
    const z = -gridDepth / 2 + (i / gridSegments) * gridDepth;

    const geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-gridWidth / 2, 0, z),
        new THREE.Vector3(gridWidth / 2, 0, z)
    ]);

    gridGroup.add(new THREE.Line(geometry, gridMaterial));
}

// Vertical grid lines
for (let i = 0; i <= gridSegments; i++) {
    const x = -gridWidth / 2 + (i / gridSegments) * gridWidth;

    const geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(x, 0, -gridDepth / 2),
        new THREE.Vector3(x, 0, gridDepth / 2)
    ]);

    gridGroup.add(new THREE.Line(geometry, gridMaterial));
}

// Position the grid below the camera
gridGroup.position.y = -3;
gridGroup.position.z = -20;

scene.add(gridGroup);

// ----------------------------------------
// ATMOSPHERIC HORIZON GLOW
// ----------------------------------------

// Create a soft radial gradient using a canvas
const glowCanvas = document.createElement('canvas');
glowCanvas.width = 1024;
glowCanvas.height = 512;

const glowContext = glowCanvas.getContext('2d');

const glowGradient = glowContext.createRadialGradient(
    512, 300, 20,
    512, 300, 450
);

glowGradient.addColorStop(0, 'rgba(255, 70, 210, 0.30)');
glowGradient.addColorStop(0.2, 'rgba(200, 70, 255, 0.17)');
glowGradient.addColorStop(0.4, 'rgba(130, 75, 255, 0.00)');
glowGradient.addColorStop(0.65, 'rgba(75, 55, 160, 0.025)');
glowGradient.addColorStop(0.85, 'rgba(35, 20, 75, 0.006)');
glowGradient.addColorStop(1, 'rgba(16, 8, 32, 0)');

glowContext.fillStyle = glowGradient;
glowContext.fillRect(0, 0, 1024, 512);

const glowTexture = new THREE.CanvasTexture(glowCanvas);

const glowMaterial = new THREE.SpriteMaterial({
    map: glowTexture,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false
});

const horizonGlow = new THREE.Sprite(glowMaterial);

horizonGlow.scale.set(90, 17.5, 1);
horizonGlow.position.set(0, -1.2, -24);

scene.add(horizonGlow);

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

// Generate the cloud texture.
function createCloudTexture() {
    const canvas = document.createElement('canvas');

    canvas.width = 1024;
    canvas.height = 512;

    const ctx = canvas.getContext('2d');
    const imageData = ctx.createImageData(
        canvas.width,
        canvas.height
    );

    // Multiple noise scales create organic formations.
    const broadNoise = createNoiseGrid(4, 2);
    const mediumNoise = createNoiseGrid(9, 5);
    const fineNoise = createNoiseGrid(18, 10);
    const detailNoise = createNoiseGrid(36, 20);

    for (let y = 0; y < canvas.height; y++) {
        for (let x = 0; x < canvas.width; x++) {
            const u = x / canvas.width;
            const v = y / canvas.height;

            // Slightly warp the sampling coordinates.
            const warpX = sampleNoise(
                mediumNoise, u, v
            );

            const warpY = sampleNoise(
                fineNoise, u, v
            );

            const warpedU = THREE.MathUtils.clamp(
                u + (warpX - 0.5) * 0.09,
                0, 1
            );

            const warpedV = THREE.MathUtils.clamp(
                v + (warpY - 0.5) * 0.09,
                0, 1
            );

            // Combine broad and fine cloud structures.
            const broad = sampleNoise(
                broadNoise, warpedU, warpedV
            );

            const medium = sampleNoise(
                mediumNoise, warpedU, warpedV
            );

            const fine = sampleNoise(
                fineNoise, warpedU, warpedV
            );

            const detail = sampleNoise(
                detailNoise, warpedU, warpedV
            );

            const density =
                broad * 0.48 +
                medium * 0.27 +
                fine * 0.17 +
                detail * 0.08;

            // Soft cloud boundaries.
            const cloudMask = smoothStep(
                0.49,
                0.66,
                density
            );

            // Fade the texture edges into transparency.
            const edgeDistance = Math.min(
                u, 1 - u, v, 1 - v
            );

            const edgeFade = smoothStep(
                0,
                0.08,
                edgeDistance
            );

            const alpha = cloudMask * edgeFade;

            const index = (y * canvas.width + x) * 4;

            // Blend pink, lavender and blue across the sky.
            const pink = (
                Math.sin(u * 7 + v * 3) + 1
            ) * 0.5;

            const blue = (
                Math.sin(u * 4 - v * 5 + 1) + 1
            ) * 0.5;

            imageData.data[index] =
                150 + pink * 85;

            imageData.data[index + 1] =
                90 + blue * 45;

            imageData.data[index + 2] =
                190 + (1 - pink) * 60;

            imageData.data[index + 3] =
                alpha * 220;
        }
    }

    ctx.putImageData(imageData, 0, 0);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    return texture;
}

// Create a softer, elongated wispy cloud texture.
function createWispyCloudTexture() {
    const canvas = document.createElement('canvas');

    canvas.width = 1024;
    canvas.height = 512;

    const ctx = canvas.getContext('2d');
    const imageData = ctx.createImageData(
        canvas.width,
        canvas.height
    );

    const broadNoise = createNoiseGrid(3, 5);
    const fineNoise = createNoiseGrid(12, 18);

    for (let y = 0; y < canvas.height; y++) {
        for (let x = 0; x < canvas.width; x++) {
            const u = x / canvas.width;
            const v = y / canvas.height;

            const broad = sampleNoise(
                broadNoise,
                u,
                v
            );

            const fine = sampleNoise(
                fineNoise,
                u,
                v
            );

            // Stretch the cloud formations horizontally.
            const wave = Math.sin(
                u * 24 + v * 5 + broad * 4
            ) * 0.08;

            const density =
                broad * 0.55 +
                fine * 0.30 +
                wave +
                0.12;

            const wisps = smoothStep(
                0.48,
                0.68,
                density
            );

            // Keep the wisps soft around the edges.
            const edgeFade = smoothStep(
                0,
                0.10,
                Math.min(u, 1 - u)
            );

            const verticalFade = smoothStep(
                0,
                0.12,
                Math.min(v, 1 - v)
            );

            const alpha =
                wisps * edgeFade * verticalFade;

            const index = (y * canvas.width + x) * 4;

            // Pale lavender and icy blue.
            imageData.data[index] = 175 + broad * 45;
            imageData.data[index + 1] = 145 + fine * 45;
            imageData.data[index + 2] = 235 + broad * 20;
            imageData.data[index + 3] = alpha * 150;
        }
    }

    ctx.putImageData(imageData, 0, 0);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    return texture;
}

// Create a turquoise and icy-blue mist texture.
function createTurquoiseMistTexture() {
    const canvas = document.createElement('canvas');

    canvas.width = 1024;
    canvas.height = 512;

    const ctx = canvas.getContext('2d');
    const imageData = ctx.createImageData(
        canvas.width,
        canvas.height
    );

    const broadNoise = createNoiseGrid(3, 5);
    const fineNoise = createNoiseGrid(12, 18);

    for (let y = 0; y < canvas.height; y++) {
        for (let x = 0; x < canvas.width; x++) {
            const u = x / canvas.width;
            const v = y / canvas.height;

            const broad = sampleNoise(
                broadNoise, u, v
            );

            const fine = sampleNoise(
                fineNoise, u, v
            );

            const wave = Math.sin(
                u * 24 + v * 5 + broad * 4
            ) * 0.08;

            const density =
                broad * 0.55 +
                fine * 0.30 +
                wave +
                0.12;

            const wisps = smoothStep(
                0.48,
                0.68,
                density
            );

            const edgeFade = smoothStep(
                0,
                0.10,
                Math.min(u, 1 - u)
            );

            const verticalFade = smoothStep(
                0,
                0.12,
                Math.min(v, 1 - v)
            );

            const alpha =
                wisps * edgeFade * verticalFade;

            const index = (y * canvas.width + x) * 4;

            // Bright turquoise and aqua.
            imageData.data[index] = 35 + broad * 35;
            imageData.data[index + 1] = 235 + fine * 20;
            imageData.data[index + 2] = 155 + broad * 35;
            imageData.data[index + 3] = alpha * 150;
        }
    }

    ctx.putImageData(imageData, 0, 0);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    return texture;
}

// One large atmospheric cloud formation.
const cloudTexture = createCloudTexture();

// Cloud drift settings
cloudTexture.wrapS = THREE.RepeatWrapping;
cloudTexture.wrapT = THREE.RepeatWrapping;

const cloudDrift = {
    x: 0,
    y: 0,
    speedX: 0.00002,
    speedY: 0.000007
};

const cloudMaterial = new THREE.SpriteMaterial({
    map: cloudTexture,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    blending: THREE.NormalBlending
});

const cloudLayer = new THREE.Sprite(cloudMaterial);

cloudLayer.position.set(0, 0, -30);

scene.add(cloudLayer);

// Keep the cloud formation larger than the visible camera area.
function fitCloudLayerToView() {
    const distance = camera.position.z - cloudLayer.position.z;

    const halfHeight = Math.tan(
        THREE.MathUtils.degToRad(camera.fov / 2)
    ) * distance;

    const halfWidth = halfHeight * camera.aspect;

    cloudLayer.scale.set(
        halfWidth * 2.3,
        halfHeight * 2.3,
        1
    );
}

fitCloudLayerToView();

// ----------------------------------------
// WISPY ATMOSPHERIC CLOUD LAYER
// ----------------------------------------

const wispyTexture = createWispyCloudTexture();

wispyTexture.wrapS = THREE.RepeatWrapping;
wispyTexture.wrapT = THREE.RepeatWrapping;

const wispyDrift = {
    x: 0,
    y: 0,
    speedX: -0.00009,
    speedY: 0.00002
};

const wispyMaterial = new THREE.SpriteMaterial({
    map: wispyTexture,
    transparent: true,
    opacity: 0.33,
    depthWrite: false,
    blending: THREE.AdditiveBlending
});

const wispyLayer = new THREE.Sprite(wispyMaterial);

// Place it slightly behind the main cloud layer.
wispyLayer.position.set(0, 0, -34);

scene.add(wispyLayer);

function fitWispyLayerToView() {
    const distance = camera.position.z - wispyLayer.position.z;

    const halfHeight = Math.tan(
        THREE.MathUtils.degToRad(camera.fov / 2)
    ) * distance;

    const halfWidth = halfHeight * camera.aspect;

    wispyLayer.scale.set(
        halfWidth * 2.5,
        halfHeight * 2.5,
        1
    );
}

fitWispyLayerToView();

// ----------------------------------------
// FOREGROUND ATMOSPHERIC MIST
// ----------------------------------------

const mistTexture = createTurquoiseMistTexture();

mistTexture.wrapS = THREE.RepeatWrapping;
mistTexture.wrapT = THREE.RepeatWrapping;

const mistDrift = {
    x: 0,
    y: 0,
    speedX: 0.000012,
    speedY: -0.000006
};

const mistMaterial = new THREE.SpriteMaterial({
    map: mistTexture,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    blending: THREE.NormalBlending
});

const mistLayer = new THREE.Sprite(mistMaterial);

mistLayer.position.set(0, 0, -25);

scene.add(mistLayer);

function fitMistLayerToView() {
    const distance = camera.position.z - mistLayer.position.z;

    const halfHeight = Math.tan(
        THREE.MathUtils.degToRad(camera.fov / 2)
    ) * distance;

    const halfWidth = halfHeight * camera.aspect;

    mistLayer.scale.set(
        halfWidth * 2.8,
        halfHeight * 2.8,
        1
    );
}

fitMistLayerToView();
// ----------------------------------------
// ANIMATION
// ----------------------------------------

function animate() {
    requestAnimationFrame(animate);

    stars.rotation.y += 0.00015;
    stars.rotation.x += 0.00005;
    gridGroup.position.z += 0.015;

    if (gridGroup.position.z > -10) {
        gridGroup.position.z = -20;
    }
    // Slowly drift the cosmic clouds
    cloudDrift.x += cloudDrift.speedX;
    cloudDrift.y += cloudDrift.speedY;

    cloudTexture.offset.set(
        cloudDrift.x,
        cloudDrift.y
    );
    // Drift the wispy clouds independently.
    wispyDrift.x += wispyDrift.speedX;
    wispyDrift.y += wispyDrift.speedY;

    wispyTexture.offset.set(
        wispyDrift.x,
        wispyDrift.y
    );
    // Slowly drift the foreground mist.
    mistDrift.x += mistDrift.speedX;
    mistDrift.y += mistDrift.speedY;

    mistTexture.offset.set(
        mistDrift.x,
        mistDrift.y
    );
    // Gently float and rotate celestial objects.
    const elapsed = performance.now() * 0.001;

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

    // Shooting star animation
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
    renderer.render(scene, camera);
}

animate();

// ----------------------------------------
// RESIZE
// ----------------------------------------

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();

    renderer.setSize(window.innerWidth, window.innerHeight);

    fitCloudLayerToView();
    fitWispyLayerToView();
    fitMistLayerToView();
});