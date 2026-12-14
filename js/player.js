class Player {
    constructor(camera) {
        this.camera = camera;
        this.camera.position.set(0, 1.6, 8);
        this.speed = CONFIG.playerSpeed;
        this.radius = CONFIG.playerRadius;
        this.euler = new THREE.Euler(0, 0, 0, 'YXZ');
    }

    collidesWithWalls(x, z) {
        // Outer room boundary check
        if (Math.abs(x) >= 18.5 || Math.abs(z) >= 18.5) return true;

        // Check against each maze wall box
        for (let w of CONFIG.mazeWalls) {
            const halfW = w.w / 2 + this.radius;
            const halfD = w.d / 2 + this.radius;

            if (Math.abs(x - w.x) < halfW && Math.abs(z - w.z) < halfD) {
                return true;
            }
        }
        return false;
    }

    update(delta) {
        // FIXED: Input.mouseX already has the sensitivity scale applied in input.js
        if (Input.mouseX !== 0 || Input.mouseY !== 0) {
            this.euler.setFromQuaternion(this.camera.quaternion);
            this.euler.y += Input.mouseX; // Removed duplicate CONFIG.mouseSensitivity multiplication
            this.euler.x += Input.mouseY; // Removed duplicate CONFIG.mouseSensitivity multiplication
            this.euler.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, this.euler.x));
            this.camera.quaternion.setFromEuler(this.euler);
        }
        Input.mouseX = 0;
        Input.mouseY = 0;

        const dir = new THREE.Vector3();
        this.camera.getWorldDirection(dir);
        dir.y = 0;
        dir.normalize();

        const sideDir = new THREE.Vector3(-dir.z, 0, dir.x);
        const moveVector = new THREE.Vector3();

        if (Input.moveForward) moveVector.add(dir);
        if (Input.moveBackward) moveVector.sub(dir);
        if (Input.moveRight) moveVector.add(sideDir);
        if (Input.moveLeft) moveVector.sub(sideDir);

        if (moveVector.lengthSq() > 0) {
            moveVector.normalize();
        }

        const nextX = this.camera.position.x + moveVector.x * this.speed * delta;
        const nextZ = this.camera.position.z + moveVector.z * this.speed * delta;

        // Test X and Z independently so the player slides cleanly along walls
        if (!this.collidesWithWalls(nextX, this.camera.position.z)) {
            this.camera.position.x = nextX;
        }
        if (!this.collidesWithWalls(this.camera.position.x, nextZ)) {
            this.camera.position.z = nextZ;
        }
    }

    getPosition() {
        return this.camera.position;
    }
}