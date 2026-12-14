// js/script.js - Main game loop, win/loss states, and initialization
const audioManager = new AudioManager();

const world = new WorldRenderer();
const player = new Player(world.camera);
const creature = new Creature(world.scene);
const secondCreature = new Creature(world.scene);
secondCreature.mesh.visible = false;
const creatures = [creature, secondCreature];
const pulseManager = new PulseManager(world.scene);
const artifactManager = new ArtifactManager(world.scene);
let hasStarted = false;
let currentLevelIndex = 0;
let hasMovedInCorridor = false;
let levelWarningTimeouts = [];

const storyManager = new StoryManager(audioManager, () => {
    hasStarted = true;
    audioManager.playGameBGM();
    const blocker = document.getElementById('blocker');
    if (blocker) blocker.style.display = 'none';
    Input.requestPointerLock();
});

// Make artifactManager globally accessible
window.artifactManager = artifactManager;

class NunPreviewManager {
    constructor() {
        this.overlay = document.getElementById('nun-preview-overlay');
        this.openButton = document.getElementById('nun-preview-btn');
        this.closeButton = document.getElementById('nun-preview-close');
        this.renderer = null;
        this.scene = null;
        this.camera = null;
        this.model = null;
        this.animationId = null;
        this.dragging = false;
        this.previousX = 0;
        this.rotationY = 0;

        this.openButton.addEventListener('click', (event) => {
            event.stopPropagation();
            this.open();
        });
        this.closeButton.addEventListener('click', (event) => {
            event.stopPropagation();
            this.close();
        });
        this.overlay.addEventListener('pointerdown', (event) => {
            this.dragging = true;
            this.previousX = event.clientX;
            this.overlay.setPointerCapture(event.pointerId);
            this.overlay.style.cursor = 'grabbing';
        });
        this.overlay.addEventListener('pointermove', (event) => {
            if (!this.dragging) return;
            this.rotationY += (event.clientX - this.previousX) * 0.012;
            this.previousX = event.clientX;
        });
        this.overlay.addEventListener('pointerup', () => {
            this.dragging = false;
            this.overlay.style.cursor = 'grab';
        });
        window.addEventListener('resize', () => this.resize());
    }

    open() {
        this.overlay.style.display = 'block';
        if (!this.renderer) this.initPreview();
        this.resize();
        this.animate();
    }

    close() {
        this.overlay.style.display = 'none';
        if (this.animationId) cancelAnimationFrame(this.animationId);
        this.animationId = null;
    }

    initPreview() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
        this.camera.position.set(0, 2.1, 8);
        this.camera.lookAt(0, 1.6, 0);

        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        this.renderer.outputEncoding = THREE.sRGBEncoding;
        this.overlay.prepend(this.renderer.domElement);
        this.renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';

        this.scene.add(new THREE.HemisphereLight(0xddeeff, 0x220000, 1.6));
        const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
        keyLight.position.set(4, 7, 5);
        this.scene.add(keyLight);
        const rimLight = new THREE.DirectionalLight(0x991111, 1.4);
        rimLight.position.set(-5, 3, -5);
        this.scene.add(rimLight);

        const loader = new THREE.GLTFLoader();
        loader.load('nun.glb', (gltf) => {
            this.model = gltf.scene;
            this.model.traverse((child) => {
                if (!child.isMesh) return;
                child.frustumCulled = false;
            });

            const bounds = new THREE.Box3().setFromObject(this.model);
            const size = bounds.getSize(new THREE.Vector3());
            const center = bounds.getCenter(new THREE.Vector3());
            if (size.y > 0) {
                const scale = 4.2 / size.y;
                this.model.scale.setScalar(scale);
                this.model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
            }
            this.model.position.y += 0.1;
            this.scene.add(this.model);
        }, undefined, (error) => {
            console.warn('Could not load nun.glb for preview.', error);
        });
    }

    resize() {
        if (!this.renderer) return;
        this.renderer.setSize(this.overlay.clientWidth, this.overlay.clientHeight, false);
        this.camera.aspect = this.overlay.clientWidth / this.overlay.clientHeight;
        this.camera.updateProjectionMatrix();
    }

    animate() {
        if (this.overlay.style.display === 'none') return;
        if (this.model) {
            if (!this.dragging) this.rotationY += 0.006;
            this.model.rotation.y = this.rotationY;
        }
        this.renderer.render(this.scene, this.camera);
        this.animationId = requestAnimationFrame(() => this.animate());
    }
}

const nunPreviewManager = new NunPreviewManager();

