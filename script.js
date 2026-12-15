<<<<<<< HEAD

// ================================================
// NEON LABYRINTH - VERSION 5.0
// MULTILEVEL CAMPAIGN AND RANDOM MAZE GENERATION
// ================================================

const $ = id => document.getElementById(id);

const CELL = 3;
const SPEED = 4;
const RADIUS = 0.3;


// ================================================
// CAMPAIGN CONFIGURATION
// ================================================

const LEVELS = [
    {
        name: "The Awakening",
        size: 11,
        keys: 3,
        time: 180
    },
    {
        name: "The Unknown",
        size: 15,
        keys: 4,
        time: 240
    },
    {
        name: "The Lost Sector",
        size: 19,
        keys: 5,
        time: 300
    },
    {
        name: "The Final Escape",
        size: 23,
        keys: 6,
        time: 360
    }
];

const MODES = {
    easy: 60,
    medium: 0,
    hard: -60
};


// ================================================
// GAME VARIABLES
// ================================================

let T;
let player;
let camera;
let ctx;
let world;

let mazeMap = [];
let gameKeys = [];
let bonuses = [];

let startCell;
let exitCell;

let portal;
let portalCore;
let portalMaterial;
let portalLight;

let portalRings = [];
let materials = {};
let runMaterials = [];

let currentLevel = 0;
let unlockedLevel = 0;

let state = "menu";
let mode = "medium";

let collected = 0;
let requiredKeys = 3;

let initialTime = 180;
let remaining = 180000;
let deadline = 0;

let bonusMs = 0;
let hintUntil = 0;

let previousFrame = 0;
let toastTimer;
let ready = false;
let nearExit = false;

const pressed = new Set();


// ================================================
// LOCAL STORAGE
// ================================================

function readStorage(key, fallback = 0) {

    try {

        const value = localStorage.getItem(key);

        return value === null
            ? fallback
            : Number(value) || 0;

    } catch {

        return fallback;

    }

}


function saveStorage(key, value) {

    try {

        localStorage.setItem(key, value);

    } catch (error) {

        console.warn("Storage unavailable.");

    }

}


// ================================================
// INITIALIZATION
// ================================================

document.addEventListener("DOMContentLoaded", () => {

    if (!window.AFRAME) {

        $("loadingStatus").textContent =
            "A-Frame failed to load. Check internet.";

        return;

    }

    T = AFRAME.THREE;

    const scene = $("gameScene");

    const loadingTimeout = setTimeout(() => {

        if (!ready) {

            $("loadingStatus").textContent =
                "Loading delayed. Check F12 Console.";

        }

    }, 15000);


    function initialize() {

        if (ready) return;

        try {

            player = $("player");
            camera = $("camera");

            ctx = $("miniMap").getContext("2d");

            unlockedLevel = Math.max(
                0,
                Math.min(
                    LEVELS.length - 1,
                    Math.floor(
                        readStorage("neon-campaign-level")
                    )
                )
            );

            createMaterials();

            createCampaignUI();

            enhanceLighting();

            bindControls();

            updateLevelOptions();

            updateBest();

            buildLevel(0);

            resetPlayer();

            ready = true;

            clearTimeout(loadingTimeout);

            $("startButton").disabled = false;

            $("startButton").textContent =
                "LAUNCH MISSION →";

            $("loadingStatus").textContent =
                "● CAMPAIGN ONLINE — READY TO PLAY";

            $("loadingStatus").style.color =
                "#4ade80";

            requestAnimationFrame(gameLoop);

        } catch (error) {

            console.error(error);

            $("loadingStatus").textContent =
                "Initialization failed: " + error.message;

            $("loadingStatus").style.color =
                "#fb7185";

        }

    }


    if (scene.hasLoaded) {

        initialize();

    } else {

        scene.addEventListener(
            "loaded",
            initialize,
            { once: true }
        );

    }

});


// ================================================
// RANDOM ARRAY SHUFFLE
// ================================================

function shuffle(array) {

    for (let i = array.length - 1; i > 0; i--) {

        const j = Math.floor(
            Math.random() * (i + 1)
        );

        [array[i], array[j]] =
            [array[j], array[i]];

    }

    return array;

}


// ================================================
// RANDOM MAZE USING DFS
// ================================================

function generateRandomMaze(size, keyCount) {

    const map = Array.from(
        { length: size },
        () => Array(size).fill(1)
    );

    const start = [size - 2, 1];

    const stack = [start];

    map[start[0]][start[1]] = 0;

    const directions = [
        [2, 0],
        [-2, 0],
        [0, 2],
        [0, -2]
    ];


    // DFS maze generation

    while (stack.length > 0) {

        const [row, col] =
            stack[stack.length - 1];

        const options = shuffle(
            directions.slice()
        ).filter(([dr, dc]) => {

            const nr = row + dr;
            const nc = col + dc;

            return (
                nr > 0 &&
                nc > 0 &&
                nr < size - 1 &&
                nc < size - 1 &&
                map[nr][nc] === 1
            );

        });


        if (options.length === 0) {

            stack.pop();

            continue;

        }


        const [dr, dc] = options[0];

        map[row + dr / 2][col + dc / 2] = 0;

        map[row + dr][col + dc] = 0;

        stack.push([
            row + dr,
            col + dc
        ]);

    }


    // BFS to find all reachable cells

    const queue = [start];

    const distances = new Map();

    distances.set(start.join(","), 0);

    const steps = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
    ];


    for (let i = 0; i < queue.length; i++) {

        const [row, col] = queue[i];

        const distance =
            distances.get(queue[i].join(","));

        steps.forEach(([dr, dc]) => {

            const next = [
                row + dr,
                col + dc
            ];

            const id = next.join(",");

            if (
                map[next[0]]?.[next[1]] === 0 &&
                !distances.has(id)
            ) {

                distances.set(id, distance + 1);

                queue.push(next);

            }

        });

    }


    // Place exit at a farthest reachable cell

    const exit = queue[queue.length - 1];


    // Select unique collectible positions

    const candidates = shuffle(
        queue.filter(cell =>

            cell !== start &&
            cell !== exit &&
            distances.get(cell.join(",")) >= 3

        )
    );


    const keyCells =
        candidates.slice(0, keyCount);

    const bonusCells =
        candidates.slice(keyCount, keyCount + 2);


    return {

        map,

        start,

        exit,

        keys: keyCells,

        bonuses: bonusCells

    };

}


// ================================================
// CREATE CAMPAIGN INTERFACE
// ================================================

function createCampaignUI() {

    const version = document.querySelector(".version");

    if (version) {
        version.textContent = "VERSION 5.0";
    }


    const style = document.createElement("style");

    style.textContent = `
        #campaignPanel {
            margin-bottom: 20px;
        }

        #campaignTitle {
            color: #67e8f9;
            font-size: 11px;
            letter-spacing: 2px;
            margin-bottom: 9px;
        }

        #levelSelect {
            width: 100%;
            background: #152239;
            color: #e2e8f0;
            border: 1px solid #426183;
            border-radius: 10px;
            padding: 12px;
            font-size: 13px;
            outline-color: #67e8f9;
        }

        #levelDetails {
            font-size: 11px;
            color: #94a3b8;
            margin-top: 8px;
            line-height: 1.6;
        }

        #campaignProgress {
            color: #4ade80;
            font-size: 11px;
            margin-top: 6px;
        }

        #levelHUD {
            color: #67e8f9;
            font-size: 11px;
            margin-bottom: 8px;
        }

        #bonusHUD {
            color: #c4b5fd;
            font-size: 11px;
            margin-top: 12px;
            line-height: 1.7;
        }

        #nextLevelButton {
            background: linear-gradient(
                110deg, #4ade80, #67e8f9
            );
            color: #071321;
            border: none;
        }

        .menu-content {
            padding-top: 25px;
            padding-bottom: 25px;
        }
    `;

    document.head.appendChild(style);


    // Level selector

    const panel = document.createElement("div");

    panel.id = "campaignPanel";

    panel.innerHTML = `
        <h3 id="campaignTitle">
            CAMPAIGN / SELECT LEVEL
        </h3>

        <select id="levelSelect"></select>

        <p id="levelDetails"></p>

        <p id="campaignProgress"></p>
    `;

    const difficulty =
        document.querySelector(".difficulty");

    difficulty.parentNode.insertBefore(
        panel,
        difficulty.previousElementSibling || difficulty
    );


    // Level name on dashboard

    const levelHUD = document.createElement("p");

    levelHUD.id = "levelHUD";

    $("modeLabel").insertAdjacentElement(
        "beforebegin",
        levelHUD
    );


    // Bonus information

    const bonusHUD = document.createElement("p");

    bonusHUD.id = "bonusHUD";

    $("objective").insertAdjacentElement(
        "afterend",
        bonusHUD
    );


    // Next Level button

    const next = document.createElement("button");

    next.id = "nextLevelButton";

    next.textContent = "NEXT LEVEL →";

    next.className = "hidden";

    $("playAgainButton").insertAdjacentElement(
        "beforebegin",
        next
    );


    $("levelSelect").addEventListener(
        "change",
        updateBest
    );

}


// ================================================
// UPDATE CAMPAIGN LEVEL OPTIONS
// ================================================

function updateLevelOptions() {

    const select = $("levelSelect");

    const oldValue = Number(select.value) || 0;

    select.innerHTML = "";


    LEVELS.forEach((level, index) => {

        const option = document.createElement("option");

        option.value = index;

        option.disabled = index > unlockedLevel;

        option.textContent =

            `${index > unlockedLevel ? "🔒" : "●"} ` +
            `LEVEL ${index + 1} — ${level.name}`;

        select.appendChild(option);

    });


    select.value = Math.min(
        oldValue,
        unlockedLevel
    );


    $("campaignProgress").textContent =

        `${unlockedLevel + 1} / ${LEVELS.length} levels unlocked`;

}


// ================================================
// GENERATE TEXTURES
// ================================================

