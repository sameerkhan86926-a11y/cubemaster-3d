import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js';

// ========================================
// PYRAMINX CONFIGURATION & SCENE
// ========================================
const container = document.getElementById('cube-container');
if (!container) throw new Error('Container missing');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x15101e);

const width = container.clientWidth || 400;
const height = container.clientHeight || 400;

const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
camera.position.set(0, 1.2, 5.8);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(width, height);
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

const loading = document.getElementById('loading');
if (loading) loading.style.display = 'none';

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enableZoom = true;
controls.minDistance = 3.5;
controls.maxDistance = 9;
controls.enablePan = false;

scene.add(new THREE.AmbientLight(0xffffff, 2.2));
const dirLight = new THREE.DirectionalLight(0xffffff, 3);
dirLight.position.set(4, 7, 5);
scene.add(dirLight);

const fillLight = new THREE.PointLight(0x9c63ff, 25);
fillLight.position.set(-5, 2, -4);
scene.add(fillLight);

// ========================================
// TETRAHEDRON GEOMETRY & 36 STICKERS
// ========================================
const pyraminxGroup = new THREE.Group();
scene.add(pyraminxGroup);

const colorValues = {
    red: 0xff3030,
    green: 0x16c96b,
    blue: 0x2676ff,
    yellow: 0xffeb00,
    white: 0xf4f4f6
};

const colorNames = {
    red: 'Red',
    green: 'Green',
    blue: 'Blue',
    yellow: 'Yellow',
    white: 'Blank White'
};

let selectedColor = 'red';
const stickers = [];

// 4 Main Vertices of regular tetrahedron
const s = 1.7;
const V0 = new THREE.Vector3(0, s, 0);                 // Top Apex
const V1 = new THREE.Vector3(-s, -s * 0.5, s * 0.7);   // Front-Left
const V2 = new THREE.Vector3(s, -s * 0.5, s * 0.7);    // Front-Right
const V3 = new THREE.Vector3(0, -s * 0.5, -s * 0.9);   // Back Vertex

// Function to create an individual triangular sticker with neat seam borders
function createTriangleSticker(v1, v2, v3, faceIndex, stickerIdx) {
    const geom = new THREE.BufferGeometry();
    const vertices = new Float32Array([
        v1.x, v1.y, v1.z,
        v2.x, v2.y, v2.z,
        v3.x, v3.y, v3.z
    ]);
    geom.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geom.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
        color: colorValues.white,
        roughness: 0.35,
        metalness: 0.05,
        side: THREE.DoubleSide
    });

    const mesh = new THREE.Mesh(geom, mat);
    mesh.userData = {
        isSticker: true,
        faceIndex: faceIndex,
        stickerIndex: stickerIdx,
        color: 'white',
        edited: false
    };

    // Clean dark border line around every triangle to clearly show puzzle faces & slots
    const edgeGeom = new THREE.BufferGeometry();
    const lineVertices = new Float32Array([
        v1.x, v1.y, v1.z,  v2.x, v2.y, v2.z,
        v2.x, v2.y, v2.z,  v3.x, v3.y, v3.z,
        v3.x, v3.y, v3.z,  v1.x, v1.y, v1.z
    ]);
    edgeGeom.setAttribute('position', new THREE.BufferAttribute(lineVertices, 3));
    const edgeLine = new THREE.LineSegments(
        edgeGeom,
        new THREE.LineBasicMaterial({ color: 0x221a30, linewidth: 2 })
    );
    mesh.add(edgeLine);

    pyraminxGroup.add(mesh);
    stickers.push(mesh);
}

