// js/audio.js - Procedural Web Audio API sound engine for sonar horror

class AudioManager {
    constructor() {
        this.ctx = null;
        this.initialized = false;
        this.droneOsc = null;
        this.droneGain = null;
        this.storyBgm = null;
        this.gameBgm = null;
        this.levelScream = null;
        this.warningGlitchAudio = null;
        this.rainNode = null;
    }

    init() {
        if (this.initialized) return;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();
        this.initialized = true;

        // Start low ambient drone hum
        this.startAmbientDrone();
    }

    // 1. Sonar Pulse Sound (Tech ping / sweep)
    playSonarPing() {
        if (!this.initialized) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(220, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, this.ctx.currentTime + 0.35);

        gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.4);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start();
        osc.stop(this.ctx.currentTime + 0.4);
    }

    // 2. Relic Pickup Chime (Magical / Eerie high chime)
    playRelicPickup() {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        [523.25, 659.25, 783.99, 1046.50].forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now + (i * 0.07));
            
            gain.gain.setValueAtTime(0.2, now + (i * 0.07));
            gain.gain.exponentialRampToValueAtTime(0.001, now + (i * 0.07) + 0.4);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now + (i * 0.07));
            osc.stop(now + (i * 0.07) + 0.4);
        });
    }

    // 3. Bible Activation (Deep resonant holy chord)
    playBibleActivate() {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        [110, 220, 329.63].forEach(freq => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, now);
            osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + 1.2);

            gain.gain.setValueAtTime(0.15, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now);
            osc.stop(now + 1.5);
        });
    }

    // 4. Heartbeat thump (When monster is close)
    playHeartbeat() {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(70, now);
        osc.frequency.exponentialRampToValueAtTime(30, now + 0.12);

        gain.gain.setValueAtTime(0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.15);
    }

    // 5. Ominous Ambient Drone
    startAmbientDrone() {
        if (this.droneOsc) return;
        this.droneOsc = this.ctx.createOscillator();
        this.droneGain = this.ctx.createGain();

        this.droneOsc.type = 'sine';
        this.droneOsc.frequency.setValueAtTime(45, this.ctx.currentTime); // Deep hum

        this.droneGain.gain.setValueAtTime(0.03, this.ctx.currentTime);

        this.droneOsc.connect(this.droneGain);
        this.droneGain.connect(this.ctx.destination);
        this.droneOsc.start();
    }

    // Haunting lonely music-box note for Story Mode
    playStoryNote(freq = 293.66) {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.12, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 2.2);
    }

    // Start procedural background thunderstorm rain hiss
    startRain() {
        if (!this.initialized || this.rainNode) return;
        
        const bufferSize = this.ctx.sampleRate * 2;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 450;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.06, this.ctx.currentTime + 1.0);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        noise.start();
        this.rainNode = { noise, gain };
    }

    // Stop rain hiss smoothly
    stopRain() {
        if (!this.rainNode) return;
        this.rainNode.gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.5);
        setTimeout(() => {
            try {
                this.rainNode.noise.stop();
            } catch (e) {}
            this.rainNode = null;
        }, 600);
    }

    // Play downloaded thunder sound file
    playThunderFile() {
        if (!this.initialized) return;
        const thunder = new Audio('thunder.mp3');
        thunder.volume = 0.65;
        thunder.play().catch(e => console.warn("Thunder audio blocked by browser policy:", e));
    }

    // Play surprise / jump-scare sound file
    playSurpriseSound() {
        if (!this.initialized) return;
        const surprise = new Audio('surprise.mp3');
        surprise.volume = 0.75;
        surprise.play().catch(e => console.warn("Surprise audio blocked by browser policy:", e));
    }

    // Play downloaded story BGM file
    playStoryBGM() {
        if (!this.storyBgm) {
            this.storyBgm = new Audio('story-bgm.mp3');
            this.storyBgm.loop = true;
            this.storyBgm.volume = 0.5;
        }
        this.storyBgm.currentTime = 0;
        this.storyBgm.play().catch(e => console.warn("Audio play blocked by browser policy:", e));
    }

    // Stop story BGM cleanly when entering the maze
    stopStoryBGM() {
        if (this.storyBgm) {
            this.storyBgm.pause();
            this.storyBgm.currentTime = 0;
        }
    }

    playGameBGM() {
        if (!this.gameBgm) {
            this.gameBgm = new Audio('eerie.mp3');
            this.gameBgm.loop = true;
            this.gameBgm.volume = 0.35;
        }
        if (this.gameBgm.paused) {
            this.gameBgm.play().catch(e => console.warn("Game audio blocked by browser policy:", e));
        }
    }

    stopGameBGM() {
        if (this.gameBgm) {
            this.gameBgm.pause();
            this.gameBgm.currentTime = 0;
        }
    }

    playLevelScream() {
        if (!this.levelScream) {
            this.levelScream = new Audio('scream.mp3');
            this.levelScream.loop = true;
            this.levelScream.volume = 0.55;
        }

        if (this.levelScream.paused) {
            this.levelScream.currentTime = 0;
            this.levelScream.play().catch((error) => {
                console.warn('Level 4 scream audio could not play:', error);
            });
        }
    }

    stopLevelScream() {
        if (this.levelScream) {
            this.levelScream.pause();
            this.levelScream.currentTime = 0;
        }
    }

    playWarningGlitch() {
        this.stopWarningGlitch();
        if (!this.warningGlitchAudio) {
            this.warningGlitchAudio = new Audio('glitching.mp3');
            this.warningGlitchAudio.volume = 0.7;
        }
        this.warningGlitchAudio.currentTime = 0;
        this.warningGlitchAudio.play().catch((error) => {
            console.warn('Level 4 glitch audio could not play:', error);
        });
    }

    stopWarningGlitch() {
        if (!this.warningGlitchAudio) return;
        this.warningGlitchAudio.pause();
        this.warningGlitchAudio.currentTime = 0;
    }
}