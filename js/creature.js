// js/creature.js - Line-of-sight vision, high-sensitivity acoustic tracking, and boosted chase speed

class Creature {
    constructor(scene) {
        this.group = new THREE.Group();
        this.model = null;
        this.mixer = null;
        this.modelMaterials = [];
        this.proceduralParts = [];

        // Dark fabric material for the main habit
        this.habitMaterial = new THREE.MeshStandardMaterial({
            color: 0x07070a,
            roughness: 0.9,
            metalness: 0.05,
            emissive: new THREE.Color(CONFIG.colors.sonarDanger),
            emissiveIntensity: 0
        });

        // Stark, chilling white material for the wimple/veil
        this.wimpleMaterial = new THREE.MeshStandardMaterial({
            color: 0xe6e6f0,
            roughness: 0.6,
            metalness: 0.1,
            emissive: new THREE.Color(CONFIG.colors.sonarDanger),
            emissiveIntensity: 0
        });

        // 1. Tattered / Flared Main Body (Robes)
        const bodyGeo = new THREE.CylinderGeometry(0.3, 1.1, 2.6, 8);
        this.bodyMesh = new THREE.Mesh(bodyGeo, this.habitMaterial);
        this.bodyMesh.position.y = 1.3;
        this.group.add(this.bodyMesh);
        this.proceduralParts.push(this.bodyMesh);

        // 2. Hunched Shoulders / Shawl overlay
        const shawlGeo = new THREE.ConeGeometry(0.9, 1.0, 8);
        this.shawlMesh = new THREE.Mesh(shawlGeo, this.habitMaterial);
        this.shawlMesh.position.set(0, 2.0, 0);
        this.group.add(this.shawlMesh);
        this.proceduralParts.push(this.shawlMesh);

        // 3. Head & Tight White Wimple
        const headGeo = new THREE.BoxGeometry(0.5, 0.65, 0.5);
        this.headMesh = new THREE.Mesh(headGeo, this.wimpleMaterial);
        this.headMesh.position.set(0, 2.45, 0.05);
        this.group.add(this.headMesh);
        this.proceduralParts.push(this.headMesh);

        // 4. Deep Void Face (Pitch black cavity inside the headdress)
        const faceGeo = new THREE.PlaneGeometry(0.32, 0.4);
        const faceMat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
        const faceMesh = new THREE.Mesh(faceGeo, faceMat);
        faceMesh.position.set(0, 2.42, 0.31);
        this.group.add(faceMesh);
        this.proceduralParts.push(faceMesh);

        // 5. Pale Crucifix hanging on chest
        const crossVert = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, 0.05), this.wimpleMaterial);
        const crossHoriz = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.05), this.wimpleMaterial);
        crossVert.position.set(0, 1.8, 0.32);
        crossHoriz.position.set(0, 1.88, 0.32);
        this.group.add(crossVert);
        this.group.add(crossHoriz);
        this.proceduralParts.push(crossVert, crossHoriz);

        this.mesh = this.group;
        this.mesh.position.copy(this.getRandomSpawnPosition());
        scene.add(this.mesh);

        this.loadModel();

        this.state = 'PATROL'; // 'PATROL', 'PEEK', 'HUNT', or 'SEARCH'
        this.targetPos = this.getRandomPatrolPoint();
        this.alertTimer = 0;
        this.canSeePlayer = false;
        this.floatTime = 0;
        this.peekTimer = 0;

        this.stuckTimer = 0;
        this.lastPos = new THREE.Vector3();
        
        // Tactical predator phase variables
        this.isPhasing = false;
        this.hasUsedAmbushPhase = false;
        this.teleportCooldown = 0;
        this.teleportEffectTimer = 0;
    }

    findTeleportPosition(playerPos) {
        const candidates = [];
        for (let distance = 3.0; distance <= 8.0; distance += 1.0) {
            for (let angleIndex = 0; angleIndex < 16; angleIndex++) {
                const angle = (angleIndex / 16) * Math.PI * 2;
                const x = playerPos.x + Math.cos(angle) * distance;
                const z = playerPos.z + Math.sin(angle) * distance;
                if (!this.collidesWithWalls(x, z) && this.hasLineOfSight(new THREE.Vector3(x, 0, z), playerPos)) {
                    candidates.push(new THREE.Vector3(x, 0, z));
                }
            }
        }

        if (candidates.length === 0) return null;
        candidates.sort((a, b) => b.distanceTo(playerPos) - a.distanceTo(playerPos));
        return candidates[0];
    }

    teleportNearPlayer(playerPos) {
        if (this.teleportCooldown > 0) return false;

        const teleportPos = this.findTeleportPosition(playerPos);
        if (!teleportPos) return false;

        this.mesh.position.set(teleportPos.x, 0, teleportPos.z);
        this.targetPos.set(playerPos.x, 0, playerPos.z);
        this.teleportCooldown = 8.0;
        this.teleportEffectTimer = 0.35;
        this.state = 'HUNT';
        this.alertTimer = 5.0;
        this.hasUsedAmbushPhase = true;
        this.isPhasing = false;
        this.stuckTimer = 0;
        this.lastPos.copy(this.mesh.position);
        return true;
    }

    loadModel() {
        if (!THREE.GLTFLoader) return;

        const loader = new THREE.GLTFLoader();
        loader.load('nun.glb', (gltf) => {
            this.model = gltf.scene;
            this.modelMaterials = [];

            this.model.traverse((child) => {
                if (!child.isMesh) return;
                child.frustumCulled = false;
                const materials = Array.isArray(child.material) ? child.material : [child.material];
                materials.forEach((material) => {
                    if (!material) return;
                    if (material.isMeshStandardMaterial || material.isMeshPhysicalMaterial) {
                        material.emissive = material.emissive || new THREE.Color(0x000000);
                        material.emissiveIntensity = 0;
                    }
                    if (!this.modelMaterials.includes(material)) this.modelMaterials.push(material);
                });
            });

            const bounds = new THREE.Box3().setFromObject(this.model);
            const size = bounds.getSize(new THREE.Vector3());
            const center = bounds.getCenter(new THREE.Vector3());
            if (size.y > 0) {
                const scale = 3.2 / size.y;
                this.model.scale.setScalar(scale);
                this.model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
            }

            this.group.add(this.model);
            this.proceduralParts.forEach((part) => { part.visible = false; });

            if (gltf.animations && gltf.animations.length) {
                this.mixer = new THREE.AnimationMixer(this.model);
                gltf.animations.forEach((clip) => this.mixer.clipAction(clip).play());
            }
        }, undefined, (error) => {
            console.warn('Could not load nun.glb; using fallback nun mesh.', error);
        });
    }

    getRandomSpawnPosition() {
        let x, z;
        let attempts = 0;
        do {
            x = (Math.random() - 0.5) * 30;
            z = (Math.random() - 0.5) * 30;
            attempts++;
        } while ((Math.abs(x) < 5 && Math.abs(z) > 4) || (this.collidesWithWalls(x, z) && attempts < 50));
        return new THREE.Vector3(x, 0, z);
    }

    getRandomPatrolPoint() {
        return new THREE.Vector3(
            (Math.random() - 0.5) * 30,
            0,
            (Math.random() - 0.5) * 30
        );
    }

    collidesWithWalls(x, z) {
        if (Math.abs(x) >= 18.5 || Math.abs(z) >= 18.5) return true;

        for (let w of CONFIG.mazeWalls) {
            const halfW = w.w / 2 + CONFIG.creatureRadius;
            const halfD = w.d / 2 + CONFIG.creatureRadius;

            if (Math.abs(x - w.x) < halfW && Math.abs(z - w.z) < halfD) {
                return true;
            }
        }
        return false;
    }

    hasLineOfSight(pos1, pos2) {
        const dist = pos1.distanceTo(pos2);
        const steps = Math.ceil(dist / 0.5);
        const dir = new THREE.Vector3().subVectors(pos2, pos1).divideScalar(steps);
        
        const checkPos = new THREE.Vector3().copy(pos1);
        for (let i = 1; i < steps; i++) {
            checkPos.add(dir);
            if (Math.abs(checkPos.x) >= 18.5 || Math.abs(checkPos.z) >= 18.5) return false;
            for (let w of CONFIG.mazeWalls) {
                const halfW = w.w / 2;
                const halfD = w.d / 2;
                if (Math.abs(checkPos.x - w.x) < halfW && Math.abs(checkPos.z - w.z) < halfD) {
                    return false;
                }
            }
        }
        return true;
    }

    update(delta, playerPos, pulses) {
        this.floatTime += delta * 5;
        if (this.mixer) this.mixer.update(delta);
        this.teleportCooldown = Math.max(0, this.teleportCooldown - delta);
        this.teleportEffectTimer = Math.max(0, this.teleportEffectTimer - delta);

        // Force scale and upright rotation
        this.mesh.scale.set(1, 1, 1);
        this.mesh.rotation.x = 0;
        this.mesh.rotation.z = 0;

        // 1. VISION CHECK
        const distToPlayer = this.mesh.position.distanceTo(playerPos);
        this.canSeePlayer = (distToPlayer < 22.0) && this.hasLineOfSight(this.mesh.position, playerPos);

        if (this.canSeePlayer) {
            if (this.state === 'PATROL' && distToPlayer > 12.0) {
                this.state = 'PEEK';
                this.peekTimer = 0.6;
                this.targetPos.set(playerPos.x, 0, playerPos.z);
            } else if (this.state !== 'PEEK') {
                this.state = 'HUNT';
                this.targetPos.set(playerPos.x, 0, playerPos.z);
                this.alertTimer = 4.5;
            }
        } else {
            // 2. HIGH-SENSITIVITY ACOUSTIC TRACKING
            for (let p of pulses) {
                const distToSound = this.mesh.position.distanceTo(p.position);
                const ringDiff = Math.abs(distToSound - p.radius);

                if (ringDiff < 5.0 && p.alpha > 0.05 && distToSound < (CONFIG.creatureHearingRange * 1.3)) {
                    p.alertedCreature = true;

                    this.state = 'HUNT';
                    this.targetPos.set(playerPos.x, 0, playerPos.z);
                    this.alertTimer = 5.0;
                }
            }
        }

        // 3. PEEK State Handling
        if (this.state === 'PEEK') {
            const angle = Math.atan2(playerPos.x - this.mesh.position.x, playerPos.z - this.mesh.position.z);
            this.mesh.rotation.y = angle;
            this.mesh.position.y = Math.sin(this.floatTime * 3) * 0.08;

            this.peekTimer -= delta;
            if (this.peekTimer <= 0) {
                this.state = 'HUNT';
                this.alertTimer = 4.0;
            }
            return;
        }

        // 4. Movement Handling (PATROL, HUNT, SEARCH)
        let speed = CONFIG.creaturePatrolSpeed;
        if (this.state === 'SEARCH') speed = CONFIG.creaturePatrolSpeed * 1.5;
        if (this.state === 'HUNT') {
            speed = CONFIG.creatureHuntSpeed * 1.2;
            if (this.canSeePlayer) {
                speed *= 1.4; // Terrifying sprint surge when she has direct line of sight!
            }
        }

        if (this.isPhasing) {
            this.targetPos.set(playerPos.x, 0, playerPos.z);
        } else if (this.state === 'HUNT' && this.canSeePlayer) {
            this.targetPos.set(playerPos.x, 0, playerPos.z);
        }

        const dx = this.targetPos.x - this.mesh.position.x;
        const dz = this.targetPos.z - this.mesh.position.z;
        if (Math.abs(dx) > 0.01 || Math.abs(dz) > 0.01) {
            this.mesh.rotation.y = Math.atan2(dx, dz);
        }

        const dir = new THREE.Vector3(dx, 0, dz);
        const distToTarget = dir.length();

        if (distToTarget > 1.0) {
            dir.normalize();
            const nextX = this.mesh.position.x + dir.x * speed * delta;
            const nextZ = this.mesh.position.z + dir.z * speed * delta;

            let moved = false;
            if (this.isPhasing || !this.collidesWithWalls(nextX, this.mesh.position.z)) {
                this.mesh.position.x = nextX;
                moved = true;
            }
            if (this.isPhasing || !this.collidesWithWalls(this.mesh.position.x, nextZ)) {
                this.mesh.position.z = nextZ;
                moved = true;
            }

            if (this.isPhasing) {
                if (!this.collidesWithWalls(this.mesh.position.x, this.mesh.position.z)) {
                    this.isPhasing = false; 
                }
            }

            const distanceMoved = this.mesh.position.distanceTo(this.lastPos);
            if (!this.isPhasing && (!moved || distanceMoved < 0.03)) {
                this.stuckTimer += delta;
            } else {
                this.stuckTimer = 0;
            }

            if (this.stuckTimer > 0.4) {
                this.stuckTimer = 0;

                if (!this.teleportNearPlayer(playerPos)) {
                    this.state = 'SEARCH';
                    this.targetPos.set(
                        this.mesh.position.x + (Math.random() - 0.5) * 12,
                        0,
                        this.mesh.position.z + (Math.random() - 0.5) * 12
                    );
                    this.alertTimer = 3.0;
                }
            }

            this.lastPos.copy(this.mesh.position);
            this.mesh.position.y = Math.sin(this.floatTime) * 0.12;
        } else {
            if (this.state === 'PATROL') {
                this.targetPos = this.getRandomPatrolPoint();
            } else if (this.state === 'HUNT') {
                this.alertTimer -= delta;
                if (this.alertTimer <= 0 && !this.canSeePlayer) {
                    this.state = 'SEARCH';
                    this.targetPos = new THREE.Vector3(
                        this.mesh.position.x + (Math.random() - 0.5) * 16,
                        0,
                        this.mesh.position.z + (Math.random() - 0.5) * 16
                    );
                    this.alertTimer = 4.0;
                }
            } else if (this.state === 'SEARCH') {
                this.alertTimer -= delta;
                if (this.alertTimer <= 0) {
                    this.state = 'PATROL';
                    this.targetPos = this.getRandomPatrolPoint();
                }
            }
        }
    }

    checkCollision(playerPos) {
        const dx = this.mesh.position.x - playerPos.x;
        const dz = this.mesh.position.z - playerPos.z;
        return Math.sqrt(dx * dx + dz * dz) < 1.4;
    }

    updateVisibility(pulses, playerPos) {
        let maxIntensity = 0;
        for (let p of pulses) {
            const dist = this.mesh.position.distanceTo(p.position);
            const ringDiff = Math.abs(dist - p.radius);
            if (ringDiff < 5.0 && p.alpha > 0) {
                const intensity = (1 - (ringDiff / 5.0)) * p.alpha;
                maxIntensity = Math.max(maxIntensity, intensity);
            }
        }

        if (maxIntensity > 0.05) {
            this.mesh.visible = true;

            const heartbeatPulse = Math.sin(this.floatTime * 15) * 0.5 + 0.5;
            const dynamicIntensity = (maxIntensity * 4.0) + (heartbeatPulse * maxIntensity * 2.0);
            
            this.habitMaterial.emissiveIntensity = dynamicIntensity;
            this.wimpleMaterial.emissiveIntensity = dynamicIntensity * 1.2;

            const eerieColor = new THREE.Color(CONFIG.colors.sonarDanger).lerp(new THREE.Color(0xffffff), heartbeatPulse * 0.4);
            this.habitMaterial.emissive.copy(eerieColor);
            this.wimpleMaterial.emissive.copy(eerieColor);
            this.modelMaterials.forEach((material) => {
                if (material.emissive) {
                    material.emissive.copy(eerieColor);
                    material.emissiveIntensity = dynamicIntensity;
                }
            });
        } else {
            this.mesh.visible = false;
            this.habitMaterial.emissiveIntensity = 0;
            this.wimpleMaterial.emissiveIntensity = 0;
            this.modelMaterials.forEach((material) => {
                if (material.emissive) material.emissiveIntensity = 0;
            });
        }
    }

    reset() {
        this.mesh.position.copy(this.getRandomSpawnPosition());
        this.habitMaterial.emissiveIntensity = 0;
        this.wimpleMaterial.emissiveIntensity = 0;
        this.state = 'PATROL';
        this.targetPos = this.getRandomPatrolPoint();
        this.peekTimer = 0;
        this.stuckTimer = 0;
        this.isPhasing = false;
        this.hasUsedAmbushPhase = false;
        this.canSeePlayer = false;
        this.teleportCooldown = 0;
        this.teleportEffectTimer = 0;
        this.lastPos.set(0, 0, 0);
    }
}