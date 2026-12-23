import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js';

// ========================================
// 4x4 CONFIGURATION & SCENE SETUP
// ========================================
const container = document.getElementById('cube-container');
if (!container) throw new Error('Cube container not found.');

const spacing = 1.02;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x15101e);

const width = container.clientWidth || 400;
const height = container.clientHeight || 400;

const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
camera.position.set(6, 6, 8);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(width, height);
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

const loadingElement = document.getElementById('loading');
if (loadingElement) loadingElement.style.display = 'none';

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enableZoom = true;
controls.minDistance = 5;
controls.maxDistance = 14;
controls.enablePan = false;

scene.add(new THREE.AmbientLight(0xffffff, 2.2));
const light = new THREE.DirectionalLight(0xffffff, 3);
light.position.set(6, 9, 8);
scene.add(light);

const fillLight = new THREE.PointLight(0x9c63ff, 25);
fillLight.position.set(-6, 4, -5);
scene.add(fillLight);

// ========================================
// 4x4 CUBIES & 96 STICKERS SETUP
// ========================================
const cubeGroup = new THREE.Group();
scene.add(cubeGroup);

const colorValues = {
    white: 0xffffff,
    yellow: 0xffeb00,
    green: 0x16c96b,
    blue: 0x2676ff,
    red: 0xff3030,
    orange: 0xff8c00
};

const colorNames = {
    white: 'White',
    yellow: 'Yellow',
    green: 'Green',
    blue: 'Blue',
    red: 'Red',
    orange: 'Orange'
};

let selectedColor = 'white';
const cubies = [];
const stickers = [];

const faceDefs = [
    { face: 'R', normal: [1, 0, 0], pos: [0.501, 0, 0], rot: [0, Math.PI / 2, 0] },
    { face: 'L', normal: [-1, 0, 0], pos: [-0.501, 0, 0], rot: [0, -Math.PI / 2, 0] },
    { face: 'U', normal: [0, 1, 0], pos: [0, 0.501, 0], rot: [-Math.PI / 2, 0, 0] },
    { face: 'D', normal: [0, -1, 0], pos: [0, -0.501, 0], rot: [Math.PI / 2, 0, 0] },
    { face: 'F', normal: [0, 0, 1], pos: [0, 0, 0.501], rot: [0, 0, 0] },
    { face: 'B', normal: [0, 0, -1], pos: [0, 0, -0.501], rot: [0, Math.PI, 0] }
];

const offsets = [-1.5, -0.5, 0.5, 1.5];

function create4x4Cubie(x, y, z) {
    const isBoundary = Math.abs(x) === 1.5 || Math.abs(y) === 1.5 || Math.abs(z) === 1.5;
    if (!isBoundary) return;

    const cubie = new THREE.Group();
    cubie.position.set(x * spacing, y * spacing, z * spacing);

    const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x111111,
        roughness: 0.35,
        metalness: 0.05
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.98, 0.98), bodyMat);
    cubie.add(body);

    faceDefs.forEach(def => {
        const isOuter = (def.normal[0] === 1 && x === 1.5) ||
                        (def.normal[0] === -1 && x === -1.5) ||
                        (def.normal[1] === 1 && y === 1.5) ||
                        (def.normal[1] === -1 && y === -1.5) ||
                        (def.normal[2] === 1 && z === 1.5) ||
                        (def.normal[2] === -1 && z === -1.5);

        if (!isOuter) return;

        const mat = new THREE.MeshStandardMaterial({
            color: colorValues.white,
            roughness: 0.3
        });

        const sticker = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.86), mat);
        sticker.position.set(...def.pos);
        sticker.rotation.set(...def.rot);

        sticker.userData = {
            isSticker: true,
            face: def.face,
            color: 'white',
            edited: false,
            gridX: x,
            gridY: y,
            gridZ: z
        };

        cubie.add(sticker);
        stickers.push(sticker);
    });

    cubeGroup.add(cubie);
    cubies.push(cubie);
}

offsets.forEach(x => {
    offsets.forEach(y => {
        offsets.forEach(z => {
            create4x4Cubie(x, y, z);
        });
    });
});

// ========================================
// INTERACTIONS & PALETTE
// ========================================
let isSolving = false;
let busy = false;
let solutionMoves = [];
let currentStep = 0;

function updateStickerCount() {
    const edited = stickers.filter(s => s.userData.edited).length;
    const stickerCountEl = document.getElementById('sticker-count');
    if (stickerCountEl) stickerCountEl.textContent = edited + ' / 96';
}

function resetSolution() {
    solutionMoves = [];
    currentStep = 0;
    const solverPanel = document.getElementById('solver-panel');
    const solveBtn = document.getElementById('solve-button');
    if (solverPanel) solverPanel.style.display = 'none';
    if (solveBtn) solveBtn.disabled = true;
}

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDown = null;

