// js/echolocate.js - Manages sonar energy, recharge, pebbles, and peripheral phantom illusions

class PulseManager {
    constructor(scene) {
        this.scene = scene;
        this.pulses = [];
        this.pebbles = [];
        this.phantoms = []; // Store fleeting phantom illusions
        this.phantomModel = null;
        this.maxPebbles = 3;
        this.remainingPebbles = 3;
        this.throwCooldown = 0;

        // Sonar Battery & Panic Overheat System
        this.maxEnergy = 100;
        this.energy = 100;
        this.pulseCost = 35;
        this.energyRegenRate = 22;
        this.isShortCircuited = false;
        this.shortCircuitTimer = 0;

        if (THREE.GLTFLoader) {
            new THREE.GLTFLoader().load('nun.glb', (gltf) => {
                this.phantomModel = gltf.scene;
                const bounds = new THREE.Box3().setFromObject(this.phantomModel);
                const size = bounds.getSize(new THREE.Vector3());
                const center = bounds.getCenter(new THREE.Vector3());
                if (size.y > 0) {
                    const scale = 3.0 / size.y;
                    this.phantomModel.scale.setScalar(scale);
                    this.phantomModel.position.set(
                        -center.x * scale,
                        -bounds.min.y * scale,
                        -center.z * scale
                    );
                }
            }, undefined, (error) => {
                console.warn('Could not load nun.glb for sonar phantom.', error);
            });
        }
    }

    trigger(pos, isDistraction = false) {
        if (this.isShortCircuited) return false;

        if (!isDistraction && this.energy < this.pulseCost) {
            return false;
        }

        if (!isDistraction) {
            this.energy -= this.pulseCost;
            if (this.energy <= 0) {
                this.isShortCircuited = true;
                this.shortCircuitTimer = 4.0;
            }

            // 20% chance to spawn a terrifying peripheral phantom illusion on manual pulse!
            if (Math.random() < 0.20 && this.phantoms.length === 0) {
                this.spawnPhantom(pos);
            }
        }

        const geometry = new THREE.RingGeometry(0.8, 1.2, 32);
        const material = new THREE.MeshBasicMaterial({
            color: CONFIG.colors.sonarSafe,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 1.0
        });
        const ringMesh = new THREE.Mesh(geometry, material);
        ringMesh.rotation.x = -Math.PI / 2;
        ringMesh.position.set(pos.x, 0.05, pos.z);
        this.scene.add(ringMesh);

        this.pulses.push({
            position: pos.clone(),
            radius: 1.0,
            maxRadius: isDistraction ? CONFIG.pulseMaxRadius * 0.85 : CONFIG.pulseMaxRadius,
            alpha: 1.0,
            mesh: ringMesh,
            alertedCreature: false
        });

        return true;
    }

    spawnPhantom(playerPos) {
        const phantomGroup = new THREE.Group();
        const materials = [];

        if (this.phantomModel) {
            const nun = this.phantomModel.clone(true);
            nun.traverse((child) => {
                if (!child.isMesh) return;
                child.frustumCulled = false;
                const sourceMaterials = Array.isArray(child.material) ? child.material : [child.material];
                const ghostMaterials = sourceMaterials.map((sourceMaterial) => {
                    const material = sourceMaterial.clone();
                    if (material.color) material.color.setHex(0x00f0ff);
                    if (material.emissive) material.emissive.setHex(0x00f0ff);
                    if ('emissiveIntensity' in material) material.emissiveIntensity = 1.5;
                    material.transparent = true;
                    material.opacity = 0.8;
                    material.depthWrite = false;
                    materials.push(material);
                    return material;
                });
                child.material = Array.isArray(child.material) ? ghostMaterials : ghostMaterials[0];
            });
            phantomGroup.add(nun);
        } else {
            const ghostMat = new THREE.MeshBasicMaterial({
                color: 0x00f0ff,
                transparent: true,
                opacity: 0.8,
                depthWrite: false
            });
            materials.push(ghostMat);

            const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.65, 0.5), ghostMat);
            headMesh.position.y = 2.45;
            phantomGroup.add(headMesh);