function createTexture(type) {

    const canvas = document.createElement("canvas");

    canvas.width = 512;

    canvas.height = 512;

    const c = canvas.getContext("2d");


    const gradient = c.createLinearGradient(
        0, 0, 512, 512
    );

    gradient.addColorStop(0, "#53677d");

    gradient.addColorStop(1, "#162334");

    c.fillStyle = gradient;

    c.fillRect(0, 0, 512, 512);


    c.strokeStyle = "#101827";

    c.lineWidth = 18;

    c.strokeRect(9, 9, 494, 494);


    c.strokeStyle = "#71859a";

    c.lineWidth = 3;

    c.strokeRect(27, 27, 458, 458);


    if (type === "wall") {

        c.fillStyle = "#1a293b";

        c.fillRect(65, 80, 382, 350);

        c.strokeStyle = "#52677e";

        c.lineWidth = 5;

        c.strokeRect(65, 80, 382, 350);


        for (let y = 110; y < 420; y += 28) {

            c.fillStyle = "#40546a";

            c.fillRect(85, y, 342, 5);

        }


        c.fillStyle = "#22d3ee";

        c.fillRect(85, 450, 100, 6);

        c.fillRect(327, 450, 100, 6);

    } else {

        c.strokeStyle = "#1b293b";

        c.lineWidth = 3;


        for (let i = 64; i < 512; i += 64) {

            c.beginPath();

            c.moveTo(i, 35);

            c.lineTo(i, 477);

            c.stroke();


            c.beginPath();

            c.moveTo(35, i);

            c.lineTo(477, i);

            c.stroke();

        }


        c.fillStyle = "#38bdf8";

        c.fillRect(35, 35, 75, 7);

        c.fillRect(35, 35, 7, 75);

        c.fillRect(402, 470, 75, 7);

        c.fillRect(470, 402, 7, 75);

    }


    const texture = new T.CanvasTexture(canvas);

    if (T.sRGBEncoding !== undefined) {

        texture.encoding = T.sRGBEncoding;

    }

    texture.anisotropy = 4;

    return texture;

}


// ================================================
// SHARED 3D MATERIALS
// ================================================

function createMaterials() {

    materials.wall = new T.MeshStandardMaterial({

        map: createTexture("wall"),

        metalness: 0.3,

        roughness: 0.6

    });


    materials.floor = new T.MeshStandardMaterial({

        map: createTexture("floor"),

        metalness: 0.2,

        roughness: 0.7

    });


    materials.ceiling = new T.MeshStandardMaterial({

        color: 0x19283c,

        roughness: 0.7

    });


    materials.dark = new T.MeshStandardMaterial({

        color: 0x101827,

        metalness: 0.3,

        roughness: 0.6

    });


    materials.cyan = new T.MeshBasicMaterial({

        color: 0x22d3ee

    });


    materials.purple = new T.MeshBasicMaterial({

        color: 0x818cf8

    });


    materials.gold = new T.MeshStandardMaterial({

        color: 0xffd54a,

        emissive: 0xb8860b,

        emissiveIntensity: 0.8,

        metalness: 0.5,

        roughness: 0.3

    });


    materials.goldGlow = new T.MeshBasicMaterial({

        color: 0xffd700

    });


    materials.timeBonus = new T.MeshStandardMaterial({

        color: 0x38bdf8,

        emissive: 0x0284c7,

        emissiveIntensity: 0.9

    });


    materials.hintBonus = new T.MeshStandardMaterial({

        color: 0xc084fc,

        emissive: 0x9333ea,

        emissiveIntensity: 0.9

    });

}


// ================================================
// CREATE 3D OBJECTS
// ================================================

function mesh(geometry, material, x, y, z, parent) {

    const object = new T.Mesh(
        geometry,
        material
    );

    object.position.set(x, y, z);

    parent.add(object);

    return object;

}


function box(w, h, d, material, x, y, z, parent) {

    return mesh(

        new T.BoxGeometry(w, h, d),

        material,

        x, y, z,

        parent

    );

}


// ================================================
// INSTANCED MESH FOR OPTIMIZED RENDERING
// ================================================

function batchBoxes(w, h, d, material, positions) {

    if (!positions.length) return;

    const geometry = new T.BoxGeometry(w, h, d);

    const instance = new T.InstancedMesh(

        geometry,

        material,

        positions.length

    );

    const matrix = new T.Matrix4();


    positions.forEach(([x, y, z], index) => {

        matrix.makeTranslation(x, y, z);

        instance.setMatrixAt(index, matrix);

    });


    instance.instanceMatrix.needsUpdate = true;

    instance.frustumCulled = false;

    world.add(instance);

}


// ================================================
// CLEAR PREVIOUS LEVEL
// ================================================

function clearWorld() {

    if (!world) return;


    const geometries = new Set();


    world.traverse(object => {

        if (object.geometry) {

            geometries.add(object.geometry);

        }

        if (object.isInstancedMesh && object.dispose) {

            object.dispose();

        }

    });


    geometries.forEach(geometry => geometry.dispose());


    runMaterials.forEach(material => material.dispose());

    runMaterials = [];


    $("maze").removeObject3D("environment");

    world = null;

}


// ================================================
// BUILD SELECTED LEVEL
// ================================================

function buildLevel(index) {

    clearWorld();

    currentLevel = index;

    const level = LEVELS[index];

    requiredKeys = level.keys;


    const generated = generateRandomMaze(

        level.size,

        level.keys

    );


    mazeMap = generated.map;

    startCell = generated.start;

    exitCell = generated.exit;


    gameKeys = [];

    bonuses = [];

    portalRings = [];


    world = new T.Group();

    $("maze").setObject3D("environment", world);


    generateMaze();

    generateKeys(generated.keys);

    generateBonuses(generated.bonuses);

    generatePortal();

}


// ================================================
// GENERATE OPTIMIZED SCI-FI MAZE
// ================================================

function generateMaze() {

    const walls = [];

    const floors = [];

    const ceilings = [];

    const ceilingLights = [];

    const upperX = [];

    const upperZ = [];

    const lowerX = [];

    const lowerZ = [];


    mazeMap.forEach((line, row) => {

        line.forEach((cell, col) => {

            const x = col * CELL;

            const z = row * CELL;


            if (cell === 1) {

                walls.push([x, 1.5, z]);


                const sides = [
                    [0, -1],
                    [0, 1],
                    [-1, 0],
                    [1, 0]
                ];


                sides.forEach(([dx, dz]) => {

                    if (
                        mazeMap[row + dz]?.[col + dx] !== 0
                    ) return;


                    const px = x + dx * 1.52;

                    const pz = z + dz * 1.52;


                    if (dx) {

                        upperX.push([px, 2.72, pz]);

                        lowerX.push([px, 0.16, pz]);

                    } else {

                        upperZ.push([px, 2.72, pz]);

                        lowerZ.push([px, 0.16, pz]);

                    }

                });

            } else {

                floors.push([x, 0.025, z]);

                ceilings.push([x, 3.08, z]);

                ceilingLights.push([x, 2.9, z]);

            }

        });

    });


    batchBoxes(

        3, 3, 3,

        materials.wall,

        walls

    );


    batchBoxes(

        3, 0.04, 3,

        materials.floor,

        floors

    );


    batchBoxes(

        3, 0.12, 3,

        materials.ceiling,

        ceilings

    );


    batchBoxes(

        1.3, 0.035, 0.13,

        materials.cyan,

        ceilingLights

    );


    batchBoxes(

        0.05, 0.065, 2.8,

        materials.cyan,

        upperX

    );


    batchBoxes(

        2.8, 0.065, 0.05,

        materials.cyan,

        upperZ

    );


    batchBoxes(

        0.05, 0.055, 2.8,

        materials.purple,

        lowerX

    );


    batchBoxes(

        2.8, 0.055, 0.05,

        materials.purple,

        lowerZ

    );

}


// ================================================
// ENHANCE LIGHTING
// ================================================

function enhanceLighting() {

    const ambient = document.querySelector(
        'a-light[type="ambient"]'
    );

    if (ambient) {

        ambient.setAttribute("intensity", 0.85);

    }


    const light = new T.PointLight(

        0x7dd3fc,

        0.8,

        8,

        2

    );


    light.position.set(0, 2.2, 0);

    player.object3D.add(light);

}


// ================================================
// GENERATE GOLDEN KEYS
// ================================================

function generateKeys(cells) {

    const particleGeometry =
        new T.SphereGeometry(0.035, 6, 6);


    cells.forEach(([row, col], index) => {

        const x = col * CELL;

        const z = row * CELL;


        const holder = new T.Group();

        holder.position.set(x, 0, z);

        world.add(holder);


        const key = new T.Group();

        key.position.y = 1.4;

        holder.add(key);


        mesh(

            new T.TorusGeometry(
                0.24, 0.065, 12, 32
            ),

            materials.gold,

            0, 0.32, 0,

            key

        );


        box(

            0.13, 0.65, 0.13,

            materials.gold,

            0, -0.1, 0,

            key

        );


        box(

            0.3, 0.12, 0.13,

            materials.gold,

            0.14, -0.24, 0,

            key

        );


        box(

            0.23, 0.1, 0.13,

            materials.gold,

            0.1, -0.4, 0,

            key

        );


        mesh(

            new T.CylinderGeometry(
                0.65, 0.72, 0.15, 24
            ),

            materials.dark,

            0, 0.08, 0,

            holder

        );


        const ring = mesh(

            new T.TorusGeometry(
                0.55, 0.025, 8, 32
            ),

            materials.goldGlow,

            0, 0.17, 0,

            holder

        );

        ring.rotation.x = -Math.PI / 2;


        const particles = [];


        for (let i = 0; i < 12; i++) {

            particles.push(

                mesh(

                    particleGeometry,

                    materials.goldGlow,

                    0, 0, 0,

                    holder

                )

            );

        }


        gameKeys.push({

            x,

            z,

            holder,

            key,

            particles,

            phase: index * 2,

            collected: false

        });

    });

}


// ================================================
// GENERATE BONUS COLLECTIBLES
// ================================================

function generateBonuses(cells) {

    cells.forEach(([row, col], index) => {

        const x = col * CELL;

        const z = row * CELL;


        const type = index === 0

            ? "time"

            : "hint";


        const holder = new T.Group();

        holder.position.set(x, 0, z);

        world.add(holder);


        const material = type === "time"

            ? materials.timeBonus

            : materials.hintBonus;


        const crystal = mesh(

            new T.OctahedronGeometry(0.45),

            material,

            0, 1.4, 0,

            holder

        );


        mesh(

            new T.CylinderGeometry(
                0.55, 0.6, 0.12, 24
            ),

            materials.dark,

            0, 0.08, 0,

            holder

        );


        const ring = mesh(

            new T.TorusGeometry(
                0.48, 0.035, 8, 32
            ),

            material,

            0, 0.17, 0,

            holder

        );

        ring.rotation.x = -Math.PI / 2;


        bonuses.push({

            x,

            z,

            type,

            holder,

            crystal,

            collected: false

        });

    });

}


