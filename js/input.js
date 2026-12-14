// js/input.js - Handles keyboard, mouse movement, pebble throwing, and Bible triggers

class Input {
    static pulseRequested = false;
    static throwRequested = false;
    static biblePressed = false;
    static moveForward = false;
    static moveBackward = false;
    static moveLeft = false;
    static moveRight = false;
    static mouseX = 0;
    static mouseY = 0;
    static domElement = null;
    static isTouchDevice = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

    static init(domElement, canControlCheck) {
        this.domElement = domElement;
        if (this.isTouchDevice) {
            document.body.classList.add('touch-device');
        }

        //the world was a burning hell under the ground its still the same but now its a burning hell above the ground too

        window.addEventListener('keydown', (e) => {
            if (!canControlCheck()) return;

            if (e.code === 'Space') {
                this.pulseRequested = true;
                e.preventDefault();
            }

            switch (e.code) {
                case 'KeyW': case 'ArrowUp': this.moveForward = true; break;
                case 'KeyS': case 'ArrowDown': this.moveBackward = true; break;
                case 'KeyA': case 'ArrowLeft': this.moveLeft = true; break;
                case 'KeyD': case 'ArrowRight': this.moveRight = true; break;
                case 'KeyE': this.throwRequested = true; break;
                case 'KeyB': this.biblePressed = true; break;
            }
        });

        window.addEventListener('keyup', (e) => {
            switch (e.code) {
                case 'KeyW': case 'ArrowUp': this.moveForward = false; break;
                case 'KeyS': case 'ArrowDown': this.moveBackward = false; break;
                case 'KeyA': case 'ArrowLeft': this.moveLeft = false; break;
                case 'KeyD': case 'ArrowRight': this.moveRight = false; break;
            }
        });

        window.addEventListener('mousedown', (e) => {
            if (!canControlCheck()) return;

            if (e.button === 2) { // Right Click = Throw Pebble
                this.throwRequested = true;
            }
        });

        window.addEventListener('contextmenu', (e) => e.preventDefault());

        // Clicking directly on the canvas element locks pointer
        domElement.addEventListener('click', () => {
            if (canControlCheck()) {
                this.requestPointerLock();
            }
        });

        // REMOVED the duplicate blocker listener here. script.js handles the blocker click cleanly.

        document.addEventListener('mousemove', (e) => {
            if (document.pointerLockElement === this.domElement && canControlCheck()) {
                this.mouseX = -e.movementX * 0.002;
                this.mouseY = -e.movementY * 0.002;
            } else {
                this.mouseX = 0;
                this.mouseY = 0;
            }
        });

        if (this.isTouchDevice) {
            let stickPointerId = null;
            let lookPointerId = null;
            let lookX = 0;
            let lookY = 0;
            const stick = document.getElementById('move-stick');
            const thumb = document.getElementById('move-stick-thumb');
            const lookArea = document.getElementById('touch-look-area');

            const resetStick = () => {
                stickPointerId = null;
                this.moveForward = false;
                this.moveBackward = false;
                this.moveLeft = false;
                this.moveRight = false;
                if (thumb) thumb.style.transform = 'translate(-50%, -50%)';
            };

            if (stick && thumb) {
                stick.addEventListener('pointerdown', (e) => {
                    if (!canControlCheck() || stickPointerId !== null) return;
                    e.preventDefault();
                    stickPointerId = e.pointerId;
                    stick.setPointerCapture(e.pointerId);
                });

                stick.addEventListener('pointermove', (e) => {
                    if (e.pointerId !== stickPointerId) return;
                    e.preventDefault();
                    const rect = stick.getBoundingClientRect();
                    const maxOffset = rect.width * 0.32;
                    let dx = e.clientX - (rect.left + rect.width / 2);
                    let dy = e.clientY - (rect.top + rect.height / 2);
                    const distance = Math.hypot(dx, dy);
                    if (distance > maxOffset) {
                        dx = (dx / distance) * maxOffset;
                        dy = (dy / distance) * maxOffset;
                    }

                    thumb.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
                    this.moveLeft = dx < -maxOffset * 0.2;
                    this.moveRight = dx > maxOffset * 0.2;
                    this.moveForward = dy < -maxOffset * 0.2;
                    this.moveBackward = dy > maxOffset * 0.2;
                });

                stick.addEventListener('pointerup', (e) => {
                    if (e.pointerId === stickPointerId) resetStick();
                });
                stick.addEventListener('pointercancel', resetStick);
                stick.addEventListener('lostpointercapture', resetStick);
            }

            if (lookArea) {
                lookArea.addEventListener('pointerdown', (e) => {
                    if (!canControlCheck() || lookPointerId !== null) return;
                    e.preventDefault();
                    lookPointerId = e.pointerId;
                    lookX = e.clientX;
                    lookY = e.clientY;
                    lookArea.setPointerCapture(e.pointerId);
                });

                lookArea.addEventListener('pointermove', (e) => {
                    if (e.pointerId !== lookPointerId) return;
                    e.preventDefault();
                    this.mouseX -= (e.clientX - lookX) * 0.004;
                    this.mouseY -= (e.clientY - lookY) * 0.004;
                    lookX = e.clientX;
                    lookY = e.clientY;
                });

                const resetLook = (e) => {
                    if (e.pointerId === lookPointerId) lookPointerId = null;
                };
                lookArea.addEventListener('pointerup', resetLook);
                lookArea.addEventListener('pointercancel', resetLook);
                lookArea.addEventListener('lostpointercapture', resetLook);
            }

            document.querySelectorAll('[data-touch-action]').forEach((button) => {
                button.addEventListener('pointerdown', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!canControlCheck()) return;

                    switch (button.dataset.touchAction) {
                        case 'pulse': this.pulseRequested = true; break;
                        case 'throw': this.throwRequested = true; break;
                        case 'bible': this.biblePressed = true; break;
                    }
                    button.classList.add('pressed');
                });
                const release = () => button.classList.remove('pressed');
                button.addEventListener('pointerup', release);
                button.addEventListener('pointercancel', release);
                button.addEventListener('lostpointercapture', release);
            });
        }
    }

    static requestPointerLock() {
        if (!this.isTouchDevice && this.domElement && this.domElement.requestPointerLock &&
            document.pointerLockElement !== this.domElement) {
            this.domElement.requestPointerLock();
        }
    }

    static consumePulse() {
        if (this.pulseRequested) {
            this.pulseRequested = false;
            return true;
        }
        return false;
    }

    static consumeThrow() {
        if (this.throwRequested) {
            this.throwRequested = false;
            return true;
        }
        return false;
    }

    static useBible() {
        if (this.biblePressed) {
            this.biblePressed = false;
        
            return true;
        }
        return false;
    }

    static getLookDelta() {
        const dx = this.mouseX;
        const dy = this.mouseY;
        this.mouseX = 0;
        this.mouseY = 0;
        return { x: dx, y: dy };
    }
}