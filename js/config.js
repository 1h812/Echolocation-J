// js/config.js - 3D World settings and constants

const CONFIG = {
    playerSpeed: 4.0,
    playerRadius: 0.6,
    mouseSensitivity: 0.002,
    
    // Echolocation pulse settings
    pulseMaxRadius: 35,
    pulseSpeed: 1.2,
    pulseFadeSpeed: 0.02,
    
    // Creature AI settings
    creaturePatrolSpeed: 1.0,
    creatureHuntSpeed: 1.0,
    creatureHearingRange: 28,
    creatureRadius: 0.6,
    
    colors: {
        background: 0x020203,
        sonarSafe: 0x00f0ff,
        sonarDanger: 0xff1a1a,
        walls: 0x0a0a0f
    },

    levels: [
        {
            name: "THE FORSAKEN WARD",
            playerStart: { x: 0, z: 8 },
            exit: { x: -15, z: -15 },
            creatureSpawn: { x: 15, z: 14 },
            speedScale: 1,
            hearingScale: 1,
            relics: [{ x: -14, z: 12 }, { x: 14, z: -4 }, { x: -6, z: -14 }],
            bible: { x: 0, z: -8 },
            mazeWalls: [
                { x: 0, z: -12, w: 8, d: 1.5 },
                { x: -10, z: 0, w: 1.5, d: 8 },
                { x: 10, z: 0, w: 1.5, d: 8 },
                { x: -6, z: 8, w: 6, d: 1.5 },
                { x: 6, z: 8, w: 6, d: 1.5 },
                { x: -12, z: -8, w: 1.5, d: 6 },
                { x: 12, z: -8, w: 1.5, d: 6 }
            ]
        },
        {
            name: "THE NUN'S REFECTORY",
            playerStart: { x: 15, z: 15 },
            exit: { x: 15, z: -15 },
            creatureSpawn: { x: -15, z: 15 },
            speedScale: 1.15,
            hearingScale: 1.15,
            relics: [{ x: -14, z: 12 }, { x: 14, z: 8 }, { x: 0, z: -14 }],
            bible: { x: -8, z: 0 },
            mazeWalls: [
                { x: -14, z: 4, w: 10, d: 1.5 },
                { x: 14, z: 4, w: 10, d: 1.5 },
                { x: 0, z: -5, w: 1.5, d: 12 },
                { x: -8, z: -12, w: 8, d: 1.5 },
                { x: 8, z: -12, w: 8, d: 1.5 },
                { x: -15, z: -2, w: 1.5, d: 8 },
                { x: 15, z: -2, w: 1.5, d: 8 },
                { x: 0, z: 10, w: 12, d: 1.5 }
            ]
        },
        {
            name: "THE ABYSSAL CHAPEL",
            playerStart: { x: 0, z: 15 },
            exit: { x: -15, z: -15 },
            creatureSpawn: { x: 15, z: -15 },
            secondCreatureSpawn: { x: -15, z: 15 },
            speedScale: 1.32,
            hearingScale: 1.3,
            relics: [{ x: -14, z: 14 }, { x: 14, z: 14 }, { x: 14, z: -8 }],
            bible: { x: 0, z: 0 },
            mazeWalls: [
                { x: -10, z: 12, w: 1.5, d: 10 },
                { x: 10, z: 12, w: 1.5, d: 10 },
                { x: -10, z: -8, w: 1.5, d: 12 },
                { x: 10, z: -8, w: 1.5, d: 12 },
                { x: 0, z: 6, w: 14, d: 1.5 },
                { x: 0, z: -2, w: 14, d: 1.5 },
                { x: -14, z: 0, w: 1.5, d: 8 },
                { x: 14, z: 0, w: 1.5, d: 8 },
                { x: 0, z: -14, w: 8, d: 1.5 }
            ]
        },
        {
            name: "THE LONG CORRIDOR",
            playerStart: { x: 2.5, z: -15 },
            playerStartHeight: 0.9,
            playerStartYaw: Math.PI / 2,
            exit: { x: -14, z: -15 },
            creatureSpawn: { x: 4.7, z: -15 },
            creatureDormantUntilPlayerMoves: true,
            speedScale: 1.45,
            hearingScale: 1.4,
            relics: [{ x: 0, z: -15 }, { x: -5, z: -15 }, { x: -9, z: -15 }],
            bible: { x: -2, z: -15 },
            mazeWalls: [
                { x: -5, z: -14, w: 20, d: 0.2, collisionOnly: true },
                { x: -5, z: -16, w: 20, d: 0.2, collisionOnly: true }
            ]
        }
    ],

    // Active level layout, updated whenever a level is loaded.
    mazeWalls: []
};