// ================================================
// GENERATE EXIT PORTAL
// ================================================

function generatePortal() {

    portal = new T.Group();

    portal.position.set(

        exitCell[1] * CELL,

        0,

        exitCell[0] * CELL

    );

    world.add(portal);


    portalMaterial = new T.MeshStandardMaterial({

        color: 0xff3366,

        emissive: 0xff1744,

        emissiveIntensity: 1,

        roughness: 0.35

    });

    runMaterials.push(portalMaterial);


    mesh(

        new T.CylinderGeometry(
            1.15, 1.25, 0.2, 32
        ),

        materials.dark,

        0, 0.1, 0,

        portal

    );


    [1.02, 0.85, 0.95].forEach(radius => {

        const ring = mesh(

            new T.TorusGeometry(
                radius, 0.055, 12, 48
            ),

            portalMaterial,

            0, 1.48, 0,

            portal

        );

        portalRings.push(ring);

    });


    const coreMaterial = new T.MeshBasicMaterial({

        color: 0xff3366,

        transparent: true,

        opacity: 0.2,

        depthWrite: false

    });

    runMaterials.push(coreMaterial);


    portalCore = mesh(

        new T.SphereGeometry(0.79, 24, 24),

        coreMaterial,

        0, 1.48, 0,

        portal

    );


    portalLight = new T.PointLight(

        0xff3366,

        1.2,

        7,

        2

    );

    portalLight.position.set(0, 1.5, 0);

    portal.add(portalLight);

}


// ================================================
// PORTAL LOCK AND UNLOCK
// ================================================

function setPortal(unlocked) {

    const color = unlocked

        ? 0x00ff88

        : 0xff3366;


    portalMaterial.color.setHex(color);

    portalMaterial.emissive.setHex(color);

    portalCore.material.color.setHex(color);

    portalLight.color.setHex(color);

}


// ================================================
// ANIMATE ENVIRONMENT
// ================================================

function animateEnvironment(now) {

    const t = now / 1000;


    gameKeys.forEach(item => {

        if (item.collected) return;

        item.key.rotation.y = t * 1.5;

        item.key.position.y =

            1.45 + Math.sin(
                t * 2 + item.phase
            ) * 0.15;


        item.particles.forEach((particle, index) => {

            const angle =

                t * 0.8 +

                index * Math.PI * 2 /
                item.particles.length;


            particle.position.set(

                Math.cos(angle) * 0.48,

                1.4 + Math.sin(t * 1.5 + index) * 0.4,

                Math.sin(angle) * 0.48

            );

        });

    });


    bonuses.forEach(item => {

        if (item.collected) return;

        item.crystal.rotation.y = t * 1.8;

        item.crystal.rotation.x = t * 0.5;

        item.crystal.position.y =

            1.4 + Math.sin(t * 2) * 0.2;

    });


    portalRings[0].rotation.y = t * 0.2;

    portalRings[1].rotation.x = t * 0.4;

    portalRings[2].rotation.y = t * 0.6;


    portalCore.scale.setScalar(

        0.95 + Math.sin(t * 1.5) * 0.05

    );

}


// ================================================
// SOUND INTEGRATION
// USE EXISTING audio.js
// ================================================

function sound(type) {

    if (typeof window.playSound === "function") {

        window.playSound(type);

    }

}


// ================================================
// CONTROLS
// ================================================

function bindControls() {

    const movement = [

        "KeyW", "KeyA", "KeyS", "KeyD",

        "ArrowUp", "ArrowDown",

        "ArrowLeft", "ArrowRight"

    ];


    window.addEventListener("keydown", event => {

        if (

            movement.includes(event.code) &&

            state === "playing"

        ) {

            event.preventDefault();

            pressed.add(event.code);

        }


        if (

            (event.code === "KeyP" ||
             event.code === "Escape") &&

            !event.repeat

        ) {

            if (state === "playing") {

                pauseGame();

            } else if (state === "paused") {

                resumeGame();

            }

        }

    });


    window.addEventListener("keyup", event => {

        pressed.delete(event.code);

    });


    window.addEventListener("blur", () => {

        pressed.clear();

        if (state === "playing") pauseGame();

    });


    document.addEventListener(
        "visibilitychange",
        () => {

            if (document.hidden && state === "playing") {

                pauseGame();

            }

        }
    );


    $("startButton").onclick = () => {

        const selectedMode =
            document.querySelector(
                'input[name="difficulty"]:checked'
            ).value;

        startGame(
            Number($("levelSelect").value),
            selectedMode
        );

    };


    $("pauseButton").onclick = pauseGame;

    $("resumeButton").onclick = resumeGame;


    [
        "restartButton",
        "pauseRestartButton",
        "playAgainButton"
    ].forEach(id => {

        $(id).onclick = () => {

            startGame(currentLevel, mode);

        };

    });


    $("nextLevelButton").onclick = () => {

        if (currentLevel < LEVELS.length - 1) {

            startGame(currentLevel + 1, mode);

        }

    };


    $("homeButton").onclick = showHome;

    $("resultHomeButton").onclick = showHome;


    document.querySelectorAll(
        'input[name="difficulty"]'
    ).forEach(input => {

        input.addEventListener(
            "change",
            updateBest
        );

    });

}


// ================================================
// COLLISION DETECTION
// ================================================

function isWall(x, z) {

    const col = Math.floor(

        (x + CELL / 2) / CELL

    );

    const row = Math.floor(

        (z + CELL / 2) / CELL

    );

    return mazeMap[row]?.[col] !== 0;

}


function canMove(x, z) {

    return (

        !isWall(x - RADIUS, z - RADIUS) &&

        !isWall(x + RADIUS, z - RADIUS) &&

        !isWall(x - RADIUS, z + RADIUS) &&

        !isWall(x + RADIUS, z + RADIUS)

    );

}


// ================================================
// CAMERA DIRECTION
// ================================================

function getDirection() {

    const vector = new T.Vector3(0, 0, -1);

    const cam = camera.getObject3D("camera");


    if (cam) {

        cam.getWorldDirection(vector);

    }


    vector.y = 0;


    if (vector.lengthSq() < 0.000001) {

        vector.set(0, 0, -1);

    }


    return vector.normalize();

}


// ================================================
// PLAYER MOVEMENT
// ================================================

function movePlayer(dt) {

    const forward =

        Number(

            pressed.has("KeyW") ||

            pressed.has("ArrowUp")

        )

        -

        Number(

            pressed.has("KeyS") ||

            pressed.has("ArrowDown")

        );


    const sideways =

        Number(

            pressed.has("KeyD") ||

            pressed.has("ArrowRight")

        )

        -

        Number(

            pressed.has("KeyA") ||

            pressed.has("ArrowLeft")

        );


    if (!forward && !sideways) return;


    const direction = getDirection();


    let dx =

        direction.x * forward -

        direction.z * sideways;


    let dz =

        direction.z * forward +

        direction.x * sideways;


    const length = Math.hypot(dx, dz);

    if (!length) return;


    dx = dx / length * SPEED * dt;

    dz = dz / length * SPEED * dt;


    const p = player.object3D.position;


    if (canMove(p.x + dx, p.z)) {

        p.x += dx;

    }


    if (canMove(p.x, p.z + dz)) {

        p.z += dz;

    }

}


// ================================================
// RESET PLAYER
// ================================================

function resetPlayer() {

    const [row, col] = startCell;


    player.object3D.position.set(

        col * CELL,

        0,

        row * CELL

    );


    const yaw = mazeMap[row - 1]?.[col] === 0

        ? 0

        : -Math.PI / 2;


    camera.object3D.rotation.set(0, yaw, 0);


    const look = camera.components["look-controls"];


    if (look?.yawObject) {

        look.yawObject.rotation.y = yaw;

    }


    if (look?.pitchObject) {

        look.pitchObject.rotation.x = 0;

    }

}


// ================================================
// COLLECT GOLDEN KEYS
// ================================================

function collectKeys() {

    const p = player.object3D.position;


    gameKeys.forEach(item => {

        if (item.collected) return;


        const distance = Math.hypot(

            p.x - item.x,

            p.z - item.z

        );


        if (distance < 0.9) {

            item.collected = true;

            item.holder.visible = false;

            collected++;


            updateKeys();


            if (collected === requiredKeys) {

                setPortal(true);

                sound("unlock");

                notify("EXIT PORTAL UNLOCKED!");

                $("objective").textContent =

                    "All keys collected! Find the green exit.";

            } else {

                sound("key");

                notify(

                    `GOLDEN KEY ${collected} / ${requiredKeys}`

                );

                $("objective").textContent =

                    `Find ${requiredKeys - collected} more key(s).`;

            }

        }

    });

}


// ================================================
// BONUS COLLECTION
// ================================================

function elapsedMs() {

    return Math.max(

        0,

        initialTime * 1000 + bonusMs - remaining

    );

}


function collectBonuses() {

    const p = player.object3D.position;


    bonuses.forEach(item => {

        if (item.collected) return;


        const distance = Math.hypot(

            p.x - item.x,

            p.z - item.z

        );


        if (distance >= 0.9) return;


        item.collected = true;

        item.holder.visible = false;


        if (item.type === "time") {

            deadline += 30000;

            remaining += 30000;

            bonusMs += 30000;

            sound("key");

            notify("TIME BONUS — +30 SECONDS!");

        } else {

            hintUntil = elapsedMs() + 15000;

            sound("start");

            notify("HINT ACTIVATED — 15 SECONDS!");

        }

    });

}


// ================================================
// CHECK EXIT
// ================================================

function checkExit() {

    const p = player.object3D.position;


    const distance = Math.hypot(

        p.x - exitCell[1] * CELL,

        p.z - exitCell[0] * CELL

    );


    const atExit = distance < 1;


    if (atExit && collected === requiredKeys) {

        endGame(true);

        return;

    }


    if (atExit && !nearExit) {

        notify(

            `EXIT LOCKED — ${requiredKeys - collected} KEYS NEEDED`

        );

    }


    nearExit = atExit;

}