// Track previous collected count to detect when a relic is picked up
let prevCollectedCount = artifactManager.collectedCount;
// Track ambient storm thunder timer for the maze
let ambientThunderTimer = Math.random() * 15 + 10; // First thunder 10-25s after entering
// Initialize input once and safely gate pointer lock against game over states
Input.init(world.renderer.domElement, () => !isGameOver && !hasWon);
let hasPlayedSurprise = false;
let isGameOver = false;
let hasWon = false;
let clock = new THREE.Clock();

document.getElementById('blocker').style.display = 'flex';

function restartGame() {
    hasStarted = true;
    audioManager.playGameBGM();
    isGameOver = false;
    hasWon = false;
    prevCollectedCount = 0;
    hasPlayedSurprise = false;
    ambientThunderTimer = Math.random() * 15 + 10; // Reset storm timer
    loadLevel(currentLevelIndex);
    pulseManager.reset();

    const blocker = document.getElementById('blocker');
    const msg = document.getElementById('game-message');
    if (msg) msg.style.display = 'none';
    if (blocker) blocker.style.display = 'none';

    Input.requestPointerLock();
}

function loadLevel(levelIndex) {
    audioManager.stopLevelScream();
    currentLevelIndex = levelIndex;
    const level = CONFIG.levels[levelIndex];
    hasMovedInCorridor = false;

    world.loadLevel(levelIndex);
    artifactManager.reset(levelIndex);
    player.camera.position.set(level.playerStart.x, level.playerStartHeight || 1.6, level.playerStart.z);
    player.camera.quaternion.identity();
    player.camera.rotation.y = level.playerStartYaw || 0;
    creatures.forEach((nun, index) => {
        nun.reset();
        const spawn = index === 0 ? level.creatureSpawn : level.secondCreatureSpawn;
        nun.mesh.visible = Boolean(spawn);
        if (spawn) {
            nun.mesh.position.set(spawn.x, 0, spawn.z);
            nun.targetPos = nun.getRandomPatrolPoint();
        }
    });

    CONFIG.creaturePatrolSpeed = 1.0 * level.speedScale;
    CONFIG.creatureHuntSpeed = 1.0 * level.speedScale;
    CONFIG.creatureHearingRange = 28 * level.hearingScale;

    const levelName = document.getElementById('level-name');
    if (levelName) levelName.innerText = level.name;
    const levelContainer = document.getElementById('level-container');
    if (levelContainer) levelContainer.firstChild.textContent = `LEVEL ${levelIndex + 1}: `;
    if (levelIndex === 3) {
        audioManager.playLevelScream();
        showLevel4Warning();
    } else {
        hideLevel4Warning();
    }

    prevCollectedCount = 0;
}

function showLevel4Warning() {
    hideLevel4Warning();
    const overlay = document.getElementById('level4-warning');
    const text = document.getElementById('level4-warning-text');
    if (!overlay || !text) return;

    text.textContent = 'DONT TURN BACK';
    overlay.classList.add('visible');
    overlay.setAttribute('aria-hidden', 'false');
    audioManager.playWarningGlitch();
    levelWarningTimeouts.push(setTimeout(() => {
        text.textContent = 'RUN';
    }, 1400));
    levelWarningTimeouts.push(setTimeout(hideLevel4Warning, 2350));
}

function hideLevel4Warning() {
    for (const timeout of levelWarningTimeouts) clearTimeout(timeout);
    levelWarningTimeouts = [];
    audioManager.stopWarningGlitch();
    const overlay = document.getElementById('level4-warning');
    const text = document.getElementById('level4-warning-text');
    if (overlay) {
        overlay.classList.remove('visible');
        overlay.setAttribute('aria-hidden', 'true');
    }
    if (text) text.textContent = '';
}

function isNunWaitingForMovement() {
    const level = CONFIG.levels[currentLevelIndex];
    return Boolean(level.creatureDormantUntilPlayerMoves && !hasMovedInCorridor);
}

function triggerGameOver(reason) {
    hideLevel4Warning();
    audioManager.stopLevelScream();
    audioManager.stopGameBGM();
    isGameOver = true;
    document.exitPointerLock();

    const blocker = document.getElementById('blocker');
    const msg = document.getElementById('game-message');
    if (msg) {
        msg.innerText = reason;
        msg.style.display = 'block';
    }
    if (blocker) blocker.style.display = 'flex';
}

