// js/story.js - Tragic & creepy typewriter story sequence with thunderstorm rain effect

class StoryManager {
    constructor(audioManager, onComplete) {
        this.audio = audioManager;
        this.onComplete = onComplete;
        this.overlay = document.getElementById('story-overlay');
        this.textEl = document.getElementById('story-text');
        this.enterBtn = document.getElementById('story-enter-btn');
        this.skipBtn = document.getElementById('story-skip-btn');

        this.isPlaying = false;
        this.typeTimeout = null;
        this.slideTimeout = null;

        // Rain canvas setup
        this.canvas = null;
        this.ctx = null;
        this.drops = [];
        this.animFrameId = null;

        // Load custom nun shadow image asset
        this.nunImage = new Image();
        this.nunImage.src = 'nun-shadow.png';
        this.imageLoaded = false;
        this.nunImage.onload = () => {
            this.imageLoaded = true;
        };

        // Sad, haunting D-minor music-box frequencies
        this.notes = [293.66, 349.23, 440.00, 329.63, 261.63, 220.00];

        // The tragic story slides
        this.slides = [
            "In 1924, Sister Gracy took a vow of silence to tend to the forgotten souls of St. Helen Mary's Abbey...",
            "When the rain sealed the gates from the outside world, no help ever came.",
            "Alone in the pitch black walls, Sister Gracy prayed until her voice withered into nothing.",
            "She died hiding six sacred horcruxes, begging the dark for a single sound of life.",
            "Now, her blind spirit still wanders the hostel... listening for every breath, every footstep, every echo.",
            "There is no light so use your Echolocating power to gather the 3 horcruxes. Keep watching. And never let her catch you!!!",
            "There is a bible that can freeze her for 10 seconds, it can only be used once, but you must find it first." ,
            " Remember !!!  She will hear everything... She is eager to find you... She wants to catch you... So be careful and....",
            "May God Be With You!!!  - JOSHUA"     ];

        this.initRainCanvas();
        this.bindEvents();
    }

    initRainCanvas() {
        // Dynamically create a full-screen canvas for raindrops behind the text
        this.canvas = document.createElement('canvas');
        this.canvas.style.position = 'fixed';
        this.canvas.style.top = '0';
        this.canvas.style.left = '0';
        this.canvas.style.width = '100vw';
        this.canvas.style.height = '100vh';
        this.canvas.style.pointerEvents = 'none';
        this.canvas.style.zIndex = '1';
        this.overlay.style.position = 'relative';
        this.overlay.style.zIndex = '2'; // Ensure text stays above the rain
        this.overlay.insertBefore(this.canvas, this.overlay.firstChild);

        this.ctx = this.canvas.getContext('2d');
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());

        // Initialize a dense storm of 350 raindrops a   cross the entire screen
        for (let i = 0; i < 500; i++) {
            this.drops.push({
                x: Math.random() * window.innerWidth,
                y: Math.random() * window.innerHeight,
                length: Math.random() * 30 + 15, // Longer streaks
                speed: Math.random() * 16 + 10,  // Faster downpour
                opacity: Math.random() * 0.4 + 0.15
            });
        }
    }
    resizeCanvas() {
        if (!this.canvas) return;
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    startRainAnimation() {
        let lightningTimer = Math.random() * 3 + 4; // First strike after 4-7 seconds
        let lightningFlash = 0; // Flash intensity
        let lightningCount = 0; // Track total flashes
        const maxLightnings = 3; // Maximum 3 flashes per story run

        const render = (timestamp) => {
            if (!this.isPlaying) return;
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

            // Handle Lightning Timer (only trigger if under the max limit)
            if (lightningCount < maxLightnings) {
                lightningTimer -= 0.016;
                if (lightningTimer <= 0) {
                    lightningFlash = 1.0; // Trigger flash
                    lightningCount++;
                    
                    // Space out subsequent strikes by 5 to 9 seconds
                    lightningTimer = Math.random() * 4 + 5; 

                    if (this.audio && this.audio.playThunder) {
                        this.audio.playThunderFile(); 
                    }
                }
            }

            // Draw Background Flash if lightning is active
            if (lightningFlash > 0) {
                this.ctx.fillStyle = `rgba(200, 220, 255, ${lightningFlash * 0.35})`;
                this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

                // Draw your custom nun-shadow.png image during lightning flashes!
                this.drawNunSilhouette(lightningFlash);

                lightningFlash -= 0.06; // Fade out flash smoothly
            }

            // Render Rain
            this.ctx.strokeStyle = 'rgba(255, 0, 0, 0.35)';
            this.ctx.lineWidth = 1.2;
            this.ctx.beginPath();

            for (let drop of this.drops) {
                this.ctx.moveTo(drop.x, drop.y);
                this.ctx.lineTo(drop.x - 1.5, drop.y + drop.length);

                drop.y += drop.speed;
                drop.x -= 0.2;

                if (drop.y > this.canvas.height) {
                    drop.y = -20;
                    drop.x = Math.random() * this.canvas.width;
                }
            }
            this.ctx.stroke();
            this.animFrameId = requestAnimationFrame(render);
        };
        render();
    }

drawNunSilhouette(opacity) {
        if (!this.imageLoaded) return;
        
        const cx = this.canvas.width / 2;
        const cy = this.canvas.height / 2;

        this.ctx.save();
        this.ctx.globalAlpha = opacity * 0.9; // Blend opacity with lightning flash

        // Set dimensions for the shadow image on screen
        const imgWidth = 720;
        const imgHeight = (this.nunImage.height / this.nunImage.width) * imgWidth;

        // Draw centered on screen
        this.ctx.drawImage(
            this.nunImage,
            cx - imgWidth / 2,
            cy - imgHeight / 2 - 30,
            imgWidth,
            imgHeight
        );

        this.ctx.restore();
    }

    bindEvents() {
        const storyBtn = document.getElementById('story-btn');
        if (storyBtn) {
            storyBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.start();
            });
        }

        if (this.skipBtn) {
            this.skipBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.finish();
            });
        }

        if (this.enterBtn) {
            this.enterBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.finish();
            });
        }
    }