// ================================================
// LIVE MINI-MAP
// ================================================

function drawMap() {

    const canvas = $("miniMap");

    const width = canvas.width;

    const size = width / mazeMap.length;


    ctx.clearRect(

        0, 0,

        canvas.width,

        canvas.height

    );


    mazeMap.forEach((line, row) => {

        line.forEach((cell, col) => {

            ctx.fillStyle =

                cell === 1

                    ? "#315575"

                    : "#0b1628";


            ctx.fillRect(

                col * size,

                row * size,

                size,

                size

            );

        });

    });


    // Exit marker

    ctx.fillStyle =

        collected === requiredKeys

            ? "#4ade80"

            : "#fb7185";


    ctx.fillRect(

        (exitCell[1] + 0.2) * size,

        (exitCell[0] + 0.2) * size,

        size * 0.6,

        size * 0.6

    );


    // Key location hints

    if (mode === "easy" || elapsedMs() < hintUntil) {

        gameKeys.forEach(item => {

            if (item.collected) return;

            drawDot(

                item.x,

                item.z,

                "#facc15",

                size

            );

        });

    }


    // Bonus markers

    bonuses.forEach(item => {

        if (item.collected) return;


        drawDot(

            item.x,

            item.z,

            item.type === "time"

                ? "#38bdf8"

                : "#c084fc",

            size

        );

    });


    // Player direction arrow

    const p = player.object3D.position;

    const direction = getDirection();

    const radius = Math.max(3.5, size * 0.35);


    ctx.save();

    ctx.translate(

        (p.x / CELL + 0.5) * size,

        (p.z / CELL + 0.5) * size

    );


    ctx.rotate(

        Math.atan2(direction.x, -direction.z)

    );


    ctx.beginPath();

    ctx.moveTo(0, -radius);

    ctx.lineTo(radius * 0.7, radius * 0.7);

    ctx.lineTo(0, radius * 0.3);

    ctx.lineTo(-radius * 0.7, radius * 0.7);

    ctx.closePath();


    ctx.fillStyle = "#ffffff";

    ctx.fill();


    ctx.strokeStyle = "#67e8f9";

    ctx.stroke();

    ctx.restore();

}


function drawDot(x, z, color, size) {

    ctx.beginPath();

    ctx.arc(

        (x / CELL + 0.5) * size,

        (z / CELL + 0.5) * size,

        Math.max(2, size * 0.2),

        0,

        Math.PI * 2

    );


    ctx.fillStyle = color;

    ctx.fill();

}


// ================================================
// START GAME
// ================================================

function startGame(levelIndex, selectedMode) {

    if (!ready) return;

    if (
        levelIndex < 0 ||
        levelIndex >= LEVELS.length ||
        levelIndex > unlockedLevel
    ) return;


    if (typeof window.initializeAudio === "function") {

        window.initializeAudio();

    }


    mode = selectedMode;

    state = "loading";

    pressed.clear();


    camera.setAttribute(

        "look-controls",

        "enabled",

        false

    );


    // Generate a fresh maze every mission

    buildLevel(levelIndex);

    resetPlayer();


    collected = 0;

    nearExit = false;

    bonusMs = 0;

    hintUntil = 0;


    initialTime =

        LEVELS[currentLevel].time + MODES[mode];


    remaining = initialTime * 1000;

    deadline = performance.now() + remaining;


    setPortal(false);

    updateKeys();

    updateTimer();


    $("levelHUD").textContent =

        `LEVEL ${currentLevel + 1} — ${LEVELS[currentLevel].name}`;


    $("modeLabel").textContent =

        mode.toUpperCase();


    $("objective").textContent =

        `Find ${requiredKeys} golden keys and unlock the exit.`;


    $("bonusHUD").textContent =

        "Blue crystal: +30 sec | Purple crystal: Hint";


    const legend = document.querySelector(".legend");

    if (legend) {

        legend.textContent =
            "▲ You · Gold Key · Blue Time · Purple Hint";

    }


    clearTimeout(toastTimer);


    [
        "menu",
        "pauseMenu",
        "resultMenu",
        "toast"
    ].forEach(id => show(id, false));


    [
        "hud",
        "mapPanel",
        "crosshair"
    ].forEach(id => show(id, true));


    document.activeElement?.blur();


    camera.setAttribute(

        "look-controls",

        "enabled",

        true

    );


    state = "playing";

    drawMap();

}


// ================================================
// MAIN GAME LOOP
// ================================================

function gameLoop(now) {

    const dt = Math.min(

        (now - previousFrame) / 1000,

        0.05

    );


    previousFrame = now;


    if (state === "playing") {

        remaining = Math.max(

            0,

            deadline - performance.now()

        );


        updateTimer();


        if (remaining <= 0) {

            endGame(false);

        } else {

            animateEnvironment(now);

            movePlayer(dt);

            collectKeys();

            collectBonuses();

            checkExit();


            if (state === "playing") {

                drawMap();

                updateBonusHUD();

            }

        }

    }


    requestAnimationFrame(gameLoop);

}


// ================================================
// TIMER AND DASHBOARD
// ================================================

function formatTime(seconds) {

    seconds = Math.max(0, Math.floor(seconds));


    const minutes = String(

        Math.floor(seconds / 60)

    ).padStart(2, "0");


    const secs = String(

        seconds % 60

    ).padStart(2, "0");


    return `${minutes}:${secs}`;

}


function updateTimer() {

    const seconds = Math.ceil(remaining / 1000);

    $("timer").textContent = formatTime(seconds);

    $("timer").classList.toggle(

        "danger",

        seconds <= 30

    );

}


function updateKeys() {

    $("keyCount").textContent =

        `${collected} / ${requiredKeys}`;


    $("keyProgress").style.width =

        `${collected / requiredKeys * 100}%`;

}


function updateBonusHUD() {

    const hintTime = Math.max(

        0,

        Math.ceil((hintUntil - elapsedMs()) / 1000)

    );


    $("bonusHUD").textContent =

        hintTime > 0

            ? `HINT ACTIVE — ${hintTime} sec remaining`

            : "Blue crystal: +30 sec | Purple crystal: Hint";

}


function show(id, visible) {

    $(id).classList.toggle("hidden", !visible);

}


function notify(message) {

    clearTimeout(toastTimer);

    $("toast").textContent = message;

    show("toast", true);


    toastTimer = setTimeout(() => {

        show("toast", false);

    }, 2500);

}


// ================================================
// PAUSE AND RESUME
// ================================================

function pauseGame() {

    if (state !== "playing") return;


    remaining = Math.max(

        0,

        deadline - performance.now()

    );


    if (remaining === 0) {

        endGame(false);

        return;

    }


    state = "paused";

    pressed.clear();


    camera.setAttribute(

        "look-controls",

        "enabled",

        false

    );


    updateTimer();

    show("pauseMenu", true);

}


function resumeGame() {

    if (state !== "paused") return;

    pressed.clear();


    deadline = performance.now() + remaining;


    document.activeElement?.blur();


    camera.setAttribute(

        "look-controls",

        "enabled",

        true

    );


    show("pauseMenu", false);

    state = "playing";

}


// ================================================
// MAIN MENU
// ================================================

function showHome() {

    state = "menu";

    pressed.clear();


    camera.setAttribute(

        "look-controls",

        "enabled",

        false

    );


    [
        "hud",
        "mapPanel",
        "crosshair",
        "pauseMenu",
        "resultMenu",
        "toast"
    ].forEach(id => show(id, false));


    updateLevelOptions();

    $("levelSelect").value = currentLevel;

    updateBest();

    show("menu", true);

}


// ================================================
// HIGH SCORES
// ================================================

function scoreKey(level, difficulty) {

    return `neon-level-${level}-${difficulty}`;

}


function updateBest() {

    const index = Number(

        $("levelSelect").value

    ) || 0;


    const selectedMode = document.querySelector(

        'input[name="difficulty"]:checked'

    ).value;


    const level = LEVELS[index];

    const seconds = level.time + MODES[selectedMode];


    $("levelDetails").textContent =

        `${level.size} × ${level.size} Maze · ` +
        `${level.keys} Keys · ` +
        `${formatTime(seconds)} Time Limit`;


    const best = readStorage(

        scoreKey(index, selectedMode)

    );


    $("bestScore").textContent =

        `PERSONAL BEST — ${best}`;


    const stats = document.querySelectorAll(

        ".visual-stats strong"

    );


    if (stats.length) {

        stats[0].textContent = String(

            level.keys

        ).padStart(2, "0");

    }

}


// ================================================
// GAME OVER, VICTORY AND LEVEL UNLOCKING
// ================================================

function endGame(won) {

    if (state !== "playing") return;


    state = "finished";

    pressed.clear();


    camera.setAttribute(

        "look-controls",

        "enabled",

        false

    );


    sound(won ? "win" : "lose");


    const secondsLeft = Math.floor(

        remaining / 1000

    );


    const elapsed = Math.ceil(

        elapsedMs() / 1000

    );


    const score =

        collected * 100 +

        (won ? 500 + secondsLeft * 5 : 0);


    const storageKey = scoreKey(

        currentLevel,

        mode

    );


    if (won && score > readStorage(storageKey)) {

        saveStorage(storageKey, score);

    }


    // Unlock next level

    if (won && currentLevel < LEVELS.length - 1) {

        unlockedLevel = Math.max(

            unlockedLevel,

            currentLevel + 1

        );


        saveStorage(

            "neon-campaign-level",

            unlockedLevel

        );

    }


    const finalLevel =

        currentLevel === LEVELS.length - 1;


    $("resultTitle").textContent =

        won

            ? finalLevel

                ? "CAMPAIGN COMPLETE!"

                : "LEVEL COMPLETE!"

            : "TIME'S UP!";


    $("resultMessage").textContent =

        won

            ? finalLevel

                ? "Congratulations! You completed the final escape."

                : `${LEVELS[currentLevel + 1].name} is now unlocked!`

            : `You collected ${collected} of ${requiredKeys} keys. Try again!`;


    $("resultScore").textContent = score;

    $("resultTime").textContent = formatTime(elapsed);


    show(

        "nextLevelButton",

        won && !finalLevel

    );


    [
        "hud",
        "mapPanel",
        "crosshair",
        "pauseMenu",
        "toast"
    ].forEach(id => show(id, false));


    show("resultMenu", true);

}
=======

