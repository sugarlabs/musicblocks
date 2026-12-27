/** The real three.js with only the drawing replaced, since jsdom has no WebGL. */
const loadCat = () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    global.THREE = {
        ...require("../../libs/three.min.js"),
        WebGLRenderer: class {
            constructor() {
                this.shadowMap = {};
                this.ratio = 1;
                this.render = jest.fn();
                this.dispose = jest.fn();
                this.forceContextLoss = jest.fn();
                this.setSize = jest.fn();
            }
            setPixelRatio(ratio) {
                this.ratio = ratio;
            }
            getPixelRatio() {
                return this.ratio;
            }
        },
        PMREMGenerator: class {
            fromScene() {
                return { texture: new global.THREE.Texture() };
            }
            dispose() {}
        }
    };
    return require("../RecapCat").RecapCat;
};

const drawing = () =>
    new Proxy(
        { measureText: text => ({ width: text.length * 200 }) },
        { get: (target, key) => target[key] ?? (target[key] = jest.fn()) }
    );

const DANCE = {
    wide: [0, 0, 1],
    tall: [0, 0, 0.7],
    arms: "dance",
    color: "#ffffff",
    seat: "#ff0000"
};
const WAVE = { ...DANCE, wide: [0.5, 0, 1], arms: "wave", turn: 0.4 };

