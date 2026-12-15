<<<<<<< HEAD

// ================================================
// NEON LABYRINTH - VERSION 6.0
// MOBILE, AUDIO SETTINGS AND VR CONTROLS
// ================================================

(() => {

    if (!window.AFRAME) return;

    let scene;
    let vrHUD;

    let xrTriggerPressed = false;
    let snapTurnReady = true;

    let vrSupported = false;
    let lastVRText = "";

    const touchPointers = new Map();


    // ============================================
    // AUDIO SETTINGS
    // ============================================

    function createAudioSettings() {

        const settings = document.createElement("div");

        settings.id = "audioSettings";

        settings.innerHTML = `
            <div class="settings-title">
                AUDIO SETTINGS
            </div>

            <div class="volume-row">

                <span>Volume</span>

                <input
                    id="volumeSlider"
                    type="range"
                    min="0"
                    max="100"
                    value="50"
                    aria-label="Game volume">

                <span id="volumeValue">50%</span>

            </div>

            <div class="settings-options">

                <label>
                    <input type="checkbox" id="muteAudio">
                    Mute
                </label>

                <label>
                    <input type="checkbox" id="ambientAudio">
                    Background ambience
                </label>

            </div>
        `;

        const anchor =

            document.getElementById("audioStatus") ||

            document.getElementById("startButton");

        anchor.insertAdjacentElement("afterend", settings);


        document.getElementById("volumeSlider")
            .addEventListener("input", event => {

                const value = Number(event.target.value);

                window.gameAudio?.setVolume(value / 100);

                document.getElementById("volumeValue")
                    .textContent = `${value}%`;

            });


        document.getElementById("muteAudio")
            .addEventListener("change", event => {

                window.gameAudio?.setMuted(
                    event.target.checked
                );

            });


        document.getElementById("ambientAudio")
            .addEventListener("change", async event => {

                await window.initializeAudio?.();

                window.gameAudio?.setAmbience(
                    event.target.checked
                );

            });

    }


    // ============================================
    // GAME TUTORIAL
    // ============================================

    function createTutorial() {

        const tutorial = document.createElement("details");

        tutorial.id = "gameTutorial";

        tutorial.innerHTML = `
            <summary>HOW TO PLAY</summary>

            <div class="tutorial-content">

                <p>01. Explore the futuristic maze.</p>

                <p>02. Approach golden keys to collect them.</p>

                <p>03. Collect blue crystals for extra time.</p>

                <p>04. Purple crystals reveal hidden keys.</p>

                <p>05. Find the green portal to escape.</p>

                <p>06. Complete missions to unlock levels.</p>

                <hr>

                <p><b>Desktop:</b> WASD / Arrow keys,
                drag mouse to look around.</p>

                <p><b>Mobile:</b> Movement buttons and
                swipe the scene to look around.</p>

                <p><b>VR:</b> Thumbstick movement,
                right stick to turn and trigger to pause.</p>

            </div>
        `;

        document.getElementById("audioSettings")
            .insertAdjacentElement("afterend", tutorial);

    }


    // ============================================
    // MOBILE MOVEMENT CONTROLS
    // ============================================

    function createMobileControls() {

        const controls = document.createElement("div");

        controls.id = "mobileControls";

        controls.className = "hidden";

        controls.innerHTML = `
            <div class="movement-pad">

                <button
                    class="move-up"
                    data-key="KeyW"
                    aria-label="Move forward">▲</button>

                <button
                    class="move-left"
                    data-key="KeyA"
                    aria-label="Move left">◀</button>

                <button
                    class="move-down"
                    data-key="KeyS"
                    aria-label="Move backward">▼</button>

                <button
                    class="move-right"
                    data-key="KeyD"
                    aria-label="Move right">▶</button>

            </div>

            <button id="mobilePause"
                    aria-label="Pause game">
                Ⅱ
            </button>
        `;

        document.body.appendChild(controls);


        controls.querySelectorAll("[data-key]")
            .forEach(button => {

                button.addEventListener(
                    "pointerdown",
                    event => {

                        event.preventDefault();

                        if (state !== "playing") return;

                        const key = button.dataset.key;

                        button.setPointerCapture(
                            event.pointerId
                        );

                        touchPointers.set(

                            event.pointerId,

                            key

                        );

                        pressed.add(key);

                        button.classList.add("active");

                    }
                );


                function release(event) {

                    const key = touchPointers.get(
                        event.pointerId
                    );

                    if (!key) return;

                    touchPointers.delete(event.pointerId);

                    if (![...touchPointers.values()]
                        .includes(key)) {

                        pressed.delete(key);

                    }

                    button.classList.remove("active");

                }


                button.addEventListener("pointerup", release);

                button.addEventListener("pointercancel", release);

                button.addEventListener(
                    "lostpointercapture",
                    release
                );

            });


        document.getElementById("mobilePause").onclick =

            () => {

                releaseMobileControls();

                pauseGame();

            };

    }


    function releaseMobileControls() {

        touchPointers.forEach(key => pressed.delete(key));

        touchPointers.clear();

        document.querySelectorAll(".movement-pad button")
            .forEach(button => {

                button.classList.remove("active");

            });

    }


    // ============================================
    // VR ENTRY BUTTON
    // ============================================

    function createVRButton() {

        const button = document.createElement("button");

        button.id = "enterVRButton";

        button.textContent = "VR SUPPORT CHECK";

        button.disabled = true;

        document.getElementById("hud").appendChild(button);


        if (!window.isSecureContext || !navigator.xr) {

            button.textContent = "VR NOT AVAILABLE";

            return;

        }


        navigator.xr.isSessionSupported("immersive-vr")

            .then(supported => {

                vrSupported = supported;

                button.disabled = !supported;

                button.textContent = supported

                    ? "ENTER VR MODE"

                    : "NO VR HEADSET DETECTED";

            })

            .catch(() => {

                button.textContent = "VR UNAVAILABLE";

            });


        button.onclick = () => {

            if (!vrSupported) return;

            try {

                Promise.resolve(scene.enterVR())
                    .catch(error => {

                        console.error("VR error:", error);

                        notify("Unable to enter VR mode.");

                    });

            } catch (error) {

                console.error(error);

                notify("Unable to enter VR mode.");

            }

        };

    }


    // ============================================
    // VR DASHBOARD
    // ============================================

    function createVRHUD() {

        vrHUD = document.createElement("a-entity");

        vrHUD.setAttribute("position", "0 -0.35 -1.3");

        vrHUD.setAttribute("visible", false);


        const background = document.createElement("a-plane");

        background.setAttribute("width", 1.3);

        background.setAttribute("height", 0.48);

        background.setAttribute(
            "material",
            "color: #071321; shader: flat; " +
            "transparent: true; opacity: 0.85; depthTest: false"
        );


        const text = document.createElement("a-text");

        text.id = "vrStatusText";

        text.setAttribute("position", "0 0 0.012");

        text.setAttribute("align", "center");

        text.setAttribute("anchor", "center");

        text.setAttribute("baseline", "center");

        text.setAttribute("color", "#67e8f9");

        text.setAttribute("width", 1.8);

        text.setAttribute("wrap-count", 42);

        text.setAttribute("value", "NEON LABYRINTH");


        vrHUD.appendChild(background);

        vrHUD.appendChild(text);

        document.getElementById("camera")
            .appendChild(vrHUD);

    }


    function inVR() {

        return Boolean(

            scene?.is("vr-mode") &&

            scene.renderer?.xr?.isPresenting

        );

    }


    function updateVRHUD() {

        if (!vrHUD) return;

        const active = inVR();

        vrHUD.object3D.visible = active;

        if (!active) return;

        let message = "";


        if (state === "playing") {

            message =

                `LEVEL ${currentLevel + 1}\n` +

                `KEYS: ${collected}/${requiredKeys}  ` +

                `TIME: ${formatTime(Math.ceil(remaining / 1000))}\n` +

                (

                    collected === requiredKeys

                        ? "EXIT UNLOCKED"

                        : "FIND THE GOLDEN KEYS"

                ) +

                "\nTrigger: Pause";

        } else if (state === "paused") {

            message =

                "MISSION PAUSED\n" +

                "Press trigger to resume";

        } else if (state === "finished") {

            const canAdvance =

                !document.getElementById("nextLevelButton")

                    .classList.contains("hidden");


            message =

                document.getElementById("resultTitle")

                    .textContent +

                "\nScore: " +

                document.getElementById("resultScore")

                    .textContent +

                (

                    canAdvance

                        ? "\nTrigger: Next level"

                        : "\nTrigger: Replay"

                );

        } else {

            message =

                "NEON LABYRINTH\n" +

                "Exit VR to select a mission.";

        }


        if (message !== lastVRText) {

            document.getElementById("vrStatusText")

                ?.setAttribute("value", message);

            lastVRText = message;

        }

    }


    // ============================================
    // VR CONTROLLER INPUT
    // ============================================

    function readStick(source) {

        if (!source?.gamepad) {

            return [0, 0];

        }

        const axes = source.gamepad.axes;

        let x = 0;
        let y = 0;


        if (axes.length >= 4) {

            x = axes[2] || 0;

            y = axes[3] || 0;

        } else if (axes.length >= 2) {

            x = axes[0] || 0;

            y = axes[1] || 0;

        }


        // Thumbstick dead zone

        return [

            Math.abs(x) > 0.2 ? x : 0,

            Math.abs(y) > 0.2 ? y : 0

        ];

    }


    function updateVRControls(dt) {

        if (!inVR()) {

            xrTriggerPressed = false;

            snapTurnReady = true;

            return;

        }


        const session = scene.renderer.xr.getSession();

        if (!session) return;


        const sources = [...session.inputSources]

            .filter(source => source.gamepad);


        const left = sources.find(

            source => source.handedness === "left"

        );


        const right = sources.find(

            source => source.handedness === "right"

        );


        const movementController = left || right || sources[0];


        // Trigger press

        const trigger = sources.some(source =>

            source.gamepad.buttons[0]?.pressed

        );


        if (trigger && !xrTriggerPressed) {

            if (state === "playing") {

                pauseGame();

            } else if (state === "paused") {

                resumeGame();

            } else if (state === "finished") {

                const nextButton =

                    document.getElementById("nextLevelButton");


                if (!nextButton.classList.contains("hidden")) {

                    nextButton.click();

                } else {

                    document.getElementById("playAgainButton")

                        .click();

                }

            }

        }

        xrTriggerPressed = trigger;


        if (state !== "playing") return;


        // THUMBSTICK MOVEMENT

        const [side, forwardAxis] =

            readStick(movementController);

        const forward = -forwardAxis;


        if (side || forward) {

            const direction = getDirection();

            let dx =

                direction.x * forward -

                direction.z * side;

            let dz =

                direction.z * forward +

                direction.x * side;


            const length = Math.hypot(dx, dz);

            const vrSpeed = 1.8;


            if (length > 1) {

                dx /= length;

                dz /= length;

            }


            const p = player.object3D.position;


            const nextX = p.x + dx * vrSpeed * dt;

            const nextZ = p.z + dz * vrSpeed * dt;


            if (canMove(nextX, p.z)) {

                p.x = nextX;

            }


            if (canMove(p.x, nextZ)) {

                p.z = nextZ;

            }

        }


        // RIGHT THUMBSTICK SNAP TURN

        if (left && right) {

            const [turn] = readStick(right);


            if (Math.abs(turn) > 0.7 && snapTurnReady) {

                player.object3D.rotation.y -=

                    Math.sign(turn) * Math.PI / 6;

                snapTurnReady = false;

            }


            if (Math.abs(turn) < 0.25) {

                snapTurnReady = true;

            }

        }

    }


    // ============================================
    // EXTEND CAMERA DIRECTION FOR VR
    // ============================================

    const originalGetDirection = getDirection;

    getDirection = function () {

        if (inVR()) {

            const xrCamera = scene.renderer.xr.getCamera();

            if (xrCamera) {

                const direction = new T.Vector3();

                xrCamera.getWorldDirection(direction);

                direction.y = 0;

                if (direction.lengthSq() > 0.000001) {

                    return direction.normalize();

                }

            }

        }

        return originalGetDirection();

    };


    // Reset VR rig rotation for each new mission

    const originalStartGame = startGame;

    startGame = function (level, difficulty) {

        if (player) {

            player.object3D.rotation.set(0, 0, 0);

        }

        releaseMobileControls();

        snapTurnReady = true;

        return originalStartGame(level, difficulty);

    };


    // ============================================
    // A-FRAME GAME UPDATE LOOP
    // ============================================

    // Disable the old standalone animation loop.
    // A-Frame's tick now updates gameplay.

    gameLoop = function () {};


    AFRAME.registerComponent("advanced-game-loop", {

        tick(time, delta) {

            if (!ready) return;


            const dt = Math.min(

                (delta || 0) / 1000,

                0.05

            );


            updateVRControls(dt);


            if (state === "playing") {

                remaining = Math.max(

                    0,

                    deadline - performance.now()

                );

                updateTimer();


                if (remaining <= 0) {

                    endGame(false);

                } else {

                    animateEnvironment(performance.now());

                    if (!inVR()) {

                        movePlayer(dt);

                    }

                    collectKeys();

                    collectBonuses();

                    checkExit();


                    if (state === "playing") {

                        drawMap();

                        updateBonusHUD();

                    }

                }

            }


            // Start / stop background ambience

            if (state === "playing") {

                window.gameAudio?.startAmbience();

            } else {

                window.gameAudio?.stopAmbience();

            }


            // Mobile button visibility

            const mobile =

                navigator.maxTouchPoints > 0;


            const mobileControls =

                document.getElementById("mobileControls");


            if (mobileControls) {

                const showControls =

                    mobile &&

                    state === "playing" &&

                    !inVR();


                if (!showControls && touchPointers.size) {

                    releaseMobileControls();

                }

                mobileControls.classList.toggle(

                    "hidden",

                    !showControls

                );

            }


            updateVRHUD();

        }

    });


    // ============================================
    // ADD PROFESSIONAL UI STYLES
    // ============================================

    function addStyles() {

        const style = document.createElement("style");

        style.textContent = `

            #audioSettings {

                margin-top: 15px;
                padding: 13px;
                background: #101b30;
                border: 1px solid #304663;
                border-radius: 12px;

            }

            .settings-title {

                font-size: 10px;
                color: #67e8f9;
                font-weight: 700;
                letter-spacing: 2px;
                margin-bottom: 10px;

            }

            .volume-row {

                display: flex;
                align-items: center;
                gap: 10px;
                color: #cbd5e1;
                font-size: 12px;

            }

            #volumeSlider {

                flex: 1;
                min-width: 50px;
                accent-color: #67e8f9;
                cursor: pointer;

            }

            .settings-options {

                display: flex;
                flex-wrap: wrap;
                gap: 15px;
                margin-top: 12px;
                color: #94a3b8;
                font-size: 11px;

            }

            .settings-options input {

                accent-color: #67e8f9;

            }

            #gameTutorial {

                margin-top: 12px;
                padding: 12px;
                background: #101b30;
                border: 1px solid #304663;
                border-radius: 10px;

            }

            #gameTutorial summary {

                color: #67e8f9;
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
                letter-spacing: 1px;

            }

            .tutorial-content {

                color: #cbd5e1;
                font-size: 12px;
                line-height: 1.8;
                margin-top: 10px;

            }

            .tutorial-content hr {

                border: 0;
                border-top: 1px solid #304663;
                margin: 10px 0;

            }

            #enterVRButton {

                margin-top: 10px;
                color: #67e8f9;
                border-color: #426183;

            }

            #mobileControls {

                position: fixed;
                left: 20px;
                right: 20px;
                bottom: 25px;
                display: flex;
                justify-content: space-between;
                align-items: flex-end;
                z-index: 50;
                pointer-events: none;

            }

            .movement-pad {

                display: grid;
                grid-template-columns: repeat(3, 53px);
                grid-template-rows: repeat(2, 53px);
                gap: 6px;
                pointer-events: auto;

            }

            .movement-pad button,
            #mobilePause {

                width: 53px;
                height: 53px;
                background: #101b30dd;
                border: 1px solid #67e8f9;
                color: #67e8f9;
                border-radius: 12px;
                font-size: 23px;
                touch-action: none;
                user-select: none;
                -webkit-user-select: none;

            }

            .movement-pad button.active {

                background: #67e8f9;
                color: #071321;

            }

            .move-up {

                grid-column: 2;
                grid-row: 1;

            }

            .move-left {

                grid-column: 1;
                grid-row: 2;

            }

            .move-down {

                grid-column: 2;
                grid-row: 2;

            }

            .move-right {

                grid-column: 3;
                grid-row: 2;

            }

            #mobilePause {

                pointer-events: auto;

            }

            @media (max-width: 700px) {

                .overlay {

                    padding: 12px;

                }

                .menu-content {

                    padding: 20px;

                }

                #hud {

                    width: min(205px, 53vw);

                }

                #mapPanel {

                    width: min(135px, 36vw);

                }

                .movement-pad {

                    grid-template-columns: repeat(3, 46px);
                    grid-template-rows: repeat(2, 46px);

                }

                .movement-pad button {

                    width: 46px;
                    height: 46px;

                }

            }

        `;

        document.head.appendChild(style);

    }


    // ============================================
    // INITIALIZE ADVANCED CONTROLS
    // ============================================

    document.addEventListener("DOMContentLoaded", () => {

        scene = document.getElementById("gameScene");

        if (!scene) return;


        addStyles();

        createAudioSettings();

        createTutorial();

        createMobileControls();

        createVRButton();

        createVRHUD();


        const version = document.querySelector(".version");

        if (version) {

            version.textContent = "VERSION 6.0";

        }


        scene.setAttribute("advanced-game-loop", "");


        scene.addEventListener("enter-vr", () => {

            pressed.clear();

            releaseMobileControls();

            xrTriggerPressed = true;

            snapTurnReady = true;

        });


        scene.addEventListener("exit-vr", () => {

            pressed.clear();

            xrTriggerPressed = false;

            if (state === "playing") {

                pauseGame();

            }

        });


        window.addEventListener(

            "blur",

            releaseMobileControls

        );

    });

})();
=======