// ================================================
// NEON LABYRINTH - VERSION 5.0
// MULTILEVEL CAMPAIGN AND RANDOM MAZE GENERATION
// ================================================

const $ = id => document.getElementById(id);

const CELL = 3;
const SPEED = 4;
const RADIUS = 0.3;


// ================================================
// CAMPAIGN CONFIGURATION
// ================================================

const LEVELS = [
    {
        name: "The Awakening",
        size: 11,
        keys: 3,
        time: 180
    },
    {
        name: "The Unknown",
        size: 15,
        keys: 4,
        time: 240
    },
    {
        name: "The Lost Sector",
        size: 19,
        keys: 5,
        time: 300
    },
    {
        name: "The Final Escape",
        size: 23,
        keys: 6,
        time: 360
    }
];

const MODES = {
    easy: 60,
    medium: 0,
    hard: -60
};


// ================================================
// GAME VARIABLES
// ================================================

let T;
let player;
let camera;
let ctx;
let world;

let mazeMap = [];
let gameKeys = [];
let bonuses = [];

let startCell;
let exitCell;

let portal;
let portalCore;
let portalMaterial;
let portalLight;

let portalRings = [];
let materials = {};
let runMaterials = [];

let currentLevel = 0;
let unlockedLevel = 0;

let state = "menu";
let mode = "medium";

let collected = 0;
let requiredKeys = 3;

let initialTime = 180;
let remaining = 180000;
let deadline = 0;

let bonusMs = 0;
let hintUntil = 0;

let previousFrame = 0;
let toastTimer;
let ready = false;
let nearExit = false;

const pressed = new Set();


// ================================================
// LOCAL STORAGE
// ================================================

function readStorage(key, fallback = 0) {

    try {

        const value = localStorage.getItem(key);

        return value === null
            ? fallback
            : Number(value) || 0;

    } catch {

        return fallback;

    }

}


function saveStorage(key, value) {

    try {

        localStorage.setItem(key, value);

    } catch (error) {

        console.warn("Storage unavailable.");

    }

}


// ================================================
// INITIALIZATION
// ================================================

document.addEventListener("DOMContentLoaded", () => {

    if (!window.AFRAME) {

        $("loadingStatus").textContent =
            "A-Frame failed to load. Check internet.";

        return;

    }

    T = AFRAME.THREE;

    const scene = $("gameScene");

    const loadingTimeout = setTimeout(() => {

        if (!ready) {

            $("loadingStatus").textContent =
                "Loading delayed. Check F12 Console.";

        }

    }, 15000);


    function initialize() {

        if (ready) return;

        try {

            player = $("player");
            camera = $("camera");

            ctx = $("miniMap").getContext("2d");

            unlockedLevel = Math.max(
                0,
                Math.min(
                    LEVELS.length - 1,
                    Math.floor(
                        readStorage("neon-campaign-level")
                    )
                )
            );

            createMaterials();

            createCampaignUI();

            enhanceLighting();

            bindControls();

            updateLevelOptions();

            updateBest();

            buildLevel(0);

            resetPlayer();

            ready = true;

            clearTimeout(loadingTimeout);

            $("startButton").disabled = false;

            $("startButton").textContent =
                "LAUNCH MISSION →";

            $("loadingStatus").textContent =
                "● CAMPAIGN ONLINE — READY TO PLAY";

            $("loadingStatus").style.color =
                "#4ade80";

            requestAnimationFrame(gameLoop);

        } catch (error) {

            console.error(error);

            $("loadingStatus").textContent =
                "Initialization failed: " + error.message;

            $("loadingStatus").style.color =
                "#fb7185";

        }

    }


    if (scene.hasLoaded) {

        initialize();

    } else {

        scene.addEventListener(
            "loaded",
            initialize,
            { once: true }
        );

    }

});


// ================================================
// RANDOM ARRAY SHUFFLE
// ================================================

function shuffle(array) {

    for (let i = array.length - 1; i > 0; i--) {

        const j = Math.floor(
            Math.random() * (i + 1)
        );

        [array[i], array[j]] =
            [array[j], array[i]];

    }

    return array;

}


// ================================================
// RANDOM MAZE USING DFS
// ================================================

function generateRandomMaze(size, keyCount) {

    const map = Array.from(
        { length: size },
        () => Array(size).fill(1)
    );

    const start = [size - 2, 1];

    const stack = [start];

    map[start[0]][start[1]] = 0;

    const directions = [
        [2, 0],
        [-2, 0],
        [0, 2],
        [0, -2]
    ];


    // DFS maze generation

    while (stack.length > 0) {

        const [row, col] =
            stack[stack.length - 1];

        const options = shuffle(
            directions.slice()
        ).filter(([dr, dc]) => {

            const nr = row + dr;
            const nc = col + dc;

            return (
                nr > 0 &&
                nc > 0 &&
                nr < size - 1 &&
                nc < size - 1 &&
                map[nr][nc] === 1
            );

        });


        if (options.length === 0) {

            stack.pop();

            continue;

        }


        const [dr, dc] = options[0];

        map[row + dr / 2][col + dc / 2] = 0;

        map[row + dr][col + dc] = 0;

        stack.push([
            row + dr,
            col + dc
        ]);

    }


    // BFS to find all reachable cells

    const queue = [start];

    const distances = new Map();

    distances.set(start.join(","), 0);

    const steps = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
    ];


    for (let i = 0; i < queue.length; i++) {

        const [row, col] = queue[i];

        const distance =
            distances.get(queue[i].join(","));

        steps.forEach(([dr, dc]) => {

            const next = [
                row + dr,
                col + dc
            ];

            const id = next.join(",");

            if (
                map[next[0]]?.[next[1]] === 0 &&
                !distances.has(id)
            ) {

                distances.set(id, distance + 1);

                queue.push(next);

            }

        });

    }


    // Place exit at a farthest reachable cell

    const exit = queue[queue.length - 1];


    // Select unique collectible positions

    const candidates = shuffle(
        queue.filter(cell =>

            cell !== start &&
            cell !== exit &&
            distances.get(cell.join(",")) >= 3

        )
    );


    const keyCells =
        candidates.slice(0, keyCount);

    const bonusCells =
        candidates.slice(keyCount, keyCount + 2);


    return {

        map,

        start,

        exit,

        keys: keyCells,

        bonuses: bonusCells

    };

}


// ================================================
// CREATE CAMPAIGN INTERFACE
// ================================================

function createCampaignUI() {

    const version = document.querySelector(".version");

    if (version) {
        version.textContent = "VERSION 5.0";
    }


    const style = document.createElement("style");

    style.textContent = `
        #campaignPanel {
            margin-bottom: 20px;
        }

        #campaignTitle {
            color: #67e8f9;
            font-size: 11px;
            letter-spacing: 2px;
            margin-bottom: 9px;
        }

        #levelSelect {
            width: 100%;
            background: #152239;
            color: #e2e8f0;
            border: 1px solid #426183;
            border-radius: 10px;
            padding: 12px;
            font-size: 13px;
            outline-color: #67e8f9;
        }

        #levelDetails {
            font-size: 11px;
            color: #94a3b8;
            margin-top: 8px;
            line-height: 1.6;
        }

        #campaignProgress {
            color: #4ade80;
            font-size: 11px;
            margin-top: 6px;
        }

        #levelHUD {
            color: #67e8f9;
            font-size: 11px;
            margin-bottom: 8px;
        }

        #bonusHUD {
            color: #c4b5fd;
            font-size: 11px;
            margin-top: 12px;
            line-height: 1.7;
        }

        #nextLevelButton {
            background: linear-gradient(
                110deg, #4ade80, #67e8f9
            );
            color: #071321;
            border: none;
        }

        .menu-content {
            padding-top: 25px;
            padding-bottom: 25px;
        }
    `;

    document.head.appendChild(style);


    // Level selector

    const panel = document.createElement("div");

    panel.id = "campaignPanel";

    panel.innerHTML = `
        <h3 id="campaignTitle">
            CAMPAIGN / SELECT LEVEL
        </h3>

        <select id="levelSelect"></select>

        <p id="levelDetails"></p>

        <p id="campaignProgress"></p>
    `;

    const difficulty =
        document.querySelector(".difficulty");

    difficulty.parentNode.insertBefore(
        panel,
        difficulty.previousElementSibling || difficulty
    );


    // Level name on dashboard

    const levelHUD = document.createElement("p");

    levelHUD.id = "levelHUD";

    $("modeLabel").insertAdjacentElement(
        "beforebegin",
        levelHUD
    );


    // Bonus information

    const bonusHUD = document.createElement("p");

    bonusHUD.id = "bonusHUD";

    $("objective").insertAdjacentElement(
        "afterend",
        bonusHUD
    );


    // Next Level button

    const next = document.createElement("button");

    next.id = "nextLevelButton";

    next.textContent = "NEXT LEVEL →";

    next.className = "hidden";

    $("playAgainButton").insertAdjacentElement(
        "beforebegin",
        next
    );


    $("levelSelect").addEventListener(
        "change",
        updateBest
    );

}


// ================================================
// UPDATE CAMPAIGN LEVEL OPTIONS
// ================================================

function updateLevelOptions() {

    const select = $("levelSelect");

    const oldValue = Number(select.value) || 0;

    select.innerHTML = "";


    LEVELS.forEach((level, index) => {

        const option = document.createElement("option");

        option.value = index;

        option.disabled = index > unlockedLevel;

        option.textContent =

            `${index > unlockedLevel ? "🔒" : "●"} ` +
            `LEVEL ${index + 1} — ${level.name}`;

        select.appendChild(option);

    });


    select.value = Math.min(
        oldValue,
        unlockedLevel
    );


    $("campaignProgress").textContent =

        `${unlockedLevel + 1} / ${LEVELS.length} levels unlocked`;

}


// ================================================
// GENERATE TEXTURES
// ================================================