// Allow clicking blocker to start the game initially or restart when game over/won
document.getElementById('blocker').addEventListener('click', () => {
    audioManager.init(); // Unlock and start Web Audio context on user click

    if (isGameOver || hasWon) {
        if (hasWon && currentLevelIndex < CONFIG.levels.length - 1) {
            hasWon = false;
            loadLevel(currentLevelIndex + 1);
            hasStarted = true;
            isGameOver = false;
            audioManager.playGameBGM();
            const blocker = document.getElementById('blocker');
            if (blocker) blocker.style.display = 'none';
            Input.requestPointerLock();
        } else {
            currentLevelIndex = 0;
            restartGame();
        }
    } else {
        hasStarted = true;
        audioManager.playGameBGM();
        const blocker = document.getElementById('blocker');
        if (blocker) blocker.style.display = 'none';
        Input.requestPointerLock();
    }
});

document.getElementById('level-4-btn').addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    audioManager.init();
    currentLevelIndex = 3;
    restartGame();
});

function gameLoop() {
    requestAnimationFrame(gameLoop);

    const delta = Math.min(clock.getDelta(), 0.1); // Cap delta to prevent freezing on large time jumps

    if (hasStarted && !isGameOver && !hasWon) {
        ambientThunderTimer -= delta;
        if (ambientThunderTimer <= 0) {
            audioManager.playThunderFile();
            ambientThunderTimer = Math.random() * 25 + 20; // Random rumble every 20-45 seconds
        }

        // Handle Pulse input with battery check
        if (Input.consumePulse()) {
            pulseManager.trigger(player.getPosition(), false);
            audioManager.playSonarPing(); // Play procedural sonar ping!
        }

        // Handle Pebble Throw input
        if (Input.consumeThrow()) {
            const lookDir = new THREE.Vector3();
            world.camera.getWorldDirection(lookDir);
            pulseManager.throwPebble(player.getPosition(), lookDir);
            audioManager.playSonarPing(); // Pebble creates a small ping too
        }

        // Handle Bible activation (Press 'B')
        if (Input.useBible()) {
            if (artifactManager.tryActivateBible()) {
                audioManager.playBibleActivate(); // Play deep holy chord!
                const msg = document.getElementById('game-message');
                if (msg) {
                    msg.style.color = '#ff3333';
                    msg.innerText = "HOLY BIBLE UNLEASHED! SHE IS FROZEN FOR 10s";
                    msg.style.display = 'block';
                    setTimeout(() => { if (!isGameOver && !hasWon) msg.style.display = 'none'; }, 2500);
                }
            }
        }

        player.update(delta);
        if (isNunWaitingForMovement()) {
            const start = CONFIG.levels[currentLevelIndex].playerStart;
            const dx = player.getPosition().x - start.x;
            const dz = player.getPosition().z - start.z;
            if (dx * dx + dz * dz > 0.01) hasMovedInCorridor = true;
        }
        pulseManager.update(delta);
        artifactManager.update(delta, player.getPosition());

        // Check if a relic or Bible was just collected to play chime sound
        if (artifactManager.collectedCount > prevCollectedCount) {
            audioManager.playRelicPickup();
            prevCollectedCount = artifactManager.collectedCount;
        }

        // GET PULSES HERE SO IT'S DEFINED FOR CREATURE, RELICS, AND ENVIRONMENT UPDATES
        const pulses = pulseManager.getPulses();

        // Update sonar visibility for relics and Bible token in artifactManager
        artifactManager.updateVisibility(pulses);

        // If the Bible is active, the nun is frozen in fear!
        const isNunFrozen = artifactManager.isBibleActive;
        const activeNuns = currentLevelIndex === 2 ? creatures : [creature];
        for (const nun of activeNuns) {
            if (!isNunFrozen && !isNunWaitingForMovement()) nun.update(delta, player.getPosition(), pulses);
            nun.updateVisibility(pulses, player.getPosition());
        }

        world.updateEnvironment(pulses, player.getPosition(), delta);
        world.updateExitDoor(artifactManager.allCollected(), delta);

        // Check if player collided with the creature (only if not frozen)
        if (!isNunFrozen && !isNunWaitingForMovement() &&
            activeNuns.some((nun) => nun.checkCollision(player.getPosition()))) {
            triggerGameOver("SHE CAUGHT YOU! GAME OVER");
        }

        // Check if player reached the active level exit
        const activeLevel = CONFIG.levels[currentLevelIndex];
        const distToExit = player.getPosition().distanceTo(
            new THREE.Vector3(activeLevel.exit.x, 1.6, activeLevel.exit.z)
        );
        if (distToExit < 1.8) {
            if (artifactManager.allCollected()) {
                hasWon = true;
                hideLevel4Warning();
                audioManager.stopLevelScream();
                audioManager.stopGameBGM();
                document.exitPointerLock();
                const blocker = document.getElementById('blocker');
                const msg = document.getElementById('game-message');
                if (msg) {
                    msg.style.color = '#00ff55';
                    if (currentLevelIndex < CONFIG.levels.length - 1) {
                        msg.innerText = `LEVEL CLEARED: ${activeLevel.name} — CLICK TO ENTER ${CONFIG.levels[currentLevelIndex + 1].name}`;
                    } else {
                        msg.innerText = `YOU ESCAPED ALL ${CONFIG.levels.length} LEVELS WITH EVERY HORCRUX! YOU WIN!`;
                    }
                    msg.style.display = 'block';
                }
                if (blocker) blocker.style.display = 'flex';
            } else {
                const msg = document.getElementById('game-message');
                if (msg && msg.style.display !== 'block') {
                    msg.style.color = '#ff3333';
                    msg.innerText = "DOOR SEALED. HORCRUXES COLLECTED: " + artifactManager.collectedCount + "/" + artifactManager.totalArtifacts;
                    msg.style.display = 'block';
                    setTimeout(() => { 
                        if (!isGameOver && !hasWon) msg.style.display = 'none'; 
                    }, 1500);
                }
            }
        }

        // Update HUD elements
        const pebbleEl = document.getElementById('pebble-count');
        if (pebbleEl) pebbleEl.innerText = pulseManager.remainingPebbles;

        const sonarBar = document.getElementById('sonar-bar');
        if (sonarBar) {
            const pct = (pulseManager.energy / pulseManager.maxEnergy) * 100;
            sonarBar.style.width = `${pct}%`;
            
            if (pulseManager.isShortCircuited) {
                sonarBar.style.background = '#ff1a1a';
            } else {
                sonarBar.style.background = '#00f0ff';
            }
        }
    }

    // Update Panic Vignette & Heartbeat Tunnel Vision
    // Update Panic Vignette & Heartbeat Tunnel Vision
    const vignette = document.getElementById('panic-vignette');
    if (hasStarted && !isGameOver && !hasWon && vignette) {
        const activeNuns = currentLevelIndex === 2 ? creatures : [creature];
        const nearestNun = activeNuns.reduce((nearest, nun) =>
            player.getPosition().distanceTo(nun.mesh.position) <
            player.getPosition().distanceTo(nearest.mesh.position) ? nun : nearest
        );
        const distToCreature = isNunWaitingForMovement()
            ? Infinity
            : player.getPosition().distanceTo(nearestNun.mesh.position);

        // Get player's forward view direction
        const playerDir = new THREE.Vector3();
        world.camera.getWorldDirection(playerDir);
        playerDir.y = 0;
        playerDir.normalize();

        // Get direction vector from player to creature
        const toCreature = new THREE.Vector3().subVectors(nearestNun.mesh.position, player.getPosition());
        toCreature.y = 0;
        toCreature.normalize();

        // Dot product: 1.0 = directly in front, -1.0 = directly behind
        const alignment = playerDir.dot(toCreature);

        // Play surprise.mp3 if she is close (within 6 meters) and right in front (> 0.6) or behind (< -0.6)
        const isRightInFrontOrBack = alignment > 0.6 || alignment < -0.6;

        if (distToCreature < 6.0 && isRightInFrontOrBack) {
            if (!hasPlayedSurprise) {
                audioManager.playSurpriseSound();
                hasPlayedSurprise = true; // Play only once per encounter
            }
        } else if (distToCreature > 9.0) {
            // Reset trigger once she backs away so it can scare you again later
            hasPlayedSurprise = false;
        }

        const isLowBattery = pulseManager.energy < 25;
        const isOverheated = pulseManager.isShortCircuited;
        const isMonsterClose = distToCreature < 7.0;

        if (isOverheated || isMonsterClose || isLowBattery) {
            let intensity = 0.5;
            if (isMonsterClose) {
                intensity = Math.max(intensity, 1 - (distToCreature / 7.0));
                // Play heartbeat thump when monster is close
                if (Math.random() < 0.03) audioManager.playHeartbeat();
            }
            if (isOverheated) {
                intensity = 1.0;
            }
            vignette.style.opacity = intensity;
            vignette.classList.add('panicking');
        } else {
            vignette.style.opacity = 0;
            vignette.classList.remove('panicking');
        }
    }

    if (hasStarted && !isGameOver && !hasWon) world.render();
}

// Start loop
gameLoop();