renderer.domElement.addEventListener('pointerdown', e => {
    pointerDown = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointerup', e => {
    if (!pointerDown) return;
    const dist = Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y);
    pointerDown = null;
    if (dist > 7 || isSolving || busy) return;

    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(cubeGroup.children, true);
    const hit = hits.find(i => i.object.userData.isSticker);

    if (!hit) return;

    const sticker = hit.object;
    sticker.userData.color = selectedColor;
    sticker.userData.edited = true;
    sticker.material.color.setHex(colorValues[selectedColor]);

    updateStickerCount();
    resetSolution();
    const cubeStatusEl = document.getElementById('cube-status');
    if (cubeStatusEl) cubeStatusEl.textContent = 'Editing';
    showResult('Sticker Updated', `Color set to ${colorNames[selectedColor]}`);
});

document.querySelectorAll('.color-option').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.color-option').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedColor = btn.dataset.color;
        const selColorEl = document.getElementById('selected-colour');
        if (selColorEl) selColorEl.textContent = colorNames[selectedColor];
    });
});

function showResult(title, msg) {
    const titleEl = document.getElementById('result-title');
    const msgEl = document.getElementById('result-message');
    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = msg;
}

// ========================================
// 4x4 VALIDATION
// ========================================
function validate4x4() {
    const counts = { white: 0, yellow: 0, green: 0, blue: 0, red: 0, orange: 0 };
    stickers.forEach(s => {
        counts[s.userData.color] = (counts[s.userData.color] || 0) + 1;
    });

    for (const [col, count] of Object.entries(counts)) {
        if (count !== 16) {
            showResult('Invalid 4x4 State', `Har colour exactly 16 baar hona chahiye. (${colorNames[col]} = ${count})`);
            const solveBtn = document.getElementById('solve-button');
            if (solveBtn) solveBtn.disabled = true;
            return false;
        }
    }

    const cubeStatusEl = document.getElementById('cube-status');
    const solveBtn = document.getElementById('solve-button');
    if (cubeStatusEl) cubeStatusEl.textContent = 'Colours OK';
    if (solveBtn) solveBtn.disabled = false;
    showResult('4x4 Colours OK!', 'All 96 stickers ke colours sahi ginti me hain. Neeche Reduction Guide dekh sakte hain.');
    return true;
}

const checkBtn = document.getElementById('check-button');
if (checkBtn) checkBtn.addEventListener('click', validate4x4);

const clearBtn = document.getElementById('clear-button');
if (clearBtn) clearBtn.addEventListener('click', () => {
    if (isSolving || busy) return;
    stickers.forEach(sticker => {
        sticker.userData.color = 'white';
        sticker.userData.edited = false;
        sticker.material.color.setHex(colorValues.white);
    });
    updateStickerCount();
    resetSolution();
    const cubeStatusEl = document.getElementById('cube-status');
    if (cubeStatusEl) cubeStatusEl.textContent = 'Editing';
    showResult('Colours reset', 'Saare stickers reset ho gaye hain. Apne cube ke colours dobara bharein.');
});

// ========================================================
// 4x4 REDUCTION GUIDE (learning guide — automatic solver nahi hai)
// ========================================================
// Sach ye hai: ye page abhi entered cube ko automatically solve nahi karta.
// Neeche Reduction Method ke stages aur mashhoor algorithms seekhne ke liye
// diye gaye hain. Automatic 4x4 solver abhi ban raha hai.
let guideSteps = [];

function buildReductionGuide() {
    const stages = [
        {
            title: 'Stage 1: Centers banao',
            desc: 'Pehle har face ke 4 center pieces ek colour ke karo. Ye ek example center algorithm hai — apne cube par centers jodne ke liye isi type ke moves lagte hain.',
            moves: ["Rw", "U", "Rw'", "U", "Rw", "U2", "Rw'"]
        },
        {
            title: 'Stage 2: Edge pairing',
            desc: 'Phir 12 edge pairs jodo taaki cube 3x3 jaisa ban jaye. Ye ek mashhoor edge-pairing algorithm hai.',
            moves: ["Uw'", "R", "U", "R'", "F", "R'", "F'", "R", "Uw"]
        },
        {
            title: 'Stage 3: 3x3 ki tarah solve karo',
            desc: 'Centers aur edges ban jayein toh cube ko aam 3x3 ki tarah solve karo. 3x3 wala solver page isme madad karega.',
            moves: ["R", "U", "R'", "U'", "R'", "F", "R", "F'"]
        },
        {
            title: 'Stage 4a: OLL parity fix',
            desc: 'Agar aakhri layer me ek edge ulta reh jaye (OLL parity), toh ye algorithm lagao.',
            moves: ["Rw2", "B2", "U2", "Lw", "U2", "Rw'", "U2", "Rw", "U2", "F2", "Rw", "F2", "Lw'", "B2", "Rw2"]
        },
        {
            title: 'Stage 4b: PLL parity fix',
            desc: 'Agar aakhri layer me do edge pairs aapas me badle hue hon (PLL parity), toh ye algorithm lagao.',
            moves: ["Rw2", "U2", "Rw2", "Uw2", "Rw2", "Uw2"]
        }
    ];
    guideSteps = [];
    stages.forEach(stage => {
        stage.moves.forEach(move => guideSteps.push({ move, title: stage.title, desc: stage.desc }));
    });
    return guideSteps.map(s => s.move);
}