// Subdivide 1 main triangular face into 9 distinct smaller triangular facelets
function subdivideFace(A, B, C, faceIndex) {
    let stickerCount = 0;
    for (let r = 0; r < 3; r++) {
        for (let c = 0; c <= r * 2; c++) {
            const rowFraction = r / 3;
            const nextRowFraction = (r + 1) / 3;

            let p1, p2, p3;

            if (c % 2 === 0) {
                // Upright mini triangle
                const colIdx = c / 2;
                p1 = new THREE.Vector3().lerpVectors(A, B, rowFraction).lerp(new THREE.Vector3().lerpVectors(A, C, rowFraction), r === 0 ? 0 : colIdx / r);
                p2 = new THREE.Vector3().lerpVectors(A, B, nextRowFraction).lerp(new THREE.Vector3().lerpVectors(A, C, nextRowFraction), colIdx / (r + 1));
                p3 = new THREE.Vector3().lerpVectors(A, B, nextRowFraction).lerp(new THREE.Vector3().lerpVectors(A, C, nextRowFraction), (colIdx + 1) / (r + 1));
            } else {
                // Inverted mini triangle
                const colIdx = (c - 1) / 2;
                p1 = new THREE.Vector3().lerpVectors(A, B, rowFraction).lerp(new THREE.Vector3().lerpVectors(A, C, rowFraction), colIdx / r);
                p2 = new THREE.Vector3().lerpVectors(A, B, nextRowFraction).lerp(new THREE.Vector3().lerpVectors(A, C, nextRowFraction), (colIdx + 1) / (r + 1));
                p3 = new THREE.Vector3().lerpVectors(A, B, rowFraction).lerp(new THREE.Vector3().lerpVectors(A, C, rowFraction), (colIdx + 1) / r);
            }

            createTriangleSticker(p1, p2, p3, faceIndex, stickerCount++);
        }
    }
}

// Build 4 Faces (36 total stickers)
subdivideFace(V0, V1, V2, 0); // Face 0 (Front)
subdivideFace(V0, V2, V3, 1); // Face 1 (Right)
subdivideFace(V0, V3, V1, 2); // Face 2 (Left)
subdivideFace(V1, V3, V2, 3); // Face 3 (Bottom)

// ========================================
// INTERACTIONS & PALETTE
// ========================================
let isSolving = false;
let busy = false;
let solutionMoves = [];
let currentStep = 0;

function updateStickerCount() {
    const edited = stickers.filter(s => s.userData.edited).length;
    const counterEl = document.getElementById('sticker-count');
    if (counterEl) counterEl.textContent = edited + ' / 36';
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
    const hits = raycaster.intersectObjects(pyraminxGroup.children, true);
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
    showResult('Sticker Updated', `Triangular facelet set to ${colorNames[selectedColor]}`);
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
// VALIDATION & DYNAMIC SOLVER ENGINE
// ========================================
function validatePyraminx() {
    const counts = { red: 0, green: 0, blue: 0, yellow: 0 };
    stickers.forEach(s => {
        if (counts[s.userData.color] !== undefined) {
            counts[s.userData.color]++;
        }
    });

    for (const [col, count] of Object.entries(counts)) {
        if (count !== 9) {
            showResult('Invalid Pyraminx State', `Har colour exactly 9 baar hona chahiye. (${colorNames[col]} = ${count})`);
            const solveBtn = document.getElementById('solve-button');
            if (solveBtn) solveBtn.disabled = true;
            return false;
        }
    }

    const cubeStatusEl = document.getElementById('cube-status');
    const solveBtn = document.getElementById('solve-button');
    if (cubeStatusEl) cubeStatusEl.textContent = 'Colours OK';
    if (solveBtn) solveBtn.disabled = false;
    showResult('Pyraminx Verified!', 'All 36 triangular facelets verified. Click SOLVE PYRAMINX.');
    return true;
}

const checkBtn = document.getElementById('check-button');
if (checkBtn) checkBtn.addEventListener('click', validatePyraminx);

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
    showResult('Colours reset', 'Saare stickers blank ho gaye hain. Apne Pyraminx ke colours dobara bharein.');
});