// ================================================
// NEON LABYRINTH - VERSION 6.0
// MOBILE, AUDIO SETTINGS AND VR CONTROLS
// ================================================

(() => {

    if (!window.AFRAME) return;

    let scene;
    let vrHUD;

    let xrTriggerPressed = false;
    let snapTurnReady = true;

    let vrSupported = false;
    let lastVRText = "";

    const touchPointers = new Map();


    // ============================================
    // AUDIO SETTINGS
    // ============================================

    function createAudioSettings() {

        const settings = document.createElement("div");

        settings.id = "audioSettings";

        settings.innerHTML = `
            <div class="settings-title">
                AUDIO SETTINGS
            </div>

            <div class="volume-row">

                <span>Volume</span>

                <input
                    id="volumeSlider"
                    type="range"
                    min="0"
                    max="100"
                    value="50"
                    aria-label="Game volume">

                <span id="volumeValue">50%</span>

            </div>

            <div class="settings-options">

                <label>
                    <input type="checkbox" id="muteAudio">
                    Mute
                </label>

                <label>
                    <input type="checkbox" id="ambientAudio">
                    Background ambience
                </label>

            </div>
        `;

        const anchor =

            document.getElementById("audioStatus") ||

            document.getElementById("startButton");

        anchor.insertAdjacentElement("afterend", settings);


        document.getElementById("volumeSlider")
            .addEventListener("input", event => {

                const value = Number(event.target.value);

                window.gameAudio?.setVolume(value / 100);

                document.getElementById("volumeValue")
                    .textContent = `${value}%`;

            });


        document.getElementById("muteAudio")
            .addEventListener("change", event => {

                window.gameAudio?.setMuted(
                    event.target.checked
                );

            });


        document.getElementById("ambientAudio")
            .addEventListener("change", async event => {

                await window.initializeAudio?.();

                window.gameAudio?.setAmbience(
                    event.target.checked
                );

            });

    }


    // ============================================
    // GAME TUTORIAL
    // ============================================

    function createTutorial() {

        const tutorial = document.createElement("details");

        tutorial.id = "gameTutorial";

        tutorial.innerHTML = `
            <summary>HOW TO PLAY</summary>

            <div class="tutorial-content">

                <p>01. Explore the futuristic maze.</p>

                <p>02. Approach golden keys to collect them.</p>

                <p>03. Collect blue crystals for extra time.</p>

                <p>04. Purple crystals reveal hidden keys.</p>

                <p>05. Find the green portal to escape.</p>

                <p>06. Complete missions to unlock levels.</p>

                <hr>

                <p><b>Desktop:</b> WASD / Arrow keys,
                drag mouse to look around.</p>

                <p><b>Mobile:</b> Movement buttons and
                swipe the scene to look around.</p>

                <p><b>VR:</b> Thumbstick movement,
                right stick to turn and trigger to pause.</p>

            </div>
        `;

        document.getElementById("audioSettings")
            .insertAdjacentElement("afterend", tutorial);

    }


    // ============================================
    // MOBILE MOVEMENT CONTROLS
    // ============================================

    function createMobileControls() {

        const controls = document.createElement("div");

        controls.id = "mobileControls";

        controls.className = "hidden";

        controls.innerHTML = `
            <div class="movement-pad">

                <button
                    class="move-up"
                    data-key="KeyW"
                    aria-label="Move forward">▲</button>

                <button
                    class="move-left"
                    data-key="KeyA"
                    aria-label="Move left">◀</button>

                <button
                    class="move-down"
                    data-key="KeyS"
                    aria-label="Move backward">▼</button>

                <button
                    class="move-right"
                    data-key="KeyD"
                    aria-label="Move right">▶</button>

            </div>

            <button id="mobilePause"
                    aria-label="Pause game">
                Ⅱ
            </button>
        `;

        document.body.appendChild(controls);


        controls.querySelectorAll("[data-key]")
            .forEach(button => {

                button.addEventListener(
                    "pointerdown",
                    event => {

                        event.preventDefault();

                        if (state !== "playing") return;

                        const key = button.dataset.key;

                        button.setPointerCapture(
                            event.pointerId
                        );

                        touchPointers.set(

                            event.pointerId,

                            key

                        );

                        pressed.add(key);

                        button.classList.add("active");

                    }
                );


                function release(event) {

                    const key = touchPointers.get(
                        event.pointerId
                    );

                    if (!key) return;

                    touchPointers.delete(event.pointerId);

                    if (![...touchPointers.values()]
                        .includes(key)) {

                        pressed.delete(key);

                    }

                    button.classList.remove("active");

                }


                button.addEventListener("pointerup", release);

                button.addEventListener("pointercancel", release);

                button.addEventListener(
                    "lostpointercapture",
                    release
                );

            });


        document.getElementById("mobilePause").onclick =

            () => {

                releaseMobileControls();

                pauseGame();

            };

    }


    function releaseMobileControls() {

        touchPointers.forEach(key => pressed.delete(key));

        touchPointers.clear();

        document.querySelectorAll(".movement-pad button")
            .forEach(button => {

                button.classList.remove("active");

            });

    }


    // ============================================
    // VR ENTRY BUTTON
    // ============================================

    function createVRButton() {

        const button = document.createElement("button");

        button.id = "enterVRButton";

        button.textContent = "VR SUPPORT CHECK";

        button.disabled = true;

        document.getElementById("hud").appendChild(button);


        if (!window.isSecureContext || !navigator.xr) {

            button.textContent = "VR NOT AVAILABLE";

            return;

        }


        navigator.xr.isSessionSupported("immersive-vr")

            .then(supported => {

                vrSupported = supported;

                button.disabled = !supported;

                button.textContent = supported

                    ? "ENTER VR MODE"

                    : "NO VR HEADSET DETECTED";

            })

            .catch(() => {

                button.textContent = "VR UNAVAILABLE";

            });


        button.onclick = () => {

            if (!vrSupported) return;

            try {

                Promise.resolve(scene.enterVR())
                    .catch(error => {

                        console.error("VR error:", error);

                        notify("Unable to enter VR mode.");

                    });

            } catch (error) {

                console.error(error);

                notify("Unable to enter VR mode.");

            }

        };

    }


    // ============================================
    // VR DASHBOARD
    // ============================================

    function createVRHUD() {

        vrHUD = document.createElement("a-entity");

        vrHUD.setAttribute("position", "0 -0.35 -1.3");

        vrHUD.setAttribute("visible", false);


        const background = document.createElement("a-plane");

        background.setAttribute("width", 1.3);

        background.setAttribute("height", 0.48);

        background.setAttribute(
            "material",
            "color: #071321; shader: flat; " +
            "transparent: true; opacity: 0.85; depthTest: false"
        );


        const text = document.createElement("a-text");

        text.id = "vrStatusText";

        text.setAttribute("position", "0 0 0.012");

        text.setAttribute("align", "center");

        text.setAttribute("anchor", "center");

        text.setAttribute("baseline", "center");

        text.setAttribute("color", "#67e8f9");

        text.setAttribute("width", 1.8);

        text.setAttribute("wrap-count", 42);

        text.setAttribute("value", "NEON LABYRINTH");


        vrHUD.appendChild(background);

        vrHUD.appendChild(text);

        document.getElementById("camera")
            .appendChild(vrHUD);

    }


    function inVR() {

        return Boolean(

            scene?.is("vr-mode") &&

            scene.renderer?.xr?.isPresenting

        );

    }


    function updateVRHUD() {

        if (!vrHUD) return;

        const active = inVR();

        vrHUD.object3D.visible = active;

        if (!active) return;

        let message = "";


        if (state === "playing") {

            message =

                `LEVEL ${currentLevel + 1}\n` +

                `KEYS: ${collected}/${requiredKeys}  ` +

                `TIME: ${formatTime(Math.ceil(remaining / 1000))}\n` +

                (

                    collected === requiredKeys

                        ? "EXIT UNLOCKED"

                        : "FIND THE GOLDEN KEYS"

                ) +

                "\nTrigger: Pause";

        } else if (state === "paused") {

            message =

                "MISSION PAUSED\n" +

                "Press trigger to resume";

        } else if (state === "finished") {

            const canAdvance =

                !document.getElementById("nextLevelButton")

                    .classList.contains("hidden");


            message =

                document.getElementById("resultTitle")

                    .textContent +

                "\nScore: " +

                document.getElementById("resultScore")

                    .textContent +

                (

                    canAdvance

                        ? "\nTrigger: Next level"

                        : "\nTrigger: Replay"

                );

        } else {

            message =

                "NEON LABYRINTH\n" +

                "Exit VR to select a mission.";

        }


        if (message !== lastVRText) {

            document.getElementById("vrStatusText")

                ?.setAttribute("value", message);

            lastVRText = message;

        }

    }


    // ============================================
    // VR CONTROLLER INPUT
    // ============================================

    function readStick(source) {

        if (!source?.gamepad) {

            return [0, 0];

        }

        const axes = source.gamepad.axes;

        let x = 0;
        let y = 0;


        if (axes.length >= 4) {

            x = axes[2] || 0;

            y = axes[3] || 0;

        } else if (axes.length >= 2) {

            x = axes[0] || 0;

            y = axes[1] || 0;

        }


        // Thumbstick dead zone

        return [

            Math.abs(x) > 0.2 ? x : 0,

            Math.abs(y) > 0.2 ? y : 0

        ];

    }


    function updateVRControls(dt) {

        if (!inVR()) {

            xrTriggerPressed = false;

            snapTurnReady = true;

            return;

        }


        const session = scene.renderer.xr.getSession();

        if (!session) return;


        const sources = [...session.inputSources]

            .filter(source => source.gamepad);


        const left = sources.find(

            source => source.handedness === "left"

        );


        const right = sources.find(

            source => source.handedness === "right"

        );


        const movementController = left || right || sources[0];


        // Trigger press

        const trigger = sources.some(source =>

            source.gamepad.buttons[0]?.pressed

        );


        if (trigger && !xrTriggerPressed) {

            if (state === "playing") {

                pauseGame();

            } else if (state === "paused") {

                resumeGame();

            } else if (state === "finished") {

                const nextButton =

                    document.getElementById("nextLevelButton");


                if (!nextButton.classList.contains("hidden")) {

                    nextButton.click();

                } else {

                    document.getElementById("playAgainButton")

                        .click();

                }

            }

        }

        xrTriggerPressed = trigger;


        if (state !== "playing") return;


        // THUMBSTICK MOVEMENT

        const [side, forwardAxis] =

            readStick(movementController);

        const forward = -forwardAxis;


        if (side || forward) {

            const direction = getDirection();

            let dx =

                direction.x * forward -

                direction.z * side;

            let dz =

                direction.z * forward +

                direction.x * side;


            const length = Math.hypot(dx, dz);

            const vrSpeed = 1.8;


            if (length > 1) {

                dx /= length;

                dz /= length;

            }


            const p = player.object3D.position;


            const nextX = p.x + dx * vrSpeed * dt;

            const nextZ = p.z + dz * vrSpeed * dt;


            if (canMove(nextX, p.z)) {

                p.x = nextX;

            }


            if (canMove(p.x, nextZ)) {

                p.z = nextZ;

            }

        }


        // RIGHT THUMBSTICK SNAP TURN

        if (left && right) {

            const [turn] = readStick(right);


            if (Math.abs(turn) > 0.7 && snapTurnReady) {

                player.object3D.rotation.y -=

                    Math.sign(turn) * Math.PI / 6;

                snapTurnReady = false;

            }


            if (Math.abs(turn) < 0.25) {

                snapTurnReady = true;

            }

        }

    }


    // ============================================
    // EXTEND CAMERA DIRECTION FOR VR
    // ============================================

    const originalGetDirection = getDirection;

    getDirection = function () {

        if (inVR()) {

            const xrCamera = scene.renderer.xr.getCamera();

            if (xrCamera) {

                const direction = new T.Vector3();

                xrCamera.getWorldDirection(direction);

                direction.y = 0;

                if (direction.lengthSq() > 0.000001) {

                    return direction.normalize();

                }

            }

        }

        return originalGetDirection();

    };


    // Reset VR rig rotation for each new mission

    const originalStartGame = startGame;

    startGame = function (level, difficulty) {

        if (player) {

            player.object3D.rotation.set(0, 0, 0);

        }

        releaseMobileControls();

        snapTurnReady = true;

        return originalStartGame(level, difficulty);

    };


    // ============================================
    // A-FRAME GAME UPDATE LOOP
    // ============================================

    // Disable the old standalone animation loop.
    // A-Frame's tick now updates gameplay.

    gameLoop = function () {};


    AFRAME.registerComponent("advanced-game-loop", {

        tick(time, delta) {

            if (!ready) return;


            const dt = Math.min(

                (delta || 0) / 1000,

                0.05

            );


            updateVRControls(dt);


            if (state === "playing") {

                remaining = Math.max(

                    0,

                    deadline - performance.now()

                );

                updateTimer();


                if (remaining <= 0) {

                    endGame(false);

                } else {

                    animateEnvironment(performance.now());

                    if (!inVR()) {

                        movePlayer(dt);

                    }

                    collectKeys();

                    collectBonuses();

                    checkExit();


                    if (state === "playing") {

                        drawMap();

                        updateBonusHUD();

                    }

                }

            }


            // Start / stop background ambience

            if (state === "playing") {

                window.gameAudio?.startAmbience();

            } else {

                window.gameAudio?.stopAmbience();

            }


            // Mobile button visibility

            const mobile =

                navigator.maxTouchPoints > 0;


            const mobileControls =

                document.getElementById("mobileControls");


            if (mobileControls) {

                const showControls =

                    mobile &&

                    state === "playing" &&

                    !inVR();


                if (!showControls && touchPointers.size) {

                    releaseMobileControls();

                }

                mobileControls.classList.toggle(

                    "hidden",

                    !showControls

                );

            }


            updateVRHUD();

        }

    });


    // ============================================
    // ADD PROFESSIONAL UI STYLES
    // ============================================

    function addStyles() {

        const style = document.createElement("style");

        style.textContent = `

            #audioSettings {

                margin-top: 15px;
                padding: 13px;
                background: #101b30;
                border: 1px solid #304663;
                border-radius: 12px;

            }

            .settings-title {

                font-size: 10px;
                color: #67e8f9;
                font-weight: 700;
                letter-spacing: 2px;
                margin-bottom: 10px;

            }

            .volume-row {

                display: flex;
                align-items: center;
                gap: 10px;
                color: #cbd5e1;
                font-size: 12px;

            }

            #volumeSlider {

                flex: 1;
                min-width: 50px;
                accent-color: #67e8f9;
                cursor: pointer;

            }

            .settings-options {

                display: flex;
                flex-wrap: wrap;
                gap: 15px;
                margin-top: 12px;
                color: #94a3b8;
                font-size: 11px;

            }

            .settings-options input {

                accent-color: #67e8f9;

            }

            #gameTutorial {

                margin-top: 12px;
                padding: 12px;
                background: #101b30;
                border: 1px solid #304663;
                border-radius: 10px;

            }

            #gameTutorial summary {

                color: #67e8f9;
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
                letter-spacing: 1px;

            }

            .tutorial-content {

                color: #cbd5e1;
                font-size: 12px;
                line-height: 1.8;
                margin-top: 10px;

            }

            .tutorial-content hr {

                border: 0;
                border-top: 1px solid #304663;
                margin: 10px 0;

            }

            #enterVRButton {

                margin-top: 10px;
                color: #67e8f9;
                border-color: #426183;

            }

            #mobileControls {

                position: fixed;
                left: 20px;
                right: 20px;
                bottom: 25px;
                display: flex;
                justify-content: space-between;
                align-items: flex-end;
                z-index: 50;
                pointer-events: none;

            }

            .movement-pad {

                display: grid;
                grid-template-columns: repeat(3, 53px);
                grid-template-rows: repeat(2, 53px);
                gap: 6px;
                pointer-events: auto;

            }

            .movement-pad button,
            #mobilePause {

                width: 53px;
                height: 53px;
                background: #101b30dd;
                border: 1px solid #67e8f9;
                color: #67e8f9;
                border-radius: 12px;
                font-size: 23px;
                touch-action: none;
                user-select: none;
                -webkit-user-select: none;

            }

            .movement-pad button.active {

                background: #67e8f9;
                color: #071321;

            }

            .move-up {

                grid-column: 2;
                grid-row: 1;

            }

            .move-left {

                grid-column: 1;
                grid-row: 2;

            }

            .move-down {

                grid-column: 2;
                grid-row: 2;

            }

            .move-right {

                grid-column: 3;
                grid-row: 2;

            }

            #mobilePause {

                pointer-events: auto;

            }

            @media (max-width: 700px) {

                .overlay {

                    padding: 12px;

                }

                .menu-content {

                    padding: 20px;

                }

                #hud {

                    width: min(205px, 53vw);

                }

                #mapPanel {

                    width: min(135px, 36vw);

                }

                .movement-pad {

                    grid-template-columns: repeat(3, 46px);
                    grid-template-rows: repeat(2, 46px);

                }

                .movement-pad button {

                    width: 46px;
                    height: 46px;

                }

            }

        `;

        document.head.appendChild(style);

    }


    // ============================================
    // INITIALIZE ADVANCED CONTROLS
    // ============================================

    document.addEventListener("DOMContentLoaded", () => {

        scene = document.getElementById("gameScene");

        if (!scene) return;


        addStyles();

        createAudioSettings();

        createTutorial();

        createMobileControls();

        createVRButton();

        createVRHUD();


        const version = document.querySelector(".version");

        if (version) {

            version.textContent = "VERSION 6.0";

        }


        scene.setAttribute("advanced-game-loop", "");


        scene.addEventListener("enter-vr", () => {

            pressed.clear();

            releaseMobileControls();

            xrTriggerPressed = true;

            snapTurnReady = true;

        });


        scene.addEventListener("exit-vr", () => {

            pressed.clear();

            xrTriggerPressed = false;

            if (state === "playing") {

                pauseGame();

            }

        });


        window.addEventListener(

            "blur",

            releaseMobileControls

        );

    });

})();
>>>>>>> efde5a3326842b812c4efd04f19fd9191738673b