function createTexture(type) {

    const canvas = document.createElement("canvas");

    canvas.width = 512;

    canvas.height = 512;

    const c = canvas.getContext("2d");


    const gradient = c.createLinearGradient(
        0, 0, 512, 512
    );

    gradient.addColorStop(0, "#53677d");

    gradient.addColorStop(1, "#162334");

    c.fillStyle = gradient;

    c.fillRect(0, 0, 512, 512);


    c.strokeStyle = "#101827";

    c.lineWidth = 18;

    c.strokeRect(9, 9, 494, 494);


    c.strokeStyle = "#71859a";

    c.lineWidth = 3;

    c.strokeRect(27, 27, 458, 458);


    if (type === "wall") {

        c.fillStyle = "#1a293b";

        c.fillRect(65, 80, 382, 350);

        c.strokeStyle = "#52677e";

        c.lineWidth = 5;

        c.strokeRect(65, 80, 382, 350);


        for (let y = 110; y < 420; y += 28) {

            c.fillStyle = "#40546a";

            c.fillRect(85, y, 342, 5);

        }


        c.fillStyle = "#22d3ee";

        c.fillRect(85, 450, 100, 6);

        c.fillRect(327, 450, 100, 6);

    } else {

        c.strokeStyle = "#1b293b";

        c.lineWidth = 3;


        for (let i = 64; i < 512; i += 64) {

            c.beginPath();

            c.moveTo(i, 35);

            c.lineTo(i, 477);

            c.stroke();


            c.beginPath();

            c.moveTo(35, i);

            c.lineTo(477, i);

            c.stroke();

        }


        c.fillStyle = "#38bdf8";

        c.fillRect(35, 35, 75, 7);

        c.fillRect(35, 35, 7, 75);

        c.fillRect(402, 470, 75, 7);

        c.fillRect(470, 402, 7, 75);

    }


    const texture = new T.CanvasTexture(canvas);

    if (T.sRGBEncoding !== undefined) {

        texture.encoding = T.sRGBEncoding;

    }

    texture.anisotropy = 4;

    return texture;

}


// ================================================
// SHARED 3D MATERIALS
// ================================================

function createMaterials() {

    materials.wall = new T.MeshStandardMaterial({

        map: createTexture("wall"),

        metalness: 0.3,

        roughness: 0.6

    });


    materials.floor = new T.MeshStandardMaterial({

        map: createTexture("floor"),

        metalness: 0.2,

        roughness: 0.7

    });


    materials.ceiling = new T.MeshStandardMaterial({

        color: 0x19283c,

        roughness: 0.7

    });


    materials.dark = new T.MeshStandardMaterial({

        color: 0x101827,

        metalness: 0.3,

        roughness: 0.6

    });


    materials.cyan = new T.MeshBasicMaterial({

        color: 0x22d3ee

    });


    materials.purple = new T.MeshBasicMaterial({

        color: 0x818cf8

    });


    materials.gold = new T.MeshStandardMaterial({

        color: 0xffd54a,

        emissive: 0xb8860b,

        emissiveIntensity: 0.8,

        metalness: 0.5,

        roughness: 0.3

    });


    materials.goldGlow = new T.MeshBasicMaterial({

        color: 0xffd700

    });


    materials.timeBonus = new T.MeshStandardMaterial({

        color: 0x38bdf8,

        emissive: 0x0284c7,

        emissiveIntensity: 0.9

    });


    materials.hintBonus = new T.MeshStandardMaterial({

        color: 0xc084fc,

        emissive: 0x9333ea,

        emissiveIntensity: 0.9

    });

}


// ================================================
// CREATE 3D OBJECTS
// ================================================

function mesh(geometry, material, x, y, z, parent) {

    const object = new T.Mesh(
        geometry,
        material
    );

    object.position.set(x, y, z);

    parent.add(object);

    return object;

}


function box(w, h, d, material, x, y, z, parent) {

    return mesh(

        new T.BoxGeometry(w, h, d),

        material,

        x, y, z,

        parent

    );

}


// ================================================
// INSTANCED MESH FOR OPTIMIZED RENDERING
// ================================================

function batchBoxes(w, h, d, material, positions) {

    if (!positions.length) return;

    const geometry = new T.BoxGeometry(w, h, d);

    const instance = new T.InstancedMesh(

        geometry,

        material,

        positions.length

    );

    const matrix = new T.Matrix4();


    positions.forEach(([x, y, z], index) => {

        matrix.makeTranslation(x, y, z);

        instance.setMatrixAt(index, matrix);

    });


    instance.instanceMatrix.needsUpdate = true;

    instance.frustumCulled = false;

    world.add(instance);

}


// ================================================
// CLEAR PREVIOUS LEVEL
// ================================================

function clearWorld() {

    if (!world) return;


    const geometries = new Set();


    world.traverse(object => {

        if (object.geometry) {

            geometries.add(object.geometry);

        }

        if (object.isInstancedMesh && object.dispose) {

            object.dispose();

        }

    });


    geometries.forEach(geometry => geometry.dispose());


    runMaterials.forEach(material => material.dispose());

    runMaterials = [];


    $("maze").removeObject3D("environment");

    world = null;

}


// ================================================
// BUILD SELECTED LEVEL
// ================================================

function buildLevel(index) {

    clearWorld();

    currentLevel = index;

    const level = LEVELS[index];

    requiredKeys = level.keys;


    const generated = generateRandomMaze(

        level.size,

        level.keys

    );


    mazeMap = generated.map;

    startCell = generated.start;

    exitCell = generated.exit;


    gameKeys = [];

    bonuses = [];

    portalRings = [];


    world = new T.Group();

    $("maze").setObject3D("environment", world);


    generateMaze();

    generateKeys(generated.keys);

    generateBonuses(generated.bonuses);

    generatePortal();

}


// ================================================
// GENERATE OPTIMIZED SCI-FI MAZE
// ================================================

function generateMaze() {

    const walls = [];

    const floors = [];

    const ceilings = [];

    const ceilingLights = [];

    const upperX = [];

    const upperZ = [];

    const lowerX = [];

    const lowerZ = [];


    mazeMap.forEach((line, row) => {

        line.forEach((cell, col) => {

            const x = col * CELL;

            const z = row * CELL;


            if (cell === 1) {

                walls.push([x, 1.5, z]);


                const sides = [
                    [0, -1],
                    [0, 1],
                    [-1, 0],
                    [1, 0]
                ];


                sides.forEach(([dx, dz]) => {

                    if (
                        mazeMap[row + dz]?.[col + dx] !== 0
                    ) return;


                    const px = x + dx * 1.52;

                    const pz = z + dz * 1.52;


                    if (dx) {

                        upperX.push([px, 2.72, pz]);

                        lowerX.push([px, 0.16, pz]);

                    } else {

                        upperZ.push([px, 2.72, pz]);

                        lowerZ.push([px, 0.16, pz]);

                    }

                });

            } else {

                floors.push([x, 0.025, z]);

                ceilings.push([x, 3.08, z]);

                ceilingLights.push([x, 2.9, z]);

            }

        });

    });


    batchBoxes(

        3, 3, 3,

        materials.wall,

        walls

    );


    batchBoxes(

        3, 0.04, 3,

        materials.floor,

        floors

    );


    batchBoxes(

        3, 0.12, 3,

        materials.ceiling,

        ceilings

    );


    batchBoxes(

        1.3, 0.035, 0.13,

        materials.cyan,

        ceilingLights

    );


    batchBoxes(

        0.05, 0.065, 2.8,

        materials.cyan,

        upperX

    );


    batchBoxes(

        2.8, 0.065, 0.05,

        materials.cyan,

        upperZ

    );


    batchBoxes(

        0.05, 0.055, 2.8,

        materials.purple,

        lowerX

    );


    batchBoxes(

        2.8, 0.055, 0.05,

        materials.purple,

        lowerZ

    );

}


// ================================================
// ENHANCE LIGHTING
// ================================================

function enhanceLighting() {

    const ambient = document.querySelector(
        'a-light[type="ambient"]'
    );

    if (ambient) {

        ambient.setAttribute("intensity", 0.85);

    }


    const light = new T.PointLight(

        0x7dd3fc,

        0.8,

        8,

        2

    );


    light.position.set(0, 2.2, 0);

    player.object3D.add(light);

}


// ================================================
// GENERATE GOLDEN KEYS
// ================================================

function generateKeys(cells) {

    const particleGeometry =
        new T.SphereGeometry(0.035, 6, 6);


    cells.forEach(([row, col], index) => {

        const x = col * CELL;

        const z = row * CELL;


        const holder = new T.Group();

        holder.position.set(x, 0, z);

        world.add(holder);


        const key = new T.Group();

        key.position.y = 1.4;

        holder.add(key);


        mesh(

            new T.TorusGeometry(
                0.24, 0.065, 12, 32
            ),

            materials.gold,

            0, 0.32, 0,

            key

        );


        box(

            0.13, 0.65, 0.13,

            materials.gold,

            0, -0.1, 0,

            key

        );


        box(

            0.3, 0.12, 0.13,

            materials.gold,

            0.14, -0.24, 0,

            key

        );


        box(

            0.23, 0.1, 0.13,

            materials.gold,

            0.1, -0.4, 0,

            key

        );


        mesh(

            new T.CylinderGeometry(
                0.65, 0.72, 0.15, 24
            ),

            materials.dark,

            0, 0.08, 0,

            holder

        );


        const ring = mesh(

            new T.TorusGeometry(
                0.55, 0.025, 8, 32
            ),

            materials.goldGlow,

            0, 0.17, 0,

            holder

        );

        ring.rotation.x = -Math.PI / 2;


        const particles = [];


        for (let i = 0; i < 12; i++) {

            particles.push(

                mesh(

                    particleGeometry,

                    materials.goldGlow,

                    0, 0, 0,

                    holder

                )

            );

        }


        gameKeys.push({

            x,

            z,

            holder,

            key,

            particles,

            phase: index * 2,

            collected: false

        });

    });

}


// ================================================
// GENERATE BONUS COLLECTIBLES
// ================================================

function generateBonuses(cells) {

    cells.forEach(([row, col], index) => {

        const x = col * CELL;

        const z = row * CELL;


        const type = index === 0

            ? "time"

            : "hint";


        const holder = new T.Group();

        holder.position.set(x, 0, z);

        world.add(holder);


        const material = type === "time"

            ? materials.timeBonus

            : materials.hintBonus;


        const crystal = mesh(

            new T.OctahedronGeometry(0.45),

            material,

            0, 1.4, 0,

            holder

        );


        mesh(

            new T.CylinderGeometry(
                0.55, 0.6, 0.12, 24
            ),

            materials.dark,

            0, 0.08, 0,

            holder

        );


        const ring = mesh(

            new T.TorusGeometry(
                0.48, 0.035, 8, 32
            ),

            material,

            0, 0.17, 0,

            holder

        );

        ring.rotation.x = -Math.PI / 2;


        bonuses.push({

            x,

            z,

            type,

            holder,

            crystal,

            collected: false

        });

    });

}


