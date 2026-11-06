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