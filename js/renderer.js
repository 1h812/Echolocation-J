class WorldRenderer {
    constructor() {
        this.scene = new THREE.Scene();
        
        // Eerie fog for an abandoned, claustrophobic school atmosphere
        this.scene.background = new THREE.Color(0x020205);
        this.scene.fog = new THREE.FogExp2(0x020205, 0.045);

        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.camera.position.set(0, 1.6, 8);

        this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        document.body.appendChild(this.renderer.domElement);

        this.walls = []; // Store walls for sonar interaction
        this.wallDetails = [];
        this.currentLevelIndex = 0;
        this.corridorModel = null;
        this.corridorMixer = null;
        this.initEnvironment();
        this.loadCorridor();

        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });
    }

    initEnvironment() {
        if (Array.isArray(CONFIG.levels) && CONFIG.levels.length > 0) {
            CONFIG.mazeWalls = CONFIG.levels[0].mazeWalls;
        } else if (!Array.isArray(CONFIG.mazeWalls)) {
            CONFIG.mazeWalls = [];
        }
        this.wallTexture = this.createWallTexture();
        this.wallBumpTexture = this.createWallBumpTexture();
        this.wallDetailMaterial = new THREE.MeshStandardMaterial({
            color: 0x17191f,
            roughness: 0.9,
            metalness: 0.08
        });

        // 1. Sickly, dim ambient moonlight filtering through ruined ceilings
        const ambientLight = new THREE.AmbientLight(0x111622, 0.4);
        this.scene.add(ambientLight);

        // 2. Directional "Cloudy Sky" Top Light
        const topLight = new THREE.DirectionalLight(0x7890a8, 0.6);
        topLight.position.set(0, 30, 0);
        this.scene.add(topLight);

        // Floor
        const floorGeo = new THREE.PlaneGeometry(40, 40);
        const floorMat = new THREE.MeshStandardMaterial({
            color: 0x12141a,
            roughness: 0.85,
            metalness: 0.1
        });
        const floor = new THREE.Mesh(floorGeo, floorMat);
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = 0;
        this.scene.add(floor);

        // Ceiling
        const ceilingGeo = new THREE.PlaneGeometry(40, 40);
        const ceilingMat = new THREE.MeshStandardMaterial({
            color: 0x08090c,
            roughness: 0.9,
            metalness: 0.0
        });
        const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
        ceiling.rotation.x = Math.PI / 2;
        ceiling.position.y = 3.0;
        this.scene.add(ceiling);

        // Build Maze Walls with individual sonar-reactive materials
        for (let w of CONFIG.mazeWalls) {
            if (w.collisionOnly) continue;
            const wallMat = new THREE.MeshStandardMaterial({
                map: this.wallTexture,
                bumpMap: this.wallBumpTexture,
                bumpScale: 0.035,
                roughness: 0.82,
                metalness: 0.15,
                emissive: new THREE.Color(CONFIG.colors.sonarSafe),
                emissiveIntensity: 0
            });

            const wallGeo = new THREE.BoxGeometry(w.w, 3, w.d);
            const wall = new THREE.Mesh(wallGeo, wallMat);
            wall.position.set(w.x, 1.5, w.z);
            this.scene.add(wall);
            this.addWallDetails(w, wall);

            this.walls.push({
                mesh: wall,
                material: wallMat,
                position: wall.position
            });
        }

        // Outer Boundary Walls
        const boundaries = [
            { x: 0, z: -20, w: 40, d: 1 },
            { x: 0, z: 20, w: 40, d: 1 },
            { x: -20, z: 0, w: 1, d: 40 },
            { x: 20, z: 0, w: 1, d: 40 }
        ];

        for (let b of boundaries) {
            const bMat = new THREE.MeshStandardMaterial({
                map: this.wallTexture,
                bumpMap: this.wallBumpTexture,
                bumpScale: 0.035,
                roughness: 0.82,
                metalness: 0.15,
                emissive: new THREE.Color(CONFIG.colors.sonarSafe),
                emissiveIntensity: 0
            });

            const bGeo = new THREE.BoxGeometry(b.w, 3, b.d);
            const bMesh = new THREE.Mesh(bGeo, bMat);
            bMesh.position.set(b.x, 1.5, b.z);
            this.scene.add(bMesh);
            this.addWallDetails(b, bMesh);

            this.walls.push({
                mesh: bMesh,
                material: bMat,
                position: bMesh.position
            });
        }

        // Exit Door (with dynamic golden sparkle material when unlocked)
        const doorGeo = new THREE.BoxGeometry(2, 2.5, 0.2);
        this.exitDoorMaterial = new THREE.MeshStandardMaterial({
            color: 0x332211,
            roughness: 0.5,
            metalness: 0.2,
            emissive: new THREE.Color(0x110800),
            emissiveIntensity: 0.3
        });
        this.exitDoor = new THREE.Mesh(doorGeo, this.exitDoorMaterial);
        this.exitDoor.position.set(-15, 1.25, -15);
        this.scene.add(this.exitDoor);
        this.initSkulls();

        
    }

createWallTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#252932';
        ctx.fillRect(0, 0, 256, 256);

        for (let i = 0; i < 9000; i++) {
            const shade = 32 + Math.floor(Math.random() * 22);
            ctx.fillStyle = `rgba(${shade}, ${shade + 2}, ${shade + 7}, ${0.08 + Math.random() * 0.12})`;
            const size = Math.random() * 2.2;
            ctx.fillRect(Math.random() * 256, Math.random() * 256, size, size);
        }

        // Uneven water marks and old plaster stains.
        for (let i = 0; i < 18; i++) {
            const x = Math.random() * 256;
            const y = Math.random() * 256;
            const radius = 8 + Math.random() * 28;
            const gradient = ctx.createRadialGradient(x, y, 1, x, y, radius);
            gradient.addColorStop(0, 'rgba(8, 10, 12, 0.22)');
            gradient.addColorStop(0.55, 'rgba(18, 20, 22, 0.12)');
            gradient.addColorStop(1, 'rgba(18, 20, 22, 0)');
            ctx.fillStyle = gradient;
            ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
        }

        // Fine cracks and broken plaster seams.
        ctx.strokeStyle = 'rgba(6, 7, 9, 0.38)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 9; i++) {
            let x = Math.random() * 256;
            let y = Math.random() * 256;
            ctx.beginPath();
            ctx.moveTo(x, y);
            for (let segment = 0; segment < 5; segment++) {
                x += (Math.random() - 0.5) * 10;
                y += 5 + Math.random() * 9;
                ctx.lineTo(x, y);
            }
            ctx.stroke();
        }

        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.encoding = THREE.sRGBEncoding;
        texture.anisotropy = 4;
        texture.needsUpdate = true;
        return texture;
    }

    createWallBumpTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, 128, 128);

        for (let i = 0; i < 1800; i++) {
            const shade = 65 + Math.floor(Math.random() * 150);
            ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
            ctx.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 2, 1 + Math.random() * 2);
        }

        ctx.strokeStyle = '#454545';
        ctx.lineWidth = 1;
        for (let i = 0; i < 7; i++) {
            ctx.beginPath();
            ctx.moveTo(Math.random() * 128, Math.random() * 128);
            ctx.lineTo(Math.random() * 128, Math.random() * 128);
            ctx.stroke();
        }

        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.needsUpdate = true;
        return texture;
    }

    addWallDetails(w, wall) {
        const repeatX = Math.max(1, (w.w + w.d) / 4);
        const uvs = wall.geometry.attributes.uv;
        for (let i = 0; i < uvs.count; i++) {
            uvs.setX(i, uvs.getX(i) * repeatX);
        }
        uvs.needsUpdate = true;

        // Worn skirting and a thin crown trim break up the flat wall surfaces.
        const baseboard = new THREE.Mesh(
            new THREE.BoxGeometry(w.w + 0.02, 0.16, w.d + 0.02),
            this.wallDetailMaterial
        );
        baseboard.position.set(wall.position.x, 0.08, wall.position.z);
        this.scene.add(baseboard);
        this.wallDetails.push(baseboard);

        const crown = new THREE.Mesh(
            new THREE.BoxGeometry(w.w + 0.04, 0.10, w.d + 0.04),
            this.wallDetailMaterial
        );
        crown.position.set(wall.position.x, 2.91, wall.position.z);
        this.scene.add(crown);
        this.wallDetails.push(crown);
    }

    loadLevel(levelIndex) {
        if (levelIndex < 0 || levelIndex >= CONFIG.levels.length) return;

        for (let wall of this.walls) {
            this.scene.remove(wall.mesh);
            wall.mesh.geometry.dispose();
            wall.material.dispose();
        }
        for (let detail of this.wallDetails) {
            this.scene.remove(detail);
            detail.geometry.dispose();
        }
        this.walls = [];
        this.wallDetails = [];
        this.currentLevelIndex = levelIndex;

        const level = CONFIG.levels[levelIndex];
        CONFIG.mazeWalls = level.mazeWalls;

        for (let w of level.mazeWalls) {
            if (w.collisionOnly) continue;
            const wallMat = new THREE.MeshStandardMaterial({
                map: this.wallTexture,
                bumpMap: this.wallBumpTexture,
                bumpScale: 0.035,
                roughness: 0.82,
                metalness: 0.15,
                emissive: new THREE.Color(CONFIG.colors.sonarSafe),
                emissiveIntensity: 0
            });
            const wallGeo = new THREE.BoxGeometry(w.w, 3, w.d);
            const wall = new THREE.Mesh(wallGeo, wallMat);
            wall.position.set(w.x, 1.5, w.z);
            this.scene.add(wall);
            this.addWallDetails(w, wall);
            this.walls.push({ mesh: wall, material: wallMat, position: wall.position });
        }

        const boundaries = [
            { x: 0, z: -20, w: 40, d: 1 },
            { x: 0, z: 20, w: 40, d: 1 },
            { x: -20, z: 0, w: 1, d: 40 },
            { x: 20, z: 0, w: 1, d: 40 }
        ];
        for (let b of boundaries) {
            const wallMat = new THREE.MeshStandardMaterial({
                map: this.wallTexture,
                bumpMap: this.wallBumpTexture,
                bumpScale: 0.035,
                roughness: 0.82,
                metalness: 0.15,
                emissive: new THREE.Color(CONFIG.colors.sonarSafe),
                emissiveIntensity: 0
            });
            const wallGeo = new THREE.BoxGeometry(b.w, 3, b.d);
            const wall = new THREE.Mesh(wallGeo, wallMat);
            wall.position.set(b.x, 1.5, b.z);
            this.scene.add(wall);
            this.addWallDetails(b, wall);
            this.walls.push({ mesh: wall, material: wallMat, position: wall.position });
        }

        this.exitDoor.position.set(level.exit.x, 1.25, level.exit.z);
        this.exitDoor.rotation.y = levelIndex === 3 ? Math.PI / 2 : 0;
        if (this.corridorModel) this.corridorModel.visible = levelIndex === 3;
    }

    loadCorridor() {
        if (!THREE.GLTFLoader) return;

        new THREE.GLTFLoader().load('Long_Corridor.glb', (gltf) => {
            this.corridorModel = gltf.scene;
            this.corridorModel.position.set(-5, 0, -15);
            this.corridorModel.visible = this.currentLevelIndex === 3;
            const corridorWalls = this.corridorModel.getObjectByName('Walls_Concrete');
            if (corridorWalls) {
                corridorWalls.scale.y = 1.5;
            } else {
                console.warn('Could not find Walls_Concrete in Long_Corridor.glb.');
            }
            this.scene.add(this.corridorModel);

            if (gltf.animations.length > 0) {
                this.corridorMixer = new THREE.AnimationMixer(this.corridorModel);
                for (const clip of gltf.animations) {
                    this.corridorMixer.clipAction(clip).play();
                }
            }
        }, undefined, (error) => {
            console.warn('Could not load Long_Corridor.glb for Level 4.', error);
        });
    }