const solveBtn = document.getElementById('solve-button');
if (solveBtn) {
    solveBtn.addEventListener('click', () => {
        if (!validate4x4()) return;

        isSolving = true;
        solveBtn.disabled = true;
        solveBtn.innerText = 'Guide khul raha hai...';

        setTimeout(() => {
            solutionMoves = buildReductionGuide();
            currentStep = 0;

            const solverPanel = document.getElementById('solver-panel');
            const cubeStatusEl = document.getElementById('cube-status');
            if (solverPanel) solverPanel.style.display = 'block';
            if (cubeStatusEl) cubeStatusEl.textContent = 'Ready';

            showResult('Reduction Guide', 'Dhyaan dein: ye automatic solver nahi hai aur aapke bhare hue cube ko solve nahi karega. Ye Reduction Method seekhne ki guide hai — automatic 4x4 solver abhi ban raha hai.');
            updateStepScreen();

            solveBtn.innerText = 'SHOW REDUCTION GUIDE';
            solveBtn.disabled = false;
            isSolving = false;
        }, 400);
    });
}

// ========================================
// MOVE ANIMATIONS & STEP DISPLAY
// ========================================
const moveDefs4x4 = {
    R:   { axis: 'x', min: 0.9, max: 2.5, dir: -1 },
    Rw:  { axis: 'x', min: -0.1, max: 2.5, dir: -1 },
    Rw2: { axis: 'x', min: -0.1, max: 2.5, dir: -1 },
    L:   { axis: 'x', min: -2.5, max: -0.9, dir: 1 },
    Lw:  { axis: 'x', min: -2.5, max: 0.1, dir: 1 },
    U:   { axis: 'y', min: 0.9, max: 2.5, dir: -1 },
    Uw:  { axis: 'y', min: -0.1, max: 2.5, dir: -1 },
    Uw2: { axis: 'y', min: -0.1, max: 2.5, dir: -1 },
    D:   { axis: 'y', min: -2.5, max: -0.9, dir: 1 },
    Dw:  { axis: 'y', min: -2.5, max: 0.1, dir: 1 },
    F:   { axis: 'z', min: 0.9, max: 2.5, dir: -1 },
    Fw:  { axis: 'z', min: -0.1, max: 2.5, dir: -1 },
    F2:  { axis: 'z', min: 0.9, max: 2.5, dir: -1 },
    B:   { axis: 'z', min: -2.5, max: -0.9, dir: 1 },
    B2:  { axis: 'z', min: -2.5, max: -0.9, dir: 1 }
};