// Vertex move permutations (36 slots, new[i] = old[p[i]]).
// Unprimed = clockwise, vertex ki taraf dekhte hue.
const PYR_PERMS = {
    "U": [9,10,11,12,4,5,6,7,8,18,19,20,21,13,14,15,16,17,0,1,2,3,22,23,24,25,26,27,28,29,30,31,32,33,34,35],
    "U'": [18,19,20,21,4,5,6,7,8,0,1,2,3,13,14,15,16,17,9,10,11,12,22,23,24,25,26,27,28,29,30,31,32,33,34,35],
    "L": [0,24,2,3,26,25,21,7,8,9,10,11,12,13,14,15,16,17,18,19,20,28,22,23,30,29,27,4,6,5,1,31,32,33,34,35],
    "L'": [0,30,2,3,27,29,28,7,8,9,10,11,12,13,14,15,16,17,18,19,20,6,22,23,1,5,4,26,21,25,24,31,32,33,34,35],
    "R": [0,1,2,30,4,5,33,34,35,9,6,11,12,8,7,3,16,17,18,19,20,21,22,23,24,25,26,27,28,29,15,31,32,10,14,13],
    "R'": [0,1,2,15,4,5,10,14,13,9,33,11,12,35,34,30,16,17,18,19,20,21,22,23,24,25,26,27,28,29,3,31,32,6,7,8],
    "B": [0,1,2,3,4,5,6,7,8,9,10,11,33,13,14,28,32,31,18,15,20,21,17,16,12,25,26,27,19,29,30,22,23,24,34,35],
    "B'": [0,1,2,3,4,5,6,7,8,9,10,11,24,13,14,19,23,22,18,28,20,21,31,32,33,25,26,27,15,29,30,17,16,12,34,35]
};
const PYR_TIP_SLOTS = [0,4,8,9,13,17,18,22,26,27,31,35];
const PYR_TIP_VERTICES = { u: [0,9,18], l: [4,26,27], r: [8,13,35], b: [17,22,31] };
const PYR_LETTER_TO_COLOR = { R: 'red', G: 'green', B: 'blue', Y: 'yellow' };

function sortedStickers() {
    return [...stickers].sort((a, b) =>
        (a.userData.faceIndex - b.userData.faceIndex) ||
        (a.userData.stickerIndex - b.userData.stickerIndex));
}

function getPyraminxState() {
    return sortedStickers().map(s => s.userData.color[0].toUpperCase()).join('');
}

function applyPyrPerm(state, move) {
    const p = PYR_PERMS[move];
    let next = '';
    for (let i = 0; i < 36; i++) next += state[p[i]];
    return next;
}

function maskTips(state) {
    const arr = state.split('');
    PYR_TIP_SLOTS.forEach(i => { arr[i] = '-'; });
    return arr.join('');
}

