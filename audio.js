<<<<<<< HEAD

// ========================================
// NEON LABYRINTH - ADVANCED AUDIO SYSTEM
// ========================================

(() => {

    let context = null;
    let masterGain = null;
    let ambienceGain = null;
    let ambienceOscillators = [];

    let volume = 0.5;
    let muted = false;
    let ambienceEnabled = false;
    let ambiencePlaying = false;


    // INITIALIZE AUDIO

    async function unlockAudio() {

        try {

            const AudioClass =
                window.AudioContext ||
                window.webkitAudioContext;

            if (!AudioClass) return false;

            if (!context || context.state === "closed") {

                context = new AudioClass();

                masterGain = context.createGain();

                masterGain.connect(context.destination);

                updateVolume();

            }

            if (context.state !== "running") {

                await context.resume();

            }

            return context.state === "running";

        } catch (error) {

            console.error("Audio error:", error);

            return false;

        }

    }


    // VOLUME CONTROL

    function updateVolume() {

        if (!masterGain || !context) return;

        masterGain.gain.setTargetAtTime(

            muted ? 0 : volume,

            context.currentTime,

            0.05

        );

    }


    function setVolume(value) {

        volume = Math.max(0, Math.min(1, value));

        updateVolume();

    }


    function setMuted(value) {

        muted = Boolean(value);

        updateVolume();

    }


    // GENERATE SOUND NOTES

    function playTone(frequency, duration, delay = 0) {

        if (!context ||
            context.state !== "running") return;

        const oscillator = context.createOscillator();

        const gain = context.createGain();

        const start = context.currentTime + delay;

        oscillator.type = "sine";

        oscillator.frequency.setValueAtTime(
            frequency,
            start
        );

        gain.gain.setValueAtTime(0.0001, start);

        gain.gain.exponentialRampToValueAtTime(

            0.15,

            start + 0.025

        );

        gain.gain.exponentialRampToValueAtTime(

            0.0001,

            start + duration

        );

        oscillator.connect(gain);

        gain.connect(masterGain);

        oscillator.start(start);

        oscillator.stop(start + duration + 0.04);

        oscillator.onended = () => {

            oscillator.disconnect();

            gain.disconnect();

        };

    }


    // GAME SOUND EFFECTS

    const sounds = {

        start: [
            [440, 0.18, 0],
            [660, 0.18, 0.15],
            [880, 0.3, 0.3]
        ],

        key: [
            [659, 0.22, 0],
            [880, 0.22, 0.15],
            [1318, 0.3, 0.3]
        ],

        unlock: [
            [523, 0.2, 0],
            [659, 0.2, 0.18],
            [784, 0.2, 0.36],
            [1047, 0.4, 0.54]
        ],

        win: [
            [523, 0.3, 0],
            [659, 0.3, 0.25],
            [784, 0.3, 0.5],
            [1047, 0.5, 0.75],
            [1318, 0.5, 1.1]
        ],

        lose: [
            [440, 0.3, 0],
            [330, 0.3, 0.25],
            [220, 0.5, 0.5]
        ]

    };


    async function playGameSound(type) {

        const available = await unlockAudio();

        if (!available || !sounds[type]) return;

        sounds[type].forEach(

            ([frequency, duration, delay]) => {

                playTone(frequency, duration, delay);

            }

        );

    }


    // BACKGROUND AMBIENCE

    function startAmbience() {

        if (!context ||
            context.state !== "running" ||
            !ambienceEnabled ||
            ambiencePlaying) return;

        ambienceGain = context.createGain();

        ambienceGain.gain.setValueAtTime(

            0.0001,

            context.currentTime

        );

        ambienceGain.gain.linearRampToValueAtTime(

            0.025,

            context.currentTime + 1.5

        );

        ambienceGain.connect(masterGain);


        [55, 82.41, 110].forEach(frequency => {

            const oscillator =
                context.createOscillator();

            oscillator.type = "sine";

            oscillator.frequency.value = frequency;

            oscillator.connect(ambienceGain);

            oscillator.start();

            ambienceOscillators.push(oscillator);

        });

        ambiencePlaying = true;

    }


    function stopAmbience() {

        if (!ambiencePlaying) return;

        ambienceOscillators.forEach(oscillator => {

            try {

                oscillator.stop();

                oscillator.disconnect();

            } catch {}

        });

        ambienceOscillators = [];

        if (ambienceGain) {

            ambienceGain.disconnect();

            ambienceGain = null;

        }

        ambiencePlaying = false;

    }


    function setAmbience(enabled) {

        ambienceEnabled = Boolean(enabled);

        if (!ambienceEnabled) {

            stopAmbience();

        }

    }


    // EXPORT AUDIO FUNCTIONS

    window.initializeAudio = unlockAudio;

    window.playSound = playGameSound;

    window.gameAudio = {

        setVolume,

        setMuted,

        setAmbience,

        startAmbience,

        stopAmbience

    };


    // ACTIVATE AUDIO USING USER INTERACTION

    document.addEventListener(

        "pointerdown",

        () => unlockAudio(),

        true

    );

    document.addEventListener(

        "keydown",

        () => unlockAudio(),

        true

    );


    // SOUND TEST BUTTON

    document.addEventListener("DOMContentLoaded", () => {

        const startButton =
            document.getElementById("startButton");

        if (!startButton) return;

        const button = document.createElement("button");

        button.id = "testSoundButton";

        button.textContent = "TEST SOUND";

        button.style.marginTop = "10px";

        button.style.color = "#67e8f9";

        startButton.insertAdjacentElement(

            "afterend",

            button

        );


        const status = document.createElement("p");

        status.id = "audioStatus";

        status.style.fontSize = "11px";

        status.style.textAlign = "center";

        status.style.marginTop = "6px";

        button.insertAdjacentElement("afterend", status);


        button.onclick = async () => {

            const available = await unlockAudio();

            if (available) {

                await playGameSound("key");

                status.textContent =
                    "Audio active — listen for the chime.";

                status.style.color = "#4ade80";

            } else {

                status.textContent = "Audio unavailable.";

                status.style.color = "#fb7185";

            }

        };


        startButton.addEventListener(

            "click",

            () => playGameSound("start")

        );

    });

})();
=======