// ================================================
// GENERATE EXIT PORTAL
// ================================================

function generatePortal() {

    portal = new T.Group();

    portal.position.set(

        exitCell[1] * CELL,

        0,

        exitCell[0] * CELL

    );

    world.add(portal);


    portalMaterial = new T.MeshStandardMaterial({

        color: 0xff3366,

        emissive: 0xff1744,

        emissiveIntensity: 1,

        roughness: 0.35

    });

    runMaterials.push(portalMaterial);


    mesh(

        new T.CylinderGeometry(
            1.15, 1.25, 0.2, 32
        ),

        materials.dark,

        0, 0.1, 0,

        portal

    );


    [1.02, 0.85, 0.95].forEach(radius => {

        const ring = mesh(

            new T.TorusGeometry(
                radius, 0.055, 12, 48
            ),

            portalMaterial,

            0, 1.48, 0,

            portal

        );

        portalRings.push(ring);

    });


    const coreMaterial = new T.MeshBasicMaterial({

        color: 0xff3366,

        transparent: true,

        opacity: 0.2,

        depthWrite: false

    });

    runMaterials.push(coreMaterial);


    portalCore = mesh(

        new T.SphereGeometry(0.79, 24, 24),

        coreMaterial,

        0, 1.48, 0,

        portal

    );


    portalLight = new T.PointLight(

        0xff3366,

        1.2,

        7,

        2

    );

    portalLight.position.set(0, 1.5, 0);

    portal.add(portalLight);

}


// ================================================
// PORTAL LOCK AND UNLOCK
// ================================================

function setPortal(unlocked) {

    const color = unlocked

        ? 0x00ff88

        : 0xff3366;


    portalMaterial.color.setHex(color);

    portalMaterial.emissive.setHex(color);

    portalCore.material.color.setHex(color);

    portalLight.color.setHex(color);

}


// ================================================
// ANIMATE ENVIRONMENT
// ================================================

function animateEnvironment(now) {

    const t = now / 1000;


    gameKeys.forEach(item => {

        if (item.collected) return;

        item.key.rotation.y = t * 1.5;

        item.key.position.y =

            1.45 + Math.sin(
                t * 2 + item.phase
            ) * 0.15;


        item.particles.forEach((particle, index) => {

            const angle =

                t * 0.8 +

                index * Math.PI * 2 /
                item.particles.length;


            particle.position.set(

                Math.cos(angle) * 0.48,

                1.4 + Math.sin(t * 1.5 + index) * 0.4,

                Math.sin(angle) * 0.48

            );

        });

    });


    bonuses.forEach(item => {

        if (item.collected) return;

        item.crystal.rotation.y = t * 1.8;

        item.crystal.rotation.x = t * 0.5;

        item.crystal.position.y =

            1.4 + Math.sin(t * 2) * 0.2;

    });


    portalRings[0].rotation.y = t * 0.2;

    portalRings[1].rotation.x = t * 0.4;

    portalRings[2].rotation.y = t * 0.6;


    portalCore.scale.setScalar(

        0.95 + Math.sin(t * 1.5) * 0.05

    );

}


// ================================================
// SOUND INTEGRATION
// USE EXISTING audio.js
// ================================================

function sound(type) {

    if (typeof window.playSound === "function") {

        window.playSound(type);

    }

}


// ================================================
// CONTROLS
// ================================================

function bindControls() {

    const movement = [

        "KeyW", "KeyA", "KeyS", "KeyD",

        "ArrowUp", "ArrowDown",

        "ArrowLeft", "ArrowRight"

    ];


    window.addEventListener("keydown", event => {

        if (

            movement.includes(event.code) &&

            state === "playing"

        ) {

            event.preventDefault();

            pressed.add(event.code);

        }


        if (

            (event.code === "KeyP" ||
             event.code === "Escape") &&

            !event.repeat

        ) {

            if (state === "playing") {

                pauseGame();

            } else if (state === "paused") {

                resumeGame();

            }

        }

    });


    window.addEventListener("keyup", event => {

        pressed.delete(event.code);

    });


    window.addEventListener("blur", () => {

        pressed.clear();

        if (state === "playing") pauseGame();

    });


    document.addEventListener(
        "visibilitychange",
        () => {

            if (document.hidden && state === "playing") {

                pauseGame();

            }

        }
    );


    $("startButton").onclick = () => {

        const selectedMode =
            document.querySelector(
                'input[name="difficulty"]:checked'
            ).value;

        startGame(
            Number($("levelSelect").value),
            selectedMode
        );

    };


    $("pauseButton").onclick = pauseGame;

    $("resumeButton").onclick = resumeGame;


    [
        "restartButton",
        "pauseRestartButton",
        "playAgainButton"
    ].forEach(id => {

        $(id).onclick = () => {

            startGame(currentLevel, mode);

        };

    });


    $("nextLevelButton").onclick = () => {

        if (currentLevel < LEVELS.length - 1) {

            startGame(currentLevel + 1, mode);

        }

    };


    $("homeButton").onclick = showHome;

    $("resultHomeButton").onclick = showHome;


    document.querySelectorAll(
        'input[name="difficulty"]'
    ).forEach(input => {

        input.addEventListener(
            "change",
            updateBest
        );

    });

}


// ================================================
// COLLISION DETECTION
// ================================================

function isWall(x, z) {

    const col = Math.floor(

        (x + CELL / 2) / CELL

    );

    const row = Math.floor(

        (z + CELL / 2) / CELL

    );

    return mazeMap[row]?.[col] !== 0;

}


function canMove(x, z) {

    return (

        !isWall(x - RADIUS, z - RADIUS) &&

        !isWall(x + RADIUS, z - RADIUS) &&

        !isWall(x - RADIUS, z + RADIUS) &&

        !isWall(x + RADIUS, z + RADIUS)

    );

}


// ================================================
// CAMERA DIRECTION
// ================================================

function getDirection() {

    const vector = new T.Vector3(0, 0, -1);

    const cam = camera.getObject3D("camera");


    if (cam) {

        cam.getWorldDirection(vector);

    }


    vector.y = 0;


    if (vector.lengthSq() < 0.000001) {

        vector.set(0, 0, -1);

    }


    return vector.normalize();

}


// ================================================
// PLAYER MOVEMENT
// ================================================

function movePlayer(dt) {

    const forward =

        Number(

            pressed.has("KeyW") ||

            pressed.has("ArrowUp")

        )

        -

        Number(

            pressed.has("KeyS") ||

            pressed.has("ArrowDown")

        );


    const sideways =

        Number(

            pressed.has("KeyD") ||

            pressed.has("ArrowRight")

        )

        -

        Number(

            pressed.has("KeyA") ||

            pressed.has("ArrowLeft")

        );


    if (!forward && !sideways) return;


    const direction = getDirection();


    let dx =

        direction.x * forward -

        direction.z * sideways;


    let dz =

        direction.z * forward +

        direction.x * sideways;


    const length = Math.hypot(dx, dz);

    if (!length) return;


    dx = dx / length * SPEED * dt;

    dz = dz / length * SPEED * dt;


    const p = player.object3D.position;


    if (canMove(p.x + dx, p.z)) {

        p.x += dx;

    }


    if (canMove(p.x, p.z + dz)) {

        p.z += dz;

    }

}


// ================================================
// RESET PLAYER
// ================================================

function resetPlayer() {

    const [row, col] = startCell;


    player.object3D.position.set(

        col * CELL,

        0,

        row * CELL

    );


    const yaw = mazeMap[row - 1]?.[col] === 0

        ? 0

        : -Math.PI / 2;


    camera.object3D.rotation.set(0, yaw, 0);


    const look = camera.components["look-controls"];


    if (look?.yawObject) {

        look.yawObject.rotation.y = yaw;

    }


    if (look?.pitchObject) {

        look.pitchObject.rotation.x = 0;

    }

}


// ================================================
// COLLECT GOLDEN KEYS
// ================================================

function collectKeys() {

    const p = player.object3D.position;


    gameKeys.forEach(item => {

        if (item.collected) return;


        const distance = Math.hypot(

            p.x - item.x,

            p.z - item.z

        );


        if (distance < 0.9) {

            item.collected = true;

            item.holder.visible = false;

            collected++;


            updateKeys();


            if (collected === requiredKeys) {

                setPortal(true);

                sound("unlock");

                notify("EXIT PORTAL UNLOCKED!");

                $("objective").textContent =

                    "All keys collected! Find the green exit.";

            } else {

                sound("key");

                notify(

                    `GOLDEN KEY ${collected} / ${requiredKeys}`

                );

                $("objective").textContent =

                    `Find ${requiredKeys - collected} more key(s).`;

            }

        }

    });

}


// ================================================
// BONUS COLLECTION
// ================================================

function elapsedMs() {

    return Math.max(

        0,

        initialTime * 1000 + bonusMs - remaining

    );

}


function collectBonuses() {

    const p = player.object3D.position;


    bonuses.forEach(item => {

        if (item.collected) return;


        const distance = Math.hypot(

            p.x - item.x,

            p.z - item.z

        );


        if (distance >= 0.9) return;


        item.collected = true;

        item.holder.visible = false;


        if (item.type === "time") {

            deadline += 30000;

            remaining += 30000;

            bonusMs += 30000;

            sound("key");

            notify("TIME BONUS — +30 SECONDS!");

        } else {

            hintUntil = elapsedMs() + 15000;

            sound("start");

            notify("HINT ACTIVATED — 15 SECONDS!");

        }

    });

}


// ================================================
// CHECK EXIT
// ================================================

function checkExit() {

    const p = player.object3D.position;


    const distance = Math.hypot(

        p.x - exitCell[1] * CELL,

        p.z - exitCell[0] * CELL

    );


    const atExit = distance < 1;


    if (atExit && collected === requiredKeys) {

        endGame(true);

        return;

    }


    if (atExit && !nearExit) {

        notify(

            `EXIT LOCKED — ${requiredKeys - collected} KEYS NEEDED`

        );

    }


    nearExit = atExit;

}


// ================================================
// LIVE MINI-MAP
// ================================================

