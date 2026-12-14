// js/artifacts.js - Manages collectible relics AND the single tactical Bible token with Sonar Visibility

class ArtifactManager {
    constructor(scene, levelIndex = 0) {
        this.scene = scene;
        this.artifacts = [];
        this.collectedCount = 0;
        this.totalArtifacts = 3;

        // Bible properties
        this.bibleGroup = new THREE.Group();
        this.bibleCollected = false;
        this.bibleUsed = false;
        this.isBibleActive = false;
        this.bibleTimer = 0;

        const level = CONFIG.levels[levelIndex];
        const spawnPositions = level.relics;

        this.initArtifacts(spawnPositions);
        this.initBible(level.bible);
        this.updateHUD();
    }

    initArtifacts(positions) {
        for (let pos of positions) {
            const group = new THREE.Group();
            const material = new THREE.MeshStandardMaterial({
                color: 0xffaa00,
                roughness: 0.3,
                metalness: 0.8,
                emissive: 0xffaa00,
                emissiveIntensity: 0.8
            });
            const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), material);
            mesh.position.y = 0.8;
            group.add(mesh);

            const light = new THREE.PointLight(0xffaa00, 0.5, 3.5);
            light.position.y = 0.8;
            group.add(light);

            group.position.set(pos.x, 0, pos.z);
            group.visible = false; // Start completely invisible in the dark
            this.scene.add(group);

            this.artifacts.push({
                group: group,
                mesh: mesh,
                material: material,
                isCollected: false,
                baseY: 0.8
            });
        }
    }

    initBible(pos) {
        const coverMat = new THREE.MeshStandardMaterial({ color: 0x880000, roughness: 0.5 });
        const pageMat = new THREE.MeshStandardMaterial({ color: 0xffffee, emissive: 0xffd700, emissiveIntensity: 0.4 });

        const bookGroup = new THREE.Group();
        
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.4), coverMat);
        body.position.y = 0.6;
        bookGroup.add(body);

        const pages = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.38), pageMat);
        pages.position.y = 0.6;
        bookGroup.add(pages);

        const light = new THREE.PointLight(0xff0000, 0.8, 4.0);
        light.position.y = 0.8;
        bookGroup.add(light);

        bookGroup.position.set(pos.x, 0, pos.z);
        bookGroup.visible = false; // Start completely invisible in the dark
        this.scene.add(bookGroup);

        this.bibleGroup = bookGroup;
        this.bibleCollected = false;
        this.bibleUsed = false;
    }

    update(delta, playerPos) {
        // Update regular relics animation and collection
        for (let art of this.artifacts) {
            if (art.isCollected) continue;

            art.mesh.rotation.y += delta * 1.5;
            art.mesh.position.y = art.baseY + Math.sin(Date.now() * 0.003) * 0.15;

            const dx = art.group.position.x - playerPos.x;
            const dz = art.group.position.z - playerPos.z;
            if (Math.sqrt(dx * dx + dz * dz) < 1.5) {
                art.isCollected = true;
                this.scene.remove(art.group);
                this.collectedCount++;
                this.updateHUD();
            }
        }

        // Update Bible pickup animation and collection
        if (!this.bibleCollected && this.bibleGroup) {
            this.bibleGroup.rotation.y += delta * 2.0;
            this.bibleGroup.position.y = 0.6 + Math.sin(Date.now() * 0.005) * 0.1;

            const bdx = this.bibleGroup.position.x - playerPos.x;
            const bdz = this.bibleGroup.position.z - playerPos.z;
            if (Math.sqrt(bdx * bdx + bdz * bdz) < 1.5) {
                this.bibleCollected = true;
                this.scene.remove(this.bibleGroup);
                
                const bibleUI = document.getElementById('bible-container');
                if (bibleUI) bibleUI.style.display = 'block';
            }
        }

        // Handle active Bible freeze countdown
        if (this.isBibleActive) {
            this.bibleTimer -= delta;
            if (this.bibleTimer <= 0) {
                this.isBibleActive = false;
                const statusEl = document.getElementById('bible-status');
                if (statusEl) statusEl.innerText = "USED";
            }
        }
    }

    // NEW: Sonar visibility check for relics and Bible token
    updateVisibility(pulses) {
        // Check regular artifacts
        for (let art of this.artifacts) {
            if (art.isCollected) continue;

            let maxIntensity = 0;
            for (let p of pulses) {
                const dist = art.group.position.distanceTo(p.position);
                const ringDiff = Math.abs(dist - p.radius);
                if (ringDiff < 4.0 && p.alpha > 0) {
                    const intensity = (1 - (ringDiff / 4.0)) * p.alpha;
                    maxIntensity = Math.max(maxIntensity, intensity);
                }
            }

            if (maxIntensity > 0.05) {
                art.group.visible = true;
                art.material.emissiveIntensity = maxIntensity * 1.5;
            } else {
                art.group.visible = false;
                art.material.emissiveIntensity = 0;
            }
        }

        // Check Bible token
        if (!this.bibleCollected && this.bibleGroup) {
            let maxIntensity = 0;
            for (let p of pulses) {
                const dist = this.bibleGroup.position.distanceTo(p.position);
                const ringDiff = Math.abs(dist - p.radius);
                if (ringDiff < 4.0 && p.alpha > 0) {
                    const intensity = (1 - (ringDiff / 4.0)) * p.alpha;
                    maxIntensity = Math.max(maxIntensity, intensity);
                }
            }

            if (maxIntensity > 0.05) {
                this.bibleGroup.visible = true;
            } else {
                this.bibleGroup.visible = false;
            }
        }
    }

    tryActivateBible() {
        if (this.bibleCollected && !this.bibleUsed && !this.isBibleActive) {
            this.bibleUsed = true;
            this.isBibleActive = true;
            this.bibleTimer = 10.0; // Freeze nun for 10 seconds!

            const statusEl = document.getElementById('bible-status');
            if (statusEl) {
                statusEl.style.color = '#888888';
                statusEl.innerText = "ACTIVATED (10s)";
            }
            return true;
        }
        return false;
    }

    updateHUD() {
        const countEl = document.getElementById('artifacts-count');
        if (countEl) {
            countEl.textContent = `${this.collectedCount}/${this.totalArtifacts}`;
        }
    }

    allCollected() {
        return this.collectedCount >= this.totalArtifacts;
    }

    reset(levelIndex = 0) {
        for (let art of this.artifacts) {
            if (!art.isCollected) this.scene.remove(art.group);
        }
        this.artifacts = [];
        this.collectedCount = 0;
        this.updateHUD();

        if (!this.bibleCollected && this.bibleGroup) {
            this.scene.remove(this.bibleGroup);
        }
        this.bibleCollected = false;
        this.bibleUsed = false;
        this.isBibleActive = false;
        this.bibleTimer = 0;

        const bibleUI = document.getElementById('bible-container');
        if (bibleUI) bibleUI.style.display = 'none';

        const level = CONFIG.levels[levelIndex];
        const spawnPositions = level.relics;
        this.initArtifacts(spawnPositions);
        this.initBible(level.bible);
    }
}