start() {
        if (this.isPlaying) return; // Prevent restarting if clicked multiple times

    const previewButton = document.getElementById('nun-preview-btn');
    if (previewButton) previewButton.style.display = 'none';

        if (this.audio) {
            this.audio.init();
            this.audio.startRain();       // turn on storm audio hiss!
            this.audio.playStoryBGM();    // downloaded story-bgm.mp3 file!
        }
        this.isPlaying = true;
        this.overlay.style.display = 'flex';
        this.enterBtn.style.display = 'none';
        this.skipBtn.style.display = 'inline-block';
        this.startRainAnimation();
        this.playSlide(0);
    }

    playSlide(index) {
        if (!this.isPlaying) return;

        if (index >= this.slides.length) {
            this.skipBtn.style.display = 'none';
            this.enterBtn.style.display = 'inline-block';
            return;
        }

        if (this.audio && this.audio.playStoryNote) {
            this.audio.playStoryNote(this.notes[index % this.notes.length]);
        }

        const sentence = this.slides[index];
        this.textEl.style.opacity = 1;
        this.textEl.innerHTML = '';

        let charIndex = 0;
        const typeChar = () => {
            if (!this.isPlaying) return;

            if (charIndex < sentence.length) {
                this.textEl.innerHTML += sentence.charAt(charIndex);
                charIndex++;
                this.typeTimeout = setTimeout(typeChar, 42);
            } else {
                this.slideTimeout = setTimeout(() => {
                    if (index < this.slides.length - 1) {
                        this.textEl.style.opacity = 0;
                        setTimeout(() => this.playSlide(index + 1), 850);
                    } else {
                        this.skipBtn.style.display = 'none';
                        this.enterBtn.style.display = 'inline-block';
                    }
                }, 2200);
            }
        };

        typeChar();
    }

    finish() {
        this.isPlaying = false;
        clearTimeout(this.typeTimeout);
        clearTimeout(this.slideTimeout);
        cancelAnimationFrame(this.animFrameId);

        if (this.audio) {
            this.audio.stopRain(); // Fade out storm audio when exiting story
            this.audio.stopStoryBGM();
        }

        this.overlay.style.display = 'none';
        const previewButton = document.getElementById('nun-preview-btn');
        if (previewButton) previewButton.style.display = 'block';

        const blocker = document.getElementById('blocker');

        if (typeof isGameOver !== 'undefined' && isGameOver) {
            if (typeof restartGame === 'function') {
                restartGame();
                return;
            }
        }

        if (blocker) blocker.style.display = 'none';

        if (typeof clock !== 'undefined') {
            clock.getDelta();
        }

        if (typeof world !== 'undefined' && world.renderer && world.renderer.domElement) {
            Input.requestPointerLock();
        }

        if (this.onComplete) this.onComplete();
    }
}