describe("RecapCat", () => {
    let RecapCat;
    let beat;
    let cat;
    let calm;

    const makeCat = () => {
        const canvas = document.createElement("canvas");
        Object.defineProperty(canvas, "clientWidth", { value: 1200, configurable: true });
        Object.defineProperty(canvas, "clientHeight", { value: 800, configurable: true });
        return new RecapCat(canvas, { ribbon: ["Happy New Year", "2027"], songBeat: () => beat });
    };
    /** Goes straight to a place, then draws the given beat. */
    const at = (place, time) => {
        beat = time;
        cat.pose(place, true);
        cat.render(5000);
    };

    beforeAll(() => {
        RecapCat = loadCat();
    });

    beforeEach(() => {
        calm = false;
        beat = null;
        window.matchMedia = jest.fn(() => ({ matches: calm }));
        jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(drawing);
        // Painting the fur takes a second for each cat, so only one test does it.
        jest.spyOn(RecapCat.prototype, "_paint").mockImplementation(
            () => new global.THREE.Texture()
        );
        cat = makeCat();
    });

    afterEach(() => cat.dispose());

    it("paints its fur in the colours of the logo", () => {
        RecapCat.prototype._paint.mockRestore();
        // One colour above the middle, another one below
        const { image } = cat._paint((x, y) => (y > 0 ? [201, 218, 216] : [250, 250, 250]), 8, 4);
        expect([...image.data.slice(0, 4)]).toEqual([250, 250, 250, 255]);
        expect([...image.data.slice(-4)]).toEqual([201, 218, 216, 255]);
        cat.dispose();
        cat = makeCat();
        expect(cat.body.material.map.image.width).toBe(1024);
    });

    it("wears only what was earned", () => {
        cat.wear([]);
        cat.render(0);
        expect([cat.chain.visible, cat.glasses.visible]).toEqual([false, false]);
        cat.wear(["chain"]);
        cat.render(0);
        expect([cat.chain.visible, cat.glasses.visible]).toEqual([true, false]);
        cat.wear(["chain", "glasses"]);
        cat.render(0);
        expect([cat.chain.visible, cat.glasses.visible]).toEqual([true, true]);
    });

    it("drops the outfit in piece by piece for the reveal", () => {
        jest.spyOn(performance, "now").mockReturnValue(1000);
        cat.wear(["chain", "glasses"], true);
        cat.render(1000);
        expect([cat.chain.visible, cat.glasses.visible]).toEqual([false, false]);
        cat.render(1000 + 900);
        expect([cat.chain.visible, cat.glasses.visible]).toEqual([true, false]);
        cat.render(1000 + 3000);
        expect(cat.glasses.visible).toBe(true);
        expect(cat.glasses.position.y).toBeCloseTo(0.08);
    });

    it("stands where the card asks, on wide and on tall screens", () => {
        at(WAVE, null);
        expect(cat.root.position.x).toBeGreaterThan(1);
        expect(cat.arms[1].rotation.z).toBeGreaterThan(1.5);

        Object.defineProperty(cat.canvas, "clientWidth", { value: 400 });
        window.dispatchEvent(new Event("resize"));
        cat.render(0);
        expect(cat.root.position.x).toBeCloseTo(0);
        expect(cat.root.scale.x).toBeCloseTo(0.7);
    });

    it("looks towards the pointer", () => {
        window.dispatchEvent(
            new MouseEvent("pointermove", { clientX: window.innerWidth, clientY: 0 })
        );
        cat.render(0);
        expect(cat.head.rotation.y).toBeGreaterThan(0.2);
    });

    it("lands on the beat and is in the air between beats", () => {
        for (const time of [4, 10, 18, 26]) {
            at(DANCE, time);
            expect(cat.cat.position.y).toBeCloseTo(0);
            at(DANCE, time + 0.5);
            expect(cat.cat.position.y).toBeGreaterThan(0.04);
        }
    });

    it("keeps the ribbon rolled up until the dance is over", () => {
        at(DANCE, 20);
        expect(cat.ribbon.visible).toBe(false);
        expect(cat.confetti.visible).toBe(false);
        expect(cat.notes[3].visible).toBe(true);

        at(DANCE, 34);
        expect(cat.ribbon.visible).toBe(true);
        expect(cat.ribbonRolls[0].visible).toBe(true);
        expect(cat.ribbonCloth.material.map.repeat.x).toBeLessThan(1);

        at(DANCE, 40);
        expect(cat.ribbonCloth.material.map.repeat.x).toBeCloseTo(1);
        expect(cat.ribbonRolls[0].visible).toBe(false);
        expect(cat.confetti.visible).toBe(true);
        // Facing forward again, so that the words can be read
        const turns = cat.cat.rotation.y / (Math.PI * 2);
        expect(turns - Math.round(turns)).toBeCloseTo(0);
    });

    it("dances without sound too", () => {
        const now = jest.spyOn(performance, "now").mockReturnValue(1000);
        beat = null;
        cat.pose(WAVE, true);
        cat.pose(DANCE, true);
        expect(cat.beat()).toBe(0);
        now.mockReturnValue(1450 + 60000 / 118);
        expect(cat.beat()).toBeCloseTo(1);
    });

    it("skips the dance and shows the ribbon when less motion is wanted", () => {
        calm = true;
        cat.dispose();
        cat = makeCat();
        const frame = jest.spyOn(window, "requestAnimationFrame");
        cat.start();
        cat.pose(DANCE);
        cat.wear(["chain"], true);
        expect(cat.ribbon.visible).toBe(true);
        expect(cat.chain.visible).toBe(true);
        expect(frame).not.toHaveBeenCalled();
    });

    it("draws frames only between start and stop", () => {
        const frames = [];
        jest.spyOn(window, "requestAnimationFrame").mockImplementation(tick => frames.push(tick));
        jest.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
        cat.start();
        cat.start(); // a second call changes nothing
        expect(frames).toHaveLength(1);
        frames[0](16);
        expect(cat.renderer.render).toHaveBeenCalledTimes(1);
        cat.stop();
        frames[1](32);
        expect(cat.renderer.render).toHaveBeenCalledTimes(1);
    });

    it("takes a picture and puts everything back", () => {
        at(DANCE, 3);
        const picture = cat.snapshot(1080, 1080, WAVE);
        expect([picture.width, picture.height]).toEqual([1080, 1080]);
        expect(cat.place).toBe(DANCE);
        expect(cat.still).toBe(false);
        expect(cat.renderer.setSize).toHaveBeenLastCalledWith(1200, 800, false);
    });
});