function animate4x4Move(move) {
    if (busy) return Promise.resolve(false);
    busy = true;

    const baseMove = move.replace(/[']/g, '');
    const def = moveDefs4x4[baseMove] || moveDefs4x4[baseMove.replace(/[2]/g, '')] || moveDefs4x4['R'];

    const rev = move.includes("'");
    const dbl = move.includes('2');
    const angle = def.dir * (rev ? -1 : 1) * (dbl ? Math.PI : Math.PI / 2);

    const layerCubies = cubies.filter(c => {
        const val = c.position[def.axis];
        return val >= def.min * spacing - 0.25 && val <= def.max * spacing + 0.25;
    });

    const pivot = new THREE.Group();
    cubeGroup.add(pivot);
    layerCubies.forEach(c => pivot.attach(c));

    const start = performance.now();
    const duration = dbl ? 280 : 200;

    return new Promise(resolve => {
        function step(now) {
            const progress = Math.min((now - start) / duration, 1);
            const ease = 1 - Math.pow(1 - progress, 3);
            pivot.rotation[def.axis] = angle * ease;

            if (progress < 1) {
                requestAnimationFrame(step);
            } else {
                pivot.rotation[def.axis] = angle;
                layerCubies.forEach(c => {
                    cubeGroup.attach(c);
                    c.position.set(
                        Math.round((c.position.x / spacing) * 2) / 2 * spacing,
                        Math.round((c.position.y / spacing) * 2) / 2 * spacing,
                        Math.round((c.position.z / spacing) * 2) / 2 * spacing
                    );
                });
                cubeGroup.remove(pivot);
                busy = false;
                resolve(true);
            }
        }
        requestAnimationFrame(step);
    });
}

function updateStepScreen() {
    const total = solutionMoves.length;
    const stepNumEl = document.getElementById('step-number');
    const stepMoveEl = document.getElementById('step-move');
    const stepTitleEl = document.getElementById('step-title');
    const stepDescEl = document.getElementById('step-description');
    const solCompleteEl = document.getElementById('solution-complete');
    const nextBtn = document.getElementById('next-step');
    const prevBtn = document.getElementById('previous-step');
    const progBar = document.getElementById('progress-bar');

    if (currentStep >= total) {
        if (stepNumEl) stepNumEl.textContent = 'COMPLETED';
        if (stepMoveEl) stepMoveEl.textContent = '✓';
        if (stepTitleEl) stepTitleEl.textContent = 'Guide Complete';
        if (stepDescEl) stepDescEl.textContent = 'Guide ke saare stages dekh liye. Yaad rahe: ye guide hai, automatic solver nahi — apne cube par ye algorithms stage ke hisaab se lagayein.';
        if (solCompleteEl) solCompleteEl.style.display = 'block';
        if (nextBtn) nextBtn.disabled = true;
        if (progBar) progBar.style.width = '100%';
        return;
    }

    const move = solutionMoves[currentStep];
    const guide = guideSteps[currentStep];
    if (stepNumEl) stepNumEl.textContent = `GUIDE STEP ${currentStep + 1} / ${total}`;
    if (stepMoveEl) stepMoveEl.textContent = move;
    if (stepTitleEl) stepTitleEl.textContent = guide ? guide.title : `${move} Turn`;
    if (stepDescEl) stepDescEl.textContent = guide ? guide.desc : 'Follow the 3D move on your physical 4x4 cube.';
    const solProgressEl = document.getElementById('solution-progress');
    if (solProgressEl) solProgressEl.textContent = 'Learning guide — automatic solver nahi hai';
    if (progBar) progBar.style.width = `${((currentStep) / total) * 100}%`;
    if (prevBtn) prevBtn.disabled = currentStep === 0;
    if (nextBtn) nextBtn.disabled = false;
    if (solCompleteEl) solCompleteEl.style.display = 'none';
}

const nextStepBtn = document.getElementById('next-step');
if (nextStepBtn) {
    nextStepBtn.addEventListener('click', async () => {
        if (busy || currentStep >= solutionMoves.length) return;
        await animate4x4Move(solutionMoves[currentStep]);
        currentStep++;
        updateStepScreen();
    });
}

const prevStepBtn = document.getElementById('previous-step');
if (prevStepBtn) {
    prevStepBtn.addEventListener('click', async () => {
        if (busy || currentStep <= 0) return;
        const m = solutionMoves[currentStep - 1];
        const inv = m.includes('2') ? m : (m.includes("'") ? m.replace("'", '') : m + "'");
        await animate4x4Move(inv);
        currentStep--;
        updateStepScreen();
    });
}

// View Rotation
window.rotateView = function(dir) {
    cubeGroup.rotation.y += dir === 'left' ? -0.5 : 0.5;
};
window.resetView = function() {
    cubeGroup.rotation.set(0, 0, 0);
    camera.position.set(6, 6, 8);
    controls.reset();
};

function render() {
    requestAnimationFrame(render);
    controls.update();
    renderer.render(scene, camera);
}
render();

// Drawer Controls
const menuToggleBtn = document.getElementById('menu-toggle-btn');
const menuCloseBtn = document.getElementById('menu-close-btn');
const navDrawer = document.getElementById('nav-drawer');
const navOverlay = document.getElementById('nav-overlay');

if (menuToggleBtn) menuToggleBtn.addEventListener('click', () => {
    navDrawer?.classList.add('open');
    navOverlay?.classList.add('active');
});
if (menuCloseBtn) menuCloseBtn.addEventListener('click', () => {
    navDrawer?.classList.remove('open');
    navOverlay?.classList.remove('active');
});
if (navOverlay) navOverlay.addEventListener('click', () => {
    navDrawer?.classList.remove('open');
    navOverlay?.classList.remove('active');
});

window.notifyComingSoon = function(name) {
    navDrawer?.classList.remove('open');
    navOverlay?.classList.remove('active');
    showResult('Upcoming Puzzle', `${name} is currently under development.`);
};
