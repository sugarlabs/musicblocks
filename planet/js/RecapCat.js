// Copyright (c) 2026 Music Blocks Contributors
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/*
   global

   THREE
*/
/*
   exported

   RecapCat
*/

/**
 * RecapCat — the cat from the Music Blocks logo as a 3D model, for YearRecap.js.
 *
 * It is built from code, so there is no model file to download. YearRecap loads
 * this file and libs/three.min.js only when somebody opens the recap.
 */

// Colours taken from images/logo.svg.
const CAT_FUR = [201, 218, 216];
const CAT_WHITE = [250, 250, 250];
const CAT_STRIPE = [137, 155, 176];
const CAT_INK = 0x3a3a3f;

// The dance lasts as long as the pop song in RecapSong.js; then the ribbon opens.
const CAT_DANCE_BEATS = 32;
const CAT_DANCE_TEMPO = 118;

const smooth = (from, to, x) => {
    const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
    return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
const bump = (dx, dy, dz, size) => Math.exp(-(dx * dx + dy * dy + dz * dz) / (size * size));

class RecapCat {
    /**
     * Throws when WebGL is not available.
     * @param {HTMLCanvasElement} canvas
     * @param {Object} [options]
     * @param {string[]} [options.ribbon]  the two lines on the ribbon
     * @param {Function} [options.songBeat]  beats of the song, or null without sound
     */
    constructor(canvas, { ribbon = ["", ""], songBeat = () => null } = {}) {
        this.canvas = canvas;
        this.songBeat = songBeat;
        this.danceFrom = 0;
        this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

        this.scene = new THREE.Scene();
        this.scene.environment = this._makeStudio();
        this.camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
        this.camera.position.set(0, 0.5, 13);
        this.camera.lookAt(0, 0.5, 0);

        this.keyLight = new THREE.DirectionalLight(0xfff6ea, 1.75);
        this.keyLight.position.set(-3, 5, 6);
        this.keyLight.castShadow = true;
        this.keyLight.shadow.mapSize.set(1024, 1024);
        this.keyLight.shadow.radius = 6;
        this.keyLight.shadow.normalBias = 0.04;
        Object.assign(this.keyLight.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
        this.rimLeft = new THREE.PointLight(0xffffff, 60, 0, 2);
        this.rimLeft.position.set(-3.4, 2.4, -2.2);
        this.rimRight = new THREE.PointLight(0xffffff, 60, 0, 2);
        this.rimRight.position.set(3.4, 1.6, -2.2);

        this.root = new THREE.Group();
        this.root.add(this.keyLight, this.keyLight.target, this.rimLeft, this.rimRight);
        this.scene.add(this.root);

        this._buildCat();
        this._buildGlasses();
        this._buildChain();
        this._buildSeat();
        this._buildFloaters();
        this._buildNotes();
        this._buildRibbon(ribbon);
        this._buildConfetti();

        this.root.traverse(object => {
            if (object.isMesh) object.castShadow = object.receiveShadow = true;
        });
        for (const item of [...this.floaters, ...this.notes, this.confetti]) {
            item.traverse(object => (object.castShadow = false));
        }

        this.still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || false;
        this.gear = { glasses: 0, chain: 0 };
        this.gearFrom = 0;
        this.pointer = { x: 0, y: 0 };
        this.now = { x: 0, y: 0, scale: 1, turn: 0, left: 0, right: 0, dance: 0 };
        this.goal = { ...this.now };
        this.spin = 0;
        this.running = false;
        this._onPointer = evt => {
            this.pointer.x = (evt.clientX / window.innerWidth) * 2 - 1;
            this.pointer.y = (evt.clientY / window.innerHeight) * 2 - 1;
        };
        this._onResize = () => this.resize();
        window.addEventListener("pointermove", this._onPointer);
        window.addEventListener("resize", this._onResize);
        this.resize();
    }

    // ── Materials ──────────────────────────────────────────────────────────

    /** A small room of light panels, so gold and glass have something to reflect. */
    _makeStudio() {
        const room = new THREE.Scene();
        room.background = new THREE.Color(0x3b3f55);
        const panel = (color, power, w, h, x, y, z) => {
            const light = new THREE.Mesh(
                new THREE.PlaneGeometry(w, h),
                new THREE.MeshBasicMaterial({
                    color: new THREE.Color(color).multiplyScalar(power),
                    side: THREE.DoubleSide
                })
            );
            light.position.set(x, y, z);
            light.lookAt(0, 0, 0);
            room.add(light);
        };
        panel(0xffffff, 9, 5, 2.4, -3, 5, 4);
        panel(0xfff1d6, 5, 2, 6, 6, 1, 2);
        panel(0xbfd4ff, 4, 2, 6, -6, 0, 1);
        panel(0xffffff, 3, 8, 1, 0, -4, 4);
        panel(0xfff4e0, 1.5, 3, 5, 1.5, 0.5, 7);
        const maker = new THREE.PMREMGenerator(this.renderer);
        const texture = maker.fromScene(room, 0.03).texture;
        maker.dispose();
        return texture;
    }

    _plush(options) {
        return new THREE.MeshPhysicalMaterial({
            roughness: 0.82,
            sheen: 0.6,
            sheenRoughness: 0.5,
            sheenColor: new THREE.Color(0xffffff),
            envMapIntensity: 0.62,
            ...options
        });
    }

    /** Paints a sphere texture: color(x, y, z) gets the direction from the centre. */
    _paint(color, width = 1024, height = 512) {
        const pixels = new Uint8Array(width * height * 4);
        for (let row = 0; row < height; row++) {
            const down = Math.PI * (1 - (row + 0.5) / height);
            for (let column = 0; column < width; column++) {
                const around = -Math.PI / 2 + ((column + 0.5) / width) * Math.PI * 2;
                const rgb = color(
                    -Math.cos(around) * Math.sin(down),
                    Math.cos(down),
                    Math.sin(around) * Math.sin(down)
                );
                pixels.set([...rgb, 255], (row * width + column) * 4);
            }
        }
        const texture = new THREE.DataTexture(pixels, width, height);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = true;
        texture.anisotropy = 4;
        texture.needsUpdate = true;
        return texture;
    }

    /** A sphere pushed into shape; its seam is at the back. */
    _sculpt(shape, material, detail = 96) {
        const geometry = new THREE.SphereGeometry(1, detail, detail * 0.75, -Math.PI / 2);
        const position = geometry.attributes.position;
        for (let i = 0; i < position.count; i++) {
            position.setXYZ(i, ...shape(position.getX(i), position.getY(i), position.getZ(i)));
        }
        geometry.computeVertexNormals();
        return new THREE.Mesh(geometry, material);
    }

    _ball(material, x, y, z, sx, sy = sx, sz = sx) {
        const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), material);
        ball.position.set(x, y, z);
        ball.scale.set(sx, sy, sz);
        return ball;
    }

    _tube(points, radius, material) {
        const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
        const group = new THREE.Group();
        group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, radius, 12), material));
        for (const end of [points[0], points[points.length - 1]]) {
            group.add(this._ball(material, ...end, radius));
        }
        return group;
    }

    // ── The cat ────────────────────────────────────────────────────────────

    _headShape(x, y, z) {
        const cheeks =
            0.14 * bump(Math.abs(x) - 0.72, y + 0.42, z - 0.5, 0.42) +
            0.13 * bump(x, y + 0.36, z - 0.92, 0.36);
        const r = 1 + cheeks;
        return [x * r * 1.2, y * r * (y > 0 ? 0.98 : 0.94), z * r * 1.02];
    }

    /** The point on the face in direction (x, y), pushed out by lift. */
    _onFace(x, y, lift = 0) {
        const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
        return this._headShape(x, y, z).map(value => value * (1 + lift));
    }

    _bodyShape(x, y, z) {
        const slim = 1 - 0.3 * Math.max(0, y) + 0.06 * Math.max(0, -y);
        return [x * slim * 0.98, y * 1.05, z * slim * 0.84];
    }

    _buildCat() {
        const ink = new THREE.MeshPhysicalMaterial({ color: CAT_INK, roughness: 0.4 });
        const fur = this._plush({ color: new THREE.Color(`rgb(${CAT_FUR})`) });
        const white = this._plush({ color: new THREE.Color(`rgb(${CAT_WHITE})`) });

        this.cat = new THREE.Group();
        this.root.add(this.cat);

        // Head, with the logo's forehead stripe and white mask
        this.head = new THREE.Group();
        this.head.position.set(0, 1.62, 0.12);
        this.cat.add(this.head);
        const headColor = (x, y, z) => {
            const width = 0.02 + 0.36 * smooth(0.42, 1, z > 0 ? y : 2 - y);
            const stripe =
                (1 - smooth(width - 0.02, width + 0.02, Math.abs(x))) *
                (z > 0 ? smooth(0.42, 0.46, y) : smooth(-0.2, 0.3, y));
            const line =
                -0.2 + 0.4 * Math.exp(-((x / 0.2) ** 2)) - 0.08 * smooth(0.3, 0.6, Math.abs(x));
            const mask = (1 - smooth(line - 0.015, line + 0.015, y)) * smooth(-0.35, -0.05, z);
            return mix(mix(CAT_FUR, CAT_STRIPE, stripe), CAT_WHITE, mask);
        };
        this.head.add(
            this._sculpt(this._headShape, this._plush({ map: this._paint(headColor) }), 128)
        );

        for (const side of [-1, 1]) {
            // Round ears
            const ear = new THREE.Group();
            ear.position.set(side * 0.93, 0.82, -0.05);
            ear.rotation.set(-0.08, side * 0.3, side * -0.55);
            ear.add(
                this._ball(fur, 0, 0.1, 0, 0.44, 0.47, 0.2),
                this._ball(white, side * -0.02, 0.07, 0.11, 0.3, 0.33, 0.12)
            );
            this.head.add(ear);

            // Fluffy cheeks
            [
                [-0.24, 0.2],
                [-0.42, 0.24],
                [-0.58, 0.17]
            ].forEach(([y, length], i) => {
                const tuft = this._ball(
                    white,
                    side * (1.2 - i * 0.07),
                    y,
                    0.28,
                    length,
                    0.085,
                    0.12
                );
                tuft.rotation.z = side * (-0.2 - i * 0.22);
                this.head.add(tuft);
            });
        }

        // Tall eyes with the logo's wedge of light
        const eyeColor = (x, y, z) => {
            const angle = Math.atan2(y - 0.12, x - 0.1);
            const wedge = z > 0 && x > 0.12 && angle > 0.12 && angle < 0.72;
            return wedge ? [255, 255, 255] : [30, 30, 36];
        };
        const eyeMaterial = new THREE.MeshPhysicalMaterial({
            map: this._paint(eyeColor, 512, 256),
            roughness: 0.45,
            envMapIntensity: 0.4
        });
        this.eyes = [-1, 1].map(side => {
            const [x, y, z] = this._onFace(side * 0.4, 0.05, -0.04);
            const eye = this._sculpt((a, b, c) => [a, b, c], eyeMaterial, 48);
            eye.position.set(x, y, z);
            eye.scale.set(0.16, 0.25, 0.1);
            eye.rotation.set(-0.05, side * 0.36, 0);
            this.head.add(eye);
            return eye;
        });

        // Smile and the short line under it
        const smile = [];
        for (let i = -6; i <= 6; i++) {
            const t = i / 6;
            smile.push(this._onFace(t * 0.14, -0.33 + 0.075 * t * t, 0.004));
        }
        this.head.add(
            this._tube(smile, 0.018, ink),
            this._tube(
                [-0.33, -0.38, -0.43].map(y => this._onFace(0, y, 0.004)),
                0.018,
                ink
            )
        );

        // Body with a white bib
        const bodyColor = (x, y, z) => {
            const bib = Math.hypot(x / 0.52, (y + 0.05) / 0.86);
            return mix(
                CAT_WHITE,
                CAT_FUR,
                Math.max(smooth(0.96, 1.02, bib), 1 - smooth(0, 0.1, z))
            );
        };
        this.body = this._sculpt(this._bodyShape, this._plush({ map: this._paint(bodyColor) }));
        this.cat.add(this.body);

        // Arms turn at the shoulder
        this.arms = [-1, 1].map(side => {
            const arm = new THREE.Group();
            arm.position.set(side * 0.7, 0.42, 0.12);
            const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.72, 12, 32), fur);
            sleeve.position.y = -0.4;
            arm.add(sleeve, this._ball(white, 0, -0.86, 0.03, 0.25, 0.23, 0.26));
            this.cat.add(arm);
            return arm;
        });

        for (const side of [-1, 1]) {
            this.cat.add(this._ball(white, side * 0.52, -0.88, 0.62, 0.32, 0.22, 0.42));
        }

        this.tail = new THREE.Group();
        this.tail.position.set(0.5, -0.75, -0.45);
        this.tail.add(
            this._tube(
                [
                    [0, 0, 0],
                    [0.55, -0.05, 0],
                    [0.95, 0.25, 0.05],
                    [0.98, 0.75, 0.05],
                    [1.2, 1.08, 0.05]
                ],
                0.15,
                fur
            ),
            this._ball(
                this._plush({ color: new THREE.Color(`rgb(${CAT_STRIPE})`) }),
                1.2,
                1.08,
                0.05,
                0.19
            )
        );
        this.cat.add(this.tail);
    }

    // ── What the cat can earn ──────────────────────────────────────────────

    _gold() {
        return new THREE.MeshPhysicalMaterial({
            color: 0xffb52b,
            metalness: 1,
            roughness: 0.2,
            envMapIntensity: 1.5
        });
    }

    _buildGlasses() {
        const lens = new THREE.Shape();
        lens.moveTo(-0.4, 0.2);
        lens.quadraticCurveTo(0, 0.27, 0.36, 0.22);
        lens.quadraticCurveTo(0.43, 0.2, 0.4, 0.08);
        lens.quadraticCurveTo(0.34, -0.25, 0.04, -0.27);
        lens.quadraticCurveTo(-0.32, -0.28, -0.4, 0.02);
        lens.quadraticCurveTo(-0.44, 0.17, -0.4, 0.2);

        const black = new THREE.MeshPhysicalMaterial({
            color: 0x0b0b12,
            roughness: 0.12,
            envMapIntensity: 0.9
        });
        const gold = this._gold();
        const extrude = (depth, bevel) =>
            new THREE.ExtrudeGeometry(lens, {
                depth,
                bevelSize: bevel,
                bevelThickness: bevel,
                bevelSegments: 6,
                curveSegments: 32
            });

        this.glasses = new THREE.Group();
        for (const side of [-1, 1]) {
            const half = new THREE.Group();
            const rim = new THREE.Mesh(extrude(0.03, 0.045), gold);
            const glass = new THREE.Mesh(extrude(0.05, 0.02), black);
            glass.position.z = 0.045;
            half.add(rim, glass);
            // Two streaks of light across the lens
            for (const [x, width] of [
                [-0.16, 0.13],
                [0.03, 0.05]
            ]) {
                const streak = new THREE.Shape();
                streak.moveTo(x, -0.15);
                streak.lineTo(x + width, -0.15);
                streak.lineTo(x + width + 0.13, 0.17);
                streak.lineTo(x + 0.13, 0.17);
                const light = new THREE.Mesh(
                    new THREE.ShapeGeometry(streak),
                    new THREE.MeshBasicMaterial({
                        color: 0xffffff,
                        opacity: 0.32,
                        transparent: true,
                        side: THREE.DoubleSide
                    })
                );
                light.position.z = 0.122;
                half.add(light);
            }
            half.scale.x = side * -1;
            half.position.set(side * 0.5, 0, 0);
            half.rotation.y = side * 0.24;
            this.glasses.add(half);
            this.glasses.add(
                this._tube(
                    [
                        [side * 0.9, 0.14, -0.08],
                        [side * 1.16, 0.14, -0.42],
                        [side * 1.22, 0.12, -0.95]
                    ],
                    0.035,
                    gold
                )
            );
        }
        this.glasses.add(
            this._tube(
                [
                    [-0.12, 0.12, 0.05],
                    [0, 0.16, 0.08],
                    [0.12, 0.12, 0.05]
                ],
                0.035,
                gold
            )
        );
        this.glasses.position.set(0, 0.08, 1.1);
        this.head.add(this.glasses);
    }

    /** A pair of joined eighth notes. */
    _note(material) {
        const note = new THREE.Group();
        const solid = { depth: 0.05, bevelSize: 0.018, bevelThickness: 0.02, bevelSegments: 4 };
        const beam = new THREE.Shape();
        beam.moveTo(-0.15, 0.13);
        beam.lineTo(0.19, 0.2);
        beam.lineTo(0.19, 0.29);
        beam.lineTo(-0.15, 0.22);
        note.add(new THREE.Mesh(new THREE.ExtrudeGeometry(beam, solid), material));
        for (const [x, y] of [
            [-0.13, -0.17],
            [0.17, -0.1]
        ]) {
            const stem = new THREE.Mesh(
                new THREE.CylinderGeometry(0.027, 0.027, 0.36, 16),
                material
            );
            stem.position.set(x, y + 0.18, 0.025);
            const dot = this._ball(material, x - 0.065, y, 0.03, 0.105, 0.078, 0.06);
            dot.rotation.z = 0.35;
            note.add(stem, dot);
        }
        return note;
    }

    _buildChain() {
        const gold = this._gold();
        this.chain = new THREE.Group();

        // Follow the body around the neck, hanging lower at the front.
        const path = [];
        for (let i = 0; i < 90; i++) {
            const angle = (i / 90) * Math.PI * 2;
            const front = (1 + Math.cos(angle)) / 2;
            const y = 0.66 - 0.5 * front ** 3;
            const ring = Math.sqrt(1 - y * y);
            const [bx, by, bz] = this._bodyShape(Math.sin(angle) * ring, y, Math.cos(angle) * ring);
            path.push(new THREE.Vector3(bx * 1.13, by, bz * 1.13));
        }
        const curve = new THREE.CatmullRomCurve3(path, true);

        const count = 38;
        const links = new THREE.InstancedMesh(
            new THREE.TorusGeometry(0.098, 0.043, 12, 24),
            gold,
            count
        );
        const link = new THREE.Object3D();
        for (let i = 0; i < count; i++) {
            const at = curve.getPointAt(i / count);
            const along = curve.getTangentAt(i / count);
            const out = new THREE.Vector3(at.x, 0, at.z).normalize();
            const up = new THREE.Vector3().crossVectors(out, along);
            link.position.copy(at);
            link.setRotationFromMatrix(new THREE.Matrix4().makeBasis(along, up.negate(), out));
            // Links overlap and lean over in turn, like a curb chain.
            link.rotateX(i % 2 ? 0.55 : -0.35);
            link.scale.set(1.35, 1, 1.1);
            link.updateMatrix();
            links.setMatrixAt(i, link.matrix);
        }
        this.chain.add(links);

        const note = this._note(gold);
        const front = path[0];
        note.position.set(0, front.y - 0.36, front.z + 0.07);
        note.scale.setScalar(1.12);
        this.chain.add(note);
        this.cat.add(this.chain);
    }

    // ── Scenery ────────────────────────────────────────────────────────────

    /** A Music Blocks block: notch on top, tab underneath. */
    _block(width, height, depth, material) {
        const shape = new THREE.Shape();
        const [l, r, t, b] = [-width / 2, width / 2, height / 2, -height / 2];
        const n = Math.min(width * 0.16, 0.4);
        const d = height * 0.16;
        const start = l + width * 0.14;
        shape.moveTo(l, t);
        shape.lineTo(start, t);
        shape.lineTo(start, t - d);
        shape.lineTo(start + n, t - d);
        shape.lineTo(start + n, t);
        shape.lineTo(r, t);
        shape.lineTo(r, b);
        shape.lineTo(start + n, b);
        shape.lineTo(start + n, b - d);
        shape.lineTo(start, b - d);
        shape.lineTo(start, b);
        shape.lineTo(l, b);
        shape.closePath();
        const bevel = Math.min(height, depth) * 0.12;
        const geometry = new THREE.ExtrudeGeometry(shape, {
            depth,
            bevelSize: bevel,
            bevelThickness: bevel,
            bevelSegments: 5
        });
        geometry.translate(0, 0, -depth / 2);
        return new THREE.Mesh(geometry, material);
    }

    _candy(color) {
        return new THREE.MeshPhysicalMaterial({
            color,
            roughness: 0.38,
            clearcoat: 0.4,
            clearcoatRoughness: 0.25,
            envMapIntensity: 0.55
        });
    }

    _buildSeat() {
        this.seatMaterial = this._candy(0xffb900);
        this.seat = this._block(3.3, 0.62, 1.9, this.seatMaterial);
        this.seat.position.y = -1.48;
        this.root.add(this.seat);
    }

    _buildFloaters() {
        this.floaters = [
            [0x7cd622, -2.25, 1.9, -1.2, 0.85],
            [0xff6ea1, 2.35, 2.35, -1.6, 0.75],
            [0x3edcdd, 2.3, -0.2, -0.8, 0.6],
            [0xff8700, -2.2, -0.35, -0.6, 0.55]
        ].map(([color, x, y, z, size], i) => {
            const block = this._block(1, 0.42, 0.4, this._candy(color));
            block.scale.setScalar(size);
            block.position.set(x, y, z);
            block.rotation.set(0.3 - i * 0.2, 0.5 - i * 0.35, 0.35 - i * 0.24);
            block.userData = { y, turn: block.rotation.z, phase: i * 1.7 };
            this.root.add(block);
            return block;
        });
    }

    /** Notes that rise around the cat while it dances. */
    _buildNotes() {
        const materials = [0xffe14d, 0xff6ea1, 0x7cd622, 0xffffff].map(c => this._candy(c));
        this.notes = Array.from({ length: 12 }, (_unused, i) => {
            const note = this._note(materials[i % materials.length]);
            const side = i % 2 ? 1 : -1;
            note.userData = { x: side * (1.7 + ((i * 7) % 5) * 0.28), start: i / 12 };
            note.position.z = -0.8 - (i % 3) * 0.5;
            note.visible = false;
            this.root.add(note);
            return note;
        });
    }

    /** A ribbon with swallow-tail ends. It unrolls from the middle. */
    _buildRibbon([top, bottom]) {
        const canvas = document.createElement("canvas");
        canvas.width = 2048;
        canvas.height = 512;
        const ctx = canvas.getContext("2d");
        const tail = 110;
        const outline = () => {
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(2048, 0);
            ctx.lineTo(2048 - tail, 256);
            ctx.lineTo(2048, 512);
            ctx.lineTo(0, 512);
            ctx.lineTo(tail, 256);
            ctx.closePath();
        };
        outline();
        ctx.clip();
        ctx.fillStyle = "#ffd43b";
        ctx.fillRect(0, 0, 2048, 512);
        ctx.fillStyle = "#ff4d8d";
        ctx.fillRect(0, 26, 2048, 20);
        ctx.fillRect(0, 466, 2048, 20);

        ctx.fillStyle = "#1b1464";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const write = (text, y, size) => {
            const font = px => `900 ${px}px Unbounded, Roboto, sans-serif`;
            ctx.font = font(size);
            const width = ctx.measureText(text).width;
            if (width > 1640) ctx.font = font(Math.floor((size * 1640) / width));
            ctx.fillText(text, 1024, y);
        };
        write(top, 186, 138);
        write(bottom, 354, 180);

        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
        const cloth = new THREE.MeshStandardMaterial({
            map: texture,
            alphaTest: 0.5,
            roughness: 0.7,
            side: THREE.DoubleSide
        });
        this.ribbonSize = [3.9, 0.98];
        this.ribbonCloth = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 64, 1), cloth);

        // The part that is still rolled up, at both ends
        const roll = new THREE.MeshStandardMaterial({ color: 0xffc21a, roughness: 0.6 });
        this.ribbonRolls = [-1, 1].map(
            () => new THREE.Mesh(new THREE.CylinderGeometry(1, 1, this.ribbonSize[1], 24), roll)
        );
        this.ribbon = new THREE.Group();
        this.ribbon.position.set(0, -0.4, 1.12);
        // Paws curled over the top edge
        const white = this._plush({ color: new THREE.Color(`rgb(${CAT_WHITE})`) });
        this.ribbonPaws = [-1, 1].map(() => this._ball(white, 0, 0, 0, 0.2, 0.17, 0.13));
        this.ribbon.add(this.ribbonCloth, ...this.ribbonRolls, ...this.ribbonPaws);
        this.ribbon.visible = false;
        this.cat.add(this.ribbon);
    }

    _buildConfetti() {
        const count = 130;
        this.confetti = new THREE.InstancedMesh(
            new THREE.PlaneGeometry(0.09, 0.15),
            new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
            count
        );
        const colors = [0xffe14d, 0xff6ea1, 0x7cd622, 0x3edcdd, 0xffffff, 0xff8700];
        // Any fixed scatter will do; this one looks random and never changes.
        const scatter = (i, step) => (i * step) % 1;
        this.confettiPaths = Array.from({ length: count }, (_unused, i) => {
            this.confetti.setColorAt(i, new THREE.Color(colors[i % colors.length]));
            return {
                x: (scatter(i, 0.618034) - 0.5) * 7.5,
                z: scatter(i, 0.414214) * 2.6 - 1.6,
                wait: scatter(i, 0.732051) * 9,
                speed: 0.32 + scatter(i, 0.236068) * 0.22,
                spin: 1 + scatter(i, 0.302776) * 2.5
            };
        });
        this.confetti.visible = false;
        this.confetti.frustumCulled = false;
        this.root.add(this.confetti);
    }

    // ── Control ────────────────────────────────────────────────────────────

    resize() {
        const width = this.canvas.clientWidth || 1;
        const height = this.canvas.clientHeight || 1;
        this.renderer.setSize(width, height, false);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        if (this.place) this.pose(this.place, true);
    }

    /**
     * Moves the cat for the current card.
     * @param {Object} place  { wide: [x, y, scale], tall: [x, y, scale], turn, arms, color }
     *   x and y run from -1 to 1 across the screen; arms is "rest", "wave", "cheer" or "dance".
     */
    pose(place, jump = false) {
        if (place.arms === "dance" && this.place?.arms !== "dance") {
            this.danceFrom = performance.now() + 450;
        }
        this.place = place;
        const tall = this.camera.aspect < 0.9;
        const [x, y, scale] = tall ? place.tall : place.wide;
        const halfHeight = Math.tan((this.camera.fov / 360) * Math.PI) * 13;
        const arms = {
            rest: [0.12, 0.12],
            wave: [0.12, 2.1],
            cheer: [2.05, 2.05],
            dance: [1.3, 1.3]
        }[place.arms];
        this.goal = {
            x: x * halfHeight * this.camera.aspect,
            y: y * halfHeight,
            // On a narrow phone the width decides how big the cat can be.
            scale: scale * Math.min(1, this.camera.aspect / 0.5),
            turn: place.turn || 0,
            left: arms[0],
            right: arms[1],
            dance: place.arms === "dance" ? 1 : 0
        };
        const color = new THREE.Color(place.color);
        this.rimLeft.color.copy(color);
        this.rimRight.color.copy(color);
        this.seatMaterial.color.set(place.seat);
        if (jump || this.still) this.now = { ...this.goal };
        if (this.still && this.running) this.render(0);
    }

    /** Puts on what was earned. With a show, things drop in one after another. */
    wear(items, show = false) {
        this.gear = {
            chain: items.includes("chain") ? 1 : 0,
            glasses: items.includes("glasses") ? 1 : 0
        };
        this.gearFrom = show && !this.still ? performance.now() : 0;
        if (this.gearFrom) this.spin = Math.PI * 2;
        if (this.still && this.running) this.render(0);
    }

    start() {
        if (this.running) return;
        this.running = true;
        this.last = performance.now();
        if (this.still) {
            this.render(0);
            return;
        }
        const tick = time => {
            if (!this.running) return;
            this.render(time);
            this.frame = requestAnimationFrame(tick);
        };
        this.frame = requestAnimationFrame(tick);
    }

    stop() {
        this.running = false;
        cancelAnimationFrame(this.frame);
    }

    render(time) {
        const step = Math.min(0.05, Math.max(0, time - (this.last || time)) / 1000);
        this.last = time;
        const ease = 1 - Math.exp(-step * 5);
        for (const key of Object.keys(this.now)) {
            this.now[key] += (this.goal[key] - this.now[key]) * ease;
        }
        this.spin *= Math.exp(-step * 2.6);

        const t = this.still ? 0 : time / 1000;
        const { x, y, scale, turn, left, right } = this.now;
        this.root.position.set(x, y, 0);
        this.root.scale.setScalar(scale);
        this.root.rotation.y = turn + this.pointer.x * 0.12;

        // Breathing, looking at the pointer, blinking
        const breath = Math.sin(t * 2.1);
        this.cat.rotation.y = this.spin;
        this.body.scale.set(1 + breath * 0.008, 1 + breath * 0.012, 1 + breath * 0.012);
        this.head.position.y = 1.62 + breath * 0.018;
        this.head.rotation.set(
            this.pointer.y * 0.14,
            this.pointer.x * 0.3,
            Math.sin(t * 1.05) * 0.045
        );
        const blink = this.still ? 1 : 1 - bump((t % 4.2) - 0.15, 0, 0, 0.07) * 0.92;
        for (const eye of this.eyes) eye.scale.y = 0.25 * blink;

        const swing = Math.sin(t * 6.5);
        this.arms[0].rotation.set(-0.35, 0, -(left + (left > 1 ? swing * 0.14 : 0)));
        this.arms[1].rotation.set(-0.35, 0, right + (right > 1 ? swing * 0.2 : 0));
        this.tail.rotation.z = Math.sin(t * 1.6) * 0.09;

        for (const block of this.floaters) {
            const { y: home, turn: tilt, phase } = block.userData;
            block.position.y = home + Math.sin(t * 0.9 + phase) * 0.12;
            block.rotation.z = tilt + Math.sin(t * 0.6 + phase) * 0.12;
        }

        this._renderDance();
        this._renderGear(time);
        this.renderer.render(this.scene, this.camera);
    }

    beat() {
        // Without motion, go straight to the ribbon.
        if (this.still) return CAT_DANCE_BEATS + 8;
        const song = this.songBeat();
        if (song !== null) return song;
        return Math.max(0, ((performance.now() - this.danceFrom) / 60000) * CAT_DANCE_TEMPO);
    }

    /**
     * Four moves of eight beats, made for the pop song: side steps with a pointing
     * arm, hops with both arms up, a twist, then two spins into the finish. The feet
     * land on every beat. After that the cat opens its ribbon.
     */
    _renderDance() {
        const amount = this.now.dance;
        const beat = this.beat();
        const part = (from, to) =>
            smooth(from - 0.3, from + 0.3, beat) * (1 - smooth(to - 0.3, to + 0.3, beat));
        const step = part(-1, 8);
        const hops = part(8, 16);
        const twist = part(16, 24);
        const spin = part(24, 32);
        const open = smooth(CAT_DANCE_BEATS + 0.2, CAT_DANCE_BEATS + 3.5, beat);
        const hold = smooth(CAT_DANCE_BEATS - 0.2, CAT_DANCE_BEATS + 0.8, beat);
        const moving = 1 - hold;

        const hop = Math.abs(Math.sin(beat * Math.PI));
        const sway = Math.cos(beat * Math.PI);
        const slow = Math.cos((beat * Math.PI) / 2);
        const height = step * 0.13 + hops * 0.34 + twist * 0.06 + spin * 0.24 + hold * 0.03;

        this.cat.position.set(
            (step * slow * 0.42 + hops * sway * 0.08) * amount,
            hop * height * amount,
            0
        );
        this.cat.rotation.z =
            -(step * slow * 0.13 + hops * sway * 0.07 + hold * slow * 0.03) * amount;
        this.cat.rotation.y +=
            (twist * sway * 0.55 + smooth(24.5, 31.8, beat) * Math.PI * 4) * amount;
        // Squash on landing, stretch in the air
        const bounce = (hop - 0.5) * (0.05 + height * 0.2) * amount;
        this.cat.scale.set(1 - bounce * 0.7, 1 + bounce, 1 - bounce * 0.3);

        if (amount > 0.01) {
            this.head.rotation.z +=
                (step * sway * 0.13 + hops * slow * 0.16 - twist * sway * 0.12) * amount;
            this.head.rotation.x += moving * (0.5 - hop) * 0.12 * amount;
            this.tail.rotation.z += sway * 0.3 * moving * amount;

            // Arms: [left, right] angles from hanging down (0) to straight up (about 2.9)
            const point = 0.5 + slow / 2;
            const pump = (0.5 - hop) * 0.5;
            const wave = Math.sin(beat * Math.PI) * 0.35;
            const grip = 0.12 + open * 0.53;
            const mixArms = (a, b, c, d) =>
                (step * a + hops * b + twist * c + spin * d) /
                Math.max(0.01, step + hops + twist + spin);
            const left = mixArms(2.5 - point * 2 + pump, 2.2 + wave, 1.35 + sway * 0.6, 2.1);
            const right = mixArms(0.5 + point * 2 + pump, 2.2 - wave, 1.35 - sway * 0.6, 2.1);
            const reach = -0.35 - hold * 0.67;
            [left, right].forEach((angle, i) => {
                const side = i ? 1 : -1;
                const arm = this.arms[i].rotation;
                arm.x += (reach - arm.x) * amount;
                arm.z += (side * (angle * moving + grip * hold) - arm.z) * amount;
            });
        }

        this._renderRibbon(open * smooth(0.5, 1, amount), beat);
        this._renderConfetti(amount, beat - CAT_DANCE_BEATS);

        const float = amount * moving;
        for (const note of this.notes) {
            const { x, start } = note.userData;
            const rise = (beat / 12 + start) % 1;
            note.visible = float > 0.01;
            note.position.x = x + Math.sin(beat * 0.8 + start * 20) * 0.18;
            note.position.y = -1.6 + rise * 5;
            note.rotation.set(0, Math.sin(beat + start * 9) * 0.6, sway * 0.2);
            // Grow in at the bottom and shrink away at the top
            note.scale.setScalar(0.001 + 1.25 * float * Math.sin(rise * Math.PI) ** 0.6);
        }
    }

    _renderRibbon(open, beat) {
        this.ribbon.visible = open > 0.01;
        if (!this.ribbon.visible) return;
        const [width, height] = this.ribbonSize;
        const half = (width * open) / 2;
        const { map } = this.ribbonCloth.material;
        // Uncover the picture from the middle instead of stretching it.
        map.repeat.x = open;
        map.offset.x = (1 - open) / 2;

        const flutter = this.still ? 0 : 0.035;
        const depth = x => -0.05 * x * x + Math.sin(x * 2.6 - beat * 1.4) * flutter * Math.abs(x);
        const position = this.ribbonCloth.geometry.attributes.position;
        const columns = position.count / 2;
        for (let i = 0; i < position.count; i++) {
            const x = -half + (2 * half * (i % columns)) / (columns - 1);
            position.setXYZ(i, x, (i < columns ? 0.5 : -0.5) * height, depth(x));
        }
        position.needsUpdate = true;
        this.ribbonCloth.geometry.computeVertexNormals();

        this.ribbonPaws.forEach((paw, i) => {
            const x = (i ? 1 : -1) * (0.7 + 0.86 * Math.sin(0.12 + open * 0.53));
            paw.position.set(x, height / 2 + 0.04, depth(x) + 0.05);
            paw.scale.set(0.21, 0.18, 0.14).multiplyScalar(smooth(0, 0.35, open));
        });

        const rolled = 0.02 + 0.13 * (1 - open);
        this.ribbonRolls.forEach((roll, i) => {
            const x = i ? half : -half;
            roll.visible = open < 0.985;
            roll.scale.set(rolled, 1, rolled);
            roll.position.set(x, 0, depth(x));
        });
    }

    _renderConfetti(amount, beats) {
        this.confetti.visible = amount > 0.01 && beats > 0;
        if (!this.confetti.visible) return;
        const piece = new THREE.Object3D();
        this.confettiPaths.forEach(({ x, z, wait, speed, spin }, i) => {
            const fall = beats - wait;
            // Without motion the pieces simply hang in the air.
            const y = this.still ? 3.4 - wait * 0.6 : 3.6 - ((Math.max(0, fall) * speed) % 6);
            piece.position.set(x + Math.sin(beats * 0.7 + i) * 0.2, y, z);
            piece.rotation.set(beats * spin * 0.6 + i, beats * spin * 0.4, i);
            piece.scale.setScalar(fall > 0 || this.still ? amount : 0.001);
            piece.updateMatrix();
            this.confetti.setMatrixAt(i, piece.matrix);
        });
        this.confetti.instanceMatrix.needsUpdate = true;
    }

    _renderGear(time) {
        // 0 = still up in the air, 1 = landed (with a small bounce on the way)
        const drop = delay => {
            if (!this.gearFrom) return 1;
            const p = Math.min(1, Math.max(0, (time - this.gearFrom - delay) / 750));
            const back = p - 1;
            return p === 0 ? 0 : 1 + 2.2 * back ** 3 + 1.2 * back ** 2;
        };
        const chain = drop(500);
        this.chain.visible = this.gear.chain === 1 && chain > 0;
        this.chain.position.y = (1 - chain) * 0.5;
        this.chain.scale.setScalar(Math.max(0.01, 1.35 - 0.35 * chain));

        const glasses = drop(1300);
        this.glasses.visible = this.gear.glasses === 1 && glasses > 0;
        this.glasses.position.y = 0.08 + (1 - glasses) * 2.6;
        this.glasses.rotation.set(0, 0, (1 - glasses) * 0.9);
    }

    /** Draws the cat facing forward into a new canvas, for the saved picture. */
    snapshot(width, height, place) {
        const { place: oldPlace, now, still, gearFrom, spin } = this;
        const ratio = this.renderer.getPixelRatio();
        this.renderer.setPixelRatio(1);
        this.renderer.setSize(width, height, false);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        const pointer = this.pointer;
        Object.assign(this, { still: true, gearFrom: 0, spin: 0, pointer: { x: 0, y: 0 } });
        const running = this.running;
        this.running = false;
        this.pose(place, true);
        this.render(this.last || 0);

        const copy = document.createElement("canvas");
        copy.width = width;
        copy.height = height;
        copy.getContext("2d").drawImage(this.canvas, 0, 0);

        Object.assign(this, { still, gearFrom, spin, pointer, running, now });
        this.renderer.setPixelRatio(ratio);
        this.place = null;
        this.resize();
        if (oldPlace) {
            this.pose(oldPlace);
            this.now = now;
            this.render(this.last || 0);
        }
        return copy;
    }

    dispose() {
        this.stop();
        window.removeEventListener("pointermove", this._onPointer);
        window.removeEventListener("resize", this._onResize);
        this.scene.traverse(object => {
            if (!object.isMesh) return;
            object.geometry.dispose();
            object.material.map?.dispose();
            object.material.dispose();
        });
        this.scene.environment.dispose();
        this.renderer.dispose();
        this.renderer.forceContextLoss();
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { RecapCat };
}