initSkulls() {
        const textureLoader = new THREE.TextureLoader();
        
        // Load your skull.png texture
        textureLoader.load('skull.png', (texture) => {
            const material = new THREE.MeshBasicMaterial({
                map: texture,
                transparent: true,
                side: THREE.DoubleSide
            });

            // Geometry for a small flat square on the floor
            const geometry = new THREE.PlaneGeometry(0.8, 0.8);

            // Define coordinates where you want skulls on the floor
            const skullPositions = [
                { x: 5, z: -5 },
                { x: -8, z: 10 },
                { x: 12, z: 12 }
            ];

            for (let pos of skullPositions) {
                const mesh = new THREE.Mesh(geometry, material);
                // Rotate flat onto the floor, slightly above 0 so it doesn't z-fight with the floor plane
                mesh.rotation.x = -Math.PI / 2;
                mesh.position.set(pos.x, 0.02, pos.z);
                this.scene.add(mesh);
            }
        });
    }
    updateEnvironment(pulses, playerPos, delta) {
        if (this.corridorMixer && this.currentLevelIndex === 3) {
            this.corridorMixer.update(delta);
        }

        // Light up walls as sonar pulses sweep across them
        for (let wall of this.walls) {
            let maxIntensity = 0;

            for (let p of pulses) {
                const dist = wall.position.distanceTo(p.position);
                const ringDiff = Math.abs(dist - p.radius);

                if (ringDiff < 3.5 && p.alpha > 0) {
                    const intensity = (1 - (ringDiff / 3.5)) * p.alpha;
                    maxIntensity = Math.max(maxIntensity, intensity);
                }
            }
            wall.material.emissiveIntensity = maxIntensity * 3.0;
        }
    }

    updateExitDoor(allCollected, delta) {
        if (allCollected) {
            // Pulse and sparkle gold when unlocked
            const sparkle = 1.5 + Math.sin(Date.now() * 0.012) * 0.8;
            this.exitDoorMaterial.color.setHex(0xffaa00);
            this.exitDoorMaterial.emissive.setHex(0xffaa00);
            this.exitDoorMaterial.emissiveIntensity = sparkle;
        } else {
            // Locked dark look
            this.exitDoorMaterial.color.setHex(0x332211);
            this.exitDoorMaterial.emissive.setHex(0x110800);
            this.exitDoorMaterial.emissiveIntensity = 0.3;
        }
    }

    render() {
        this.renderer.render(this.scene, this.camera);
    }
}