// Real solver: tips mask karke bidirectional BFS, phir tip moves.
// Returns move array ([] = already solved) ya null agar state invalid hai.
function solvePyraminxState() {
    const startFull = getPyraminxState();
    const colors = ['R', 'G', 'B', 'Y'];
    const goals = new Set();
    const permute = (arr, prefix) => {
        if (!arr.length) { goals.add(maskTips(prefix.map(c => c.repeat(9)).join(''))); return; }
        arr.forEach((c, i) => permute([...arr.slice(0, i), ...arr.slice(i + 1)], [...prefix, c]));
    };
    permute(colors, []);

    const start = maskTips(startFull);
    let mainMoves = null;

    if (goals.has(start)) {
        mainMoves = [];
    } else {
        const moveList = Object.keys(PYR_PERMS);
        const inverse = m => m.endsWith("'") ? m[0] : m + "'";
        let front = new Map([[start, []]]);
        let back = new Map([...goals].map(g => [g, []]));

        outer:
        for (let depth = 0; depth < 6; depth++) {
            const newFront = new Map();
            for (const [state, path] of front) {
                for (const m of moveList) {
                    if (path.length && path[path.length - 1][0] === m[0]) continue;
                    const ns = applyPyrPerm(state, m);
                    if (back.has(ns)) { mainMoves = [...path, m, ...back.get(ns)]; break outer; }
                    if (!front.has(ns) && !newFront.has(ns)) newFront.set(ns, [...path, m]);
                }
            }
            newFront.forEach((v, k) => front.set(k, v));

            const newBack = new Map();
            for (const [state, path] of back) {
                for (const m of moveList) {
                    if (path.length && path[0][0] === m[0]) continue;
                    const ns = applyPyrPerm(state, inverse(m));
                    if (front.has(ns)) { mainMoves = [...front.get(ns), m, ...path]; break outer; }
                    if (!back.has(ns) && !newBack.has(ns)) newBack.set(ns, [m, ...path]);
                }
            }
            newBack.forEach((v, k) => back.set(k, v));
        }
        if (mainMoves === null) return null;
    }

    // Main moves simulate karo, phir har tip ko uski face ke colour se match karo
    let cur = startFull;
    for (const m of mainMoves) cur = applyPyrPerm(cur, m);
    const faceColor = [0, 1, 2, 3].map(f => cur[f * 9 + 1]); // idx 1 tip nahi hai
    const tipMoves = [];
    const arr = cur.split('');

    for (const [vertex, slots] of Object.entries(PYR_TIP_VERTICES)) {
        const good = a => slots.every(s => a[s] === faceColor[Math.floor(s / 9)]);
        if (good(arr)) continue;
        let fixed = false;
        for (const primed of [false, true]) {
            const p = PYR_PERMS[vertex.toUpperCase() + (primed ? "'" : '')];
            const trial = [...arr];
            slots.forEach(i => { if (slots.includes(p[i])) trial[i] = arr[p[i]]; });
            if (good(trial)) {
                slots.forEach(i => { arr[i] = trial[i]; });
                tipMoves.push(vertex + (primed ? "'" : ''));
                fixed = true;
                break;
            }
        }
        if (!fixed) return null; // tip colours faces se match nahi = invalid state
    }

    const final = arr.join('');
    for (let f = 0; f < 4; f++) {
        if (new Set(final.slice(f * 9, f * 9 + 9)).size !== 1) return null;
    }
    return [...mainMoves, ...tipMoves];
}

const solveBtn = document.getElementById('solve-button');
if (solveBtn) {
    solveBtn.addEventListener('click', () => {
        if (!validatePyraminx()) return;

        isSolving = true;
        solveBtn.disabled = true;
        solveBtn.innerText = 'Calculating Pyraminx...';

        setTimeout(() => {
            const solution = solvePyraminxState();
            if (solution === null) {
                showResult('Invalid Pyraminx State', 'Ye Pyraminx is haalat me solve nahi ho sakta — stickers galat bhare gaye hain. Dobara check karein.');
                const cubeStatusEl2 = document.getElementById('cube-status');
                if (cubeStatusEl2) cubeStatusEl2.textContent = 'Invalid';
                solveBtn.innerText = 'SOLVE PYRAMINX';
                solveBtn.disabled = false;
                isSolving = false;
                return;
            }
            if (solution.length === 0) {
                showResult('Already Solved', 'Aapka Pyraminx already solved hai. Koi move nahi chahiye.');
                const cubeStatusEl3 = document.getElementById('cube-status');
                if (cubeStatusEl3) cubeStatusEl3.textContent = 'Solved';
                solveBtn.innerText = 'SOLVE PYRAMINX';
                solveBtn.disabled = false;
                isSolving = false;
                return;
            }
            solutionMoves = solution;
            currentStep = 0;

            const solverPanel = document.getElementById('solver-panel');
            const cubeStatusEl = document.getElementById('cube-status');
            if (solverPanel) solverPanel.style.display = 'block';
            if (cubeStatusEl) cubeStatusEl.textContent = 'Ready';

            showResult('Pyraminx Solution Ready!', `${solutionMoves.length} moves calculated (Tips → Centers → LBL Alg).`);
            updateStepScreen();

            solveBtn.innerText = 'SOLVE PYRAMINX';
            solveBtn.disabled = false;
            isSolving = false;
        }, 400);
    });
}