            const bodyMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.9, 2.2, 6), ghostMat);
            bodyMesh.position.y = 1.1;
            phantomGroup.add(bodyMesh);
        }

        // Position phantom randomly 6 to 12 meters away from the player in the dark
        const angle = Math.random() * Math.PI * 2;
        const dist = 6 + Math.random() * 6;
        phantomGroup.position.set(
            playerPos.x + Math.cos(angle) * dist,
            0,
            playerPos.z + Math.sin(angle) * dist
        );

        this.scene.add(phantomGroup);
        
        this.phantoms.push({
            mesh: phantomGroup,
            materials,
            life: 0.5 // Lives for only half a second (a single flash)
        });
    }

    throwPebble(startPos, direction) {
        if (this.remainingPebbles <= 0 || this.throwCooldown > 0) return false;

        this.remainingPebbles--;
        this.throwCooldown = 5.0;

        const mesh = new THREE.Mesh(
            new THREE.SphereGeometry(0.12, 8, 8),
            new THREE.MeshBasicMaterial({ color: 0x00f0ff })
        );
        mesh.position.copy(startPos);
        this.scene.add(mesh);

        const velocity = direction.clone().normalize().multiplyScalar(14);
        velocity.y = 4.5;

        this.pebbles.push({
            mesh: mesh,
            velocity: velocity,
            bounces: 0
        });

        return true;
    }

    update(delta) {
        if (this.throwCooldown > 0) {
            this.throwCooldown -= delta;
        }

        if (this.isShortCircuited) {
            this.shortCircuitTimer -= delta;
            if (this.shortCircuitTimer <= 0) {
                this.isShortCircuited = false;
            }
        } else {
            this.energy = Math.min(this.maxEnergy, this.energy + this.energyRegenRate * delta);
        }

        // Update phantom illusions (fade out instantly)
        for (let i = this.phantoms.length - 1; i >= 0; i--) {
            let ph = this.phantoms[i];
            ph.life -= delta;
            for (const material of ph.materials) {
                material.opacity = Math.max(0, ph.life * 1.6);
            }

            if (ph.life <= 0) {
                this.scene.remove(ph.mesh);
                for (const material of ph.materials) material.dispose();
                this.phantoms.splice(i, 1);
            }
        }

        // Update expanding sonar rings
        for (let i = this.pulses.length - 1; i >= 0; i--) {
            let p = this.pulses[i];
            p.radius += CONFIG.pulseSpeed * 25 * delta;
            p.alpha -= CONFIG.pulseFadeSpeed * 25 * delta;

            p.mesh.scale.set(p.radius, p.radius, 1);
            p.mesh.material.opacity = Math.max(0, p.alpha);

            if (p.radius >= p.maxRadius || p.alpha <= 0) {
                this.scene.remove(p.mesh);
                p.mesh.geometry.dispose();
                p.mesh.material.dispose();
                this.pulses.splice(i, 1);
            }
        }

        // Update thrown pebbles
         
        for (let i = this.pebbles.length - 1; i >= 0; i--) {
            let pebble = this.pebbles[i];
            pebble.velocity.y -= 18 * delta;
            pebble.mesh.position.addScaledVector(pebble.velocity, delta);

            if (pebble.mesh.position.y <= 0.15) {
                pebble.mesh.position.y = 0.15;
                this.trigger(pebble.mesh.position, true);
                
                pebble.velocity.y *= -0.4;
                pebble.velocity.x *= 0.5;
                pebble.velocity.z *= 0.5;
                pebble.bounces++;
                
            

                if (pebble.bounces >= 2) {
                    this.scene.remove(pebble.mesh);
                    this.pebbles.splice(i, 1);
                }
            }
        }
    }

    getPulses() {
        return this.pulses;
    }

    reset() {
        for (let p of this.pulses) {
            this.scene.remove(p.mesh);
            p.mesh.geometry.dispose();
            p.mesh.material.dispose();
        }
        this.pulses = [];
        for (let ph of this.phantoms) {
            this.scene.remove(ph.mesh);
            for (const material of ph.materials) material.dispose();
        }
        this.phantoms = [];
        for (let p of this.pebbles) {
            this.scene.remove(p.mesh);
        }
        this.pebbles = [];
        this.remainingPebbles = this.maxPebbles;
        this.throwCooldown = 0;
        this.energy = 100;
        this.isShortCircuited = false;
        this.shortCircuitTimer = 0;
    }
}