// ========================================
// NEON LABYRINTH - ADVANCED AUDIO SYSTEM
// ========================================

(() => {

    let context = null;
    let masterGain = null;
    let ambienceGain = null;
    let ambienceOscillators = [];

    let volume = 0.5;
    let muted = false;
    let ambienceEnabled = false;
    let ambiencePlaying = false;


    // INITIALIZE AUDIO

    async function unlockAudio() {

        try {

            const AudioClass =
                window.AudioContext ||
                window.webkitAudioContext;

            if (!AudioClass) return false;

            if (!context || context.state === "closed") {

                context = new AudioClass();

                masterGain = context.createGain();

                masterGain.connect(context.destination);

                updateVolume();

            }

            if (context.state !== "running") {

                await context.resume();

            }

            return context.state === "running";

        } catch (error) {

            console.error("Audio error:", error);

            return false;

        }

    }


    // VOLUME CONTROL

    function updateVolume() {

        if (!masterGain || !context) return;

        masterGain.gain.setTargetAtTime(

            muted ? 0 : volume,

            context.currentTime,

            0.05

        );

    }


    function setVolume(value) {

        volume = Math.max(0, Math.min(1, value));

        updateVolume();

    }


    function setMuted(value) {

        muted = Boolean(value);

        updateVolume();

    }


    // GENERATE SOUND NOTES

    function playTone(frequency, duration, delay = 0) {

        if (!context ||
            context.state !== "running") return;

        const oscillator = context.createOscillator();

        const gain = context.createGain();

        const start = context.currentTime + delay;

        oscillator.type = "sine";

        oscillator.frequency.setValueAtTime(
            frequency,
            start
        );

        gain.gain.setValueAtTime(0.0001, start);

        gain.gain.exponentialRampToValueAtTime(

            0.15,

            start + 0.025

        );

        gain.gain.exponentialRampToValueAtTime(

            0.0001,

            start + duration

        );

        oscillator.connect(gain);

        gain.connect(masterGain);

        oscillator.start(start);

        oscillator.stop(start + duration + 0.04);

        oscillator.onended = () => {

            oscillator.disconnect();

            gain.disconnect();

        };

    }


    // GAME SOUND EFFECTS

    const sounds = {

        start: [
            [440, 0.18, 0],
            [660, 0.18, 0.15],
            [880, 0.3, 0.3]
        ],

        key: [
            [659, 0.22, 0],
            [880, 0.22, 0.15],
            [1318, 0.3, 0.3]
        ],

        unlock: [
            [523, 0.2, 0],
            [659, 0.2, 0.18],
            [784, 0.2, 0.36],
            [1047, 0.4, 0.54]
        ],

        win: [
            [523, 0.3, 0],
            [659, 0.3, 0.25],
            [784, 0.3, 0.5],
            [1047, 0.5, 0.75],
            [1318, 0.5, 1.1]
        ],

        lose: [
            [440, 0.3, 0],
            [330, 0.3, 0.25],
            [220, 0.5, 0.5]
        ]

    };


    async function playGameSound(type) {

        const available = await unlockAudio();

        if (!available || !sounds[type]) return;

        sounds[type].forEach(

            ([frequency, duration, delay]) => {

                playTone(frequency, duration, delay);

            }

        );

    }


    // BACKGROUND AMBIENCE

    function startAmbience() {

        if (!context ||
            context.state !== "running" ||
            !ambienceEnabled ||
            ambiencePlaying) return;

        ambienceGain = context.createGain();

        ambienceGain.gain.setValueAtTime(

            0.0001,

            context.currentTime

        );

        ambienceGain.gain.linearRampToValueAtTime(

            0.025,

            context.currentTime + 1.5

        );

        ambienceGain.connect(masterGain);


        [55, 82.41, 110].forEach(frequency => {

            const oscillator =
                context.createOscillator();

            oscillator.type = "sine";

            oscillator.frequency.value = frequency;

            oscillator.connect(ambienceGain);

            oscillator.start();

            ambienceOscillators.push(oscillator);

        });

        ambiencePlaying = true;

    }


    function stopAmbience() {

        if (!ambiencePlaying) return;

        ambienceOscillators.forEach(oscillator => {

            try {

                oscillator.stop();

                oscillator.disconnect();

            } catch {}

        });

        ambienceOscillators = [];

        if (ambienceGain) {

            ambienceGain.disconnect();

            ambienceGain = null;

        }

        ambiencePlaying = false;

    }


    function setAmbience(enabled) {

        ambienceEnabled = Boolean(enabled);

        if (!ambienceEnabled) {

            stopAmbience();

        }

    }


    // EXPORT AUDIO FUNCTIONS

    window.initializeAudio = unlockAudio;

    window.playSound = playGameSound;

    window.gameAudio = {

        setVolume,

        setMuted,

        setAmbience,

        startAmbience,

        stopAmbience

    };


    // ACTIVATE AUDIO USING USER INTERACTION

    document.addEventListener(

        "pointerdown",

        () => unlockAudio(),

        true

    );

    document.addEventListener(

        "keydown",

        () => unlockAudio(),

        true

    );


    // SOUND TEST BUTTON

    document.addEventListener("DOMContentLoaded", () => {

        const startButton =
            document.getElementById("startButton");

        if (!startButton) return;

        const button = document.createElement("button");

        button.id = "testSoundButton";

        button.textContent = "TEST SOUND";

        button.style.marginTop = "10px";

        button.style.color = "#67e8f9";

        startButton.insertAdjacentElement(

            "afterend",

            button

        );


        const status = document.createElement("p");

        status.id = "audioStatus";

        status.style.fontSize = "11px";

        status.style.textAlign = "center";

        status.style.marginTop = "6px";

        button.insertAdjacentElement("afterend", status);


        button.onclick = async () => {

            const available = await unlockAudio();

            if (available) {

                await playGameSound("key");

                status.textContent =
                    "Audio active — listen for the chime.";

                status.style.color = "#4ade80";

            } else {

                status.textContent = "Audio unavailable.";

                status.style.color = "#fb7185";

            }

        };


        startButton.addEventListener(

            "click",

            () => playGameSound("start")

        );

    });

})();
>>>>>>> efde5a3326842b812c4efd04f19fd9191738673b