function drawMap() {

    const canvas = $("miniMap");

    const width = canvas.width;

    const size = width / mazeMap.length;


    ctx.clearRect(

        0, 0,

        canvas.width,

        canvas.height

    );


    mazeMap.forEach((line, row) => {

        line.forEach((cell, col) => {

            ctx.fillStyle =

                cell === 1

                    ? "#315575"

                    : "#0b1628";


            ctx.fillRect(

                col * size,

                row * size,

                size,

                size

            );

        });

    });


    // Exit marker

    ctx.fillStyle =

        collected === requiredKeys

            ? "#4ade80"

            : "#fb7185";


    ctx.fillRect(

        (exitCell[1] + 0.2) * size,

        (exitCell[0] + 0.2) * size,

        size * 0.6,

        size * 0.6

    );


    // Key location hints

    if (mode === "easy" || elapsedMs() < hintUntil) {

        gameKeys.forEach(item => {

            if (item.collected) return;

            drawDot(

                item.x,

                item.z,

                "#facc15",

                size

            );

        });

    }


    // Bonus markers

    bonuses.forEach(item => {

        if (item.collected) return;


        drawDot(

            item.x,

            item.z,

            item.type === "time"

                ? "#38bdf8"

                : "#c084fc",

            size

        );

    });


    // Player direction arrow

    const p = player.object3D.position;

    const direction = getDirection();

    const radius = Math.max(3.5, size * 0.35);


    ctx.save();

    ctx.translate(

        (p.x / CELL + 0.5) * size,

        (p.z / CELL + 0.5) * size

    );


    ctx.rotate(

        Math.atan2(direction.x, -direction.z)

    );


    ctx.beginPath();

    ctx.moveTo(0, -radius);

    ctx.lineTo(radius * 0.7, radius * 0.7);

    ctx.lineTo(0, radius * 0.3);

    ctx.lineTo(-radius * 0.7, radius * 0.7);

    ctx.closePath();


    ctx.fillStyle = "#ffffff";

    ctx.fill();


    ctx.strokeStyle = "#67e8f9";

    ctx.stroke();

    ctx.restore();

}


function drawDot(x, z, color, size) {

    ctx.beginPath();

    ctx.arc(

        (x / CELL + 0.5) * size,

        (z / CELL + 0.5) * size,

        Math.max(2, size * 0.2),

        0,

        Math.PI * 2

    );


    ctx.fillStyle = color;

    ctx.fill();

}


// ================================================
// START GAME
// ================================================

function startGame(levelIndex, selectedMode) {

    if (!ready) return;

    if (
        levelIndex < 0 ||
        levelIndex >= LEVELS.length ||
        levelIndex > unlockedLevel
    ) return;


    if (typeof window.initializeAudio === "function") {

        window.initializeAudio();

    }


    mode = selectedMode;

    state = "loading";

    pressed.clear();


    camera.setAttribute(

        "look-controls",

        "enabled",

        false

    );


    // Generate a fresh maze every mission

    buildLevel(levelIndex);

    resetPlayer();


    collected = 0;

    nearExit = false;

    bonusMs = 0;

    hintUntil = 0;


    initialTime =

        LEVELS[currentLevel].time + MODES[mode];


    remaining = initialTime * 1000;

    deadline = performance.now() + remaining;


    setPortal(false);

    updateKeys();

    updateTimer();


    $("levelHUD").textContent =

        `LEVEL ${currentLevel + 1} — ${LEVELS[currentLevel].name}`;


    $("modeLabel").textContent =

        mode.toUpperCase();


    $("objective").textContent =

        `Find ${requiredKeys} golden keys and unlock the exit.`;


    $("bonusHUD").textContent =

        "Blue crystal: +30 sec | Purple crystal: Hint";


    const legend = document.querySelector(".legend");

    if (legend) {

        legend.textContent =
            "▲ You · Gold Key · Blue Time · Purple Hint";

    }


    clearTimeout(toastTimer);


    [
        "menu",
        "pauseMenu",
        "resultMenu",
        "toast"
    ].forEach(id => show(id, false));


    [
        "hud",
        "mapPanel",
        "crosshair"
    ].forEach(id => show(id, true));


    document.activeElement?.blur();


    camera.setAttribute(

        "look-controls",

        "enabled",

        true

    );


    state = "playing";

    drawMap();

}


// ================================================
// MAIN GAME LOOP
// ================================================

function gameLoop(now) {

    const dt = Math.min(

        (now - previousFrame) / 1000,

        0.05

    );


    previousFrame = now;


    if (state === "playing") {

        remaining = Math.max(

            0,

            deadline - performance.now()

        );


        updateTimer();


        if (remaining <= 0) {

            endGame(false);

        } else {

            animateEnvironment(now);

            movePlayer(dt);

            collectKeys();

            collectBonuses();

            checkExit();


            if (state === "playing") {

                drawMap();

                updateBonusHUD();

            }

        }

    }


    requestAnimationFrame(gameLoop);

}


// ================================================
// TIMER AND DASHBOARD
// ================================================

function formatTime(seconds) {

    seconds = Math.max(0, Math.floor(seconds));


    const minutes = String(

        Math.floor(seconds / 60)

    ).padStart(2, "0");


    const secs = String(

        seconds % 60

    ).padStart(2, "0");


    return `${minutes}:${secs}`;

}


function updateTimer() {

    const seconds = Math.ceil(remaining / 1000);

    $("timer").textContent = formatTime(seconds);

    $("timer").classList.toggle(

        "danger",

        seconds <= 30

    );

}


function updateKeys() {

    $("keyCount").textContent =

        `${collected} / ${requiredKeys}`;


    $("keyProgress").style.width =

        `${collected / requiredKeys * 100}%`;

}


function updateBonusHUD() {

    const hintTime = Math.max(

        0,

        Math.ceil((hintUntil - elapsedMs()) / 1000)

    );


    $("bonusHUD").textContent =

        hintTime > 0

            ? `HINT ACTIVE — ${hintTime} sec remaining`

            : "Blue crystal: +30 sec | Purple crystal: Hint";

}


function show(id, visible) {

    $(id).classList.toggle("hidden", !visible);

}


function notify(message) {

    clearTimeout(toastTimer);

    $("toast").textContent = message;

    show("toast", true);


    toastTimer = setTimeout(() => {

        show("toast", false);

    }, 2500);

}


// ================================================
// PAUSE AND RESUME
// ================================================

function pauseGame() {

    if (state !== "playing") return;


    remaining = Math.max(

        0,

        deadline - performance.now()

    );


    if (remaining === 0) {

        endGame(false);

        return;

    }


    state = "paused";

    pressed.clear();


    camera.setAttribute(

        "look-controls",

        "enabled",

        false

    );


    updateTimer();

    show("pauseMenu", true);

}


function resumeGame() {

    if (state !== "paused") return;

    pressed.clear();


    deadline = performance.now() + remaining;


    document.activeElement?.blur();


    camera.setAttribute(

        "look-controls",

        "enabled",

        true

    );


    show("pauseMenu", false);

    state = "playing";

}


// ================================================
// MAIN MENU
// ================================================

function showHome() {

    state = "menu";

    pressed.clear();


    camera.setAttribute(

        "look-controls",

        "enabled",

        false

    );


    [
        "hud",
        "mapPanel",
        "crosshair",
        "pauseMenu",
        "resultMenu",
        "toast"
    ].forEach(id => show(id, false));


    updateLevelOptions();

    $("levelSelect").value = currentLevel;

    updateBest();

    show("menu", true);

}


// ================================================
// HIGH SCORES
// ================================================

function scoreKey(level, difficulty) {

    return `neon-level-${level}-${difficulty}`;

}


function updateBest() {

    const index = Number(

        $("levelSelect").value

    ) || 0;


    const selectedMode = document.querySelector(

        'input[name="difficulty"]:checked'

    ).value;


    const level = LEVELS[index];

    const seconds = level.time + MODES[selectedMode];


    $("levelDetails").textContent =

        `${level.size} × ${level.size} Maze · ` +
        `${level.keys} Keys · ` +
        `${formatTime(seconds)} Time Limit`;


    const best = readStorage(

        scoreKey(index, selectedMode)

    );


    $("bestScore").textContent =

        `PERSONAL BEST — ${best}`;


    const stats = document.querySelectorAll(

        ".visual-stats strong"

    );


    if (stats.length) {

        stats[0].textContent = String(

            level.keys

        ).padStart(2, "0");

    }

}


// ================================================
// GAME OVER, VICTORY AND LEVEL UNLOCKING
// ================================================

function endGame(won) {

    if (state !== "playing") return;


    state = "finished";

    pressed.clear();


    camera.setAttribute(

        "look-controls",

        "enabled",

        false

    );


    sound(won ? "win" : "lose");


    const secondsLeft = Math.floor(

        remaining / 1000

    );


    const elapsed = Math.ceil(

        elapsedMs() / 1000

    );


    const score =

        collected * 100 +

        (won ? 500 + secondsLeft * 5 : 0);


    const storageKey = scoreKey(

        currentLevel,

        mode

    );


    if (won && score > readStorage(storageKey)) {

        saveStorage(storageKey, score);

    }


    // Unlock next level

    if (won && currentLevel < LEVELS.length - 1) {

        unlockedLevel = Math.max(

            unlockedLevel,

            currentLevel + 1

        );


        saveStorage(

            "neon-campaign-level",

            unlockedLevel

        );

    }


    const finalLevel =

        currentLevel === LEVELS.length - 1;


    $("resultTitle").textContent =

        won

            ? finalLevel

                ? "CAMPAIGN COMPLETE!"

                : "LEVEL COMPLETE!"

            : "TIME'S UP!";


    $("resultMessage").textContent =

        won

            ? finalLevel

                ? "Congratulations! You completed the final escape."

                : `${LEVELS[currentLevel + 1].name} is now unlocked!`

            : `You collected ${collected} of ${requiredKeys} keys. Try again!`;


    $("resultScore").textContent = score;

    $("resultTime").textContent = formatTime(elapsed);


    show(

        "nextLevelButton",

        won && !finalLevel

    );


    [
        "hud",
        "mapPanel",
        "crosshair",
        "pauseMenu",
        "toast"
    ].forEach(id => show(id, false));


    show("resultMenu", true);

}
>>>>>>> efde5a3326842b812c4efd04f19fd9191738673b