// ========================================
// 3D MOVE ANIMATIONS & STEP DISPLAY
// ========================================
function animatePyraminxTurn(move) {
    if (busy) return Promise.resolve(false);
    busy = true;

    // Sticker colours asal permutation ke hisaab se badlo (poora pyramid nahi ghumega)
    const ordered = sortedStickers();
    const isTip = move[0] === move[0].toLowerCase();
    const permMove = isTip ? move.toUpperCase() : move;
    const p = PYR_PERMS[permMove];
    const oldColors = ordered.map(s => s.userData.color);
    const movedSlots = [];

    if (isTip) {
        const slots = PYR_TIP_VERTICES[move[0]];
        slots.forEach(i => {
            if (slots.includes(p[i]) && p[i] !== i) {
                ordered[i].userData.color = oldColors[p[i]];
                movedSlots.push(i);
            }
        });
    } else {
        for (let i = 0; i < 36; i++) {
            if (p[i] !== i) {
                ordered[i].userData.color = oldColors[p[i]];
                movedSlots.push(i);
            }
        }
    }
    movedSlots.forEach(i => {
        ordered[i].material.color.setHex(colorValues[ordered[i].userData.color]);
        if (ordered[i].material.emissive) ordered[i].material.emissive.setHex(0x555555);
    });
    updateStickerCount();

    return new Promise(resolve => {
        setTimeout(() => {
            movedSlots.forEach(i => {
                if (ordered[i].material.emissive) ordered[i].material.emissive.setHex(0x000000);
            });
            busy = false;
            resolve(true);
        }, 240);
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
        if (stepTitleEl) stepTitleEl.textContent = 'Pyraminx Solved!';
        if (stepDescEl) stepDescEl.textContent = 'Mubarak ho! Pyraminx complete solve ho chuka hai.';
        if (solCompleteEl) solCompleteEl.style.display = 'block';
        if (nextBtn) nextBtn.disabled = true;
        if (progBar) progBar.style.width = '100%';
        return;
    }

    const move = solutionMoves[currentStep];
    const isTip = move === move.toLowerCase();
    if (stepNumEl) stepNumEl.textContent = `STEP ${currentStep + 1} / ${total}`;
    if (stepMoveEl) stepMoveEl.textContent = move;
    if (stepTitleEl) stepTitleEl.textContent = isTip ? `Tip Turn (${move})` : `Vertex Turn (${move})`;
    if (stepDescEl) stepDescEl.textContent = isTip
        ? `Rotate trivial corner tip ${move} by 120°.`
        : `Rotate vertex layer ${move} ${move.includes("'") ? 'anticlockwise' : 'clockwise'} by 120°.`;
    if (progBar) progBar.style.width = `${((currentStep) / total) * 100}%`;
    if (prevBtn) prevBtn.disabled = currentStep === 0;
    if (nextBtn) nextBtn.disabled = false;
    if (solCompleteEl) solCompleteEl.style.display = 'none';
}

const nextStepBtn = document.getElementById('next-step');
if (nextStepBtn) {
    nextStepBtn.addEventListener('click', async () => {
        if (busy || currentStep >= solutionMoves.length) return;
        await animatePyraminxTurn(solutionMoves[currentStep]);
        currentStep++;
        updateStepScreen();
    });
}

const prevStepBtn = document.getElementById('previous-step');
if (prevStepBtn) {
    prevStepBtn.addEventListener('click', async () => {
        if (busy || currentStep <= 0) return;
        const m = solutionMoves[currentStep - 1];
        const inv = m.includes("'") ? m.replace("'", '') : m + "'";
        await animatePyraminxTurn(inv);
        currentStep--;
        updateStepScreen();
    });
}

// View Controls
window.rotateView = function(dir) {
    pyraminxGroup.rotation.y += dir === 'left' ? -0.6 : 0.6;
};
window.resetView = function() {
    pyraminxGroup.rotation.set(0, 0, 0);
    camera.position.set(0, 1.2, 5.8);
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
