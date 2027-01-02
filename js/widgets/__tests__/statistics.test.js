/**
 * MusicBlocks v3.6.2
 *
 * @author Divyam Agarwal
 *
 * @copyright 2026 Divyam Agarwal
 * @copyright 2026 Om-A-osc
 *
 * @license
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 *
 * You should have received a copy of the GNU Affero General Public
 * License along with this library; if not, write to the Free Software
 * Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA
 */

const StatsWindow = require("../statistics.js");

global.announceToScreenReader = jest.fn();

describe("StatsWindow", () => {
    let activity, widgetWin, body, capturedCb, myChartMock, radarMock;

    beforeEach(() => {
        capturedCb = null;
        body = document.createElement("div");

        activity = {
            blocks: {
                showBlocks: jest.fn(),
                hideBlocks: jest.fn(),
                activeBlock: null
            },
            logo: { statsWindow: null },
            loading: false,
            showBlocksAfterRun: true
        };

        widgetWin = {
            clear: jest.fn(),
            show: jest.fn(),
            destroy: jest.fn(),
            sendToCenter: jest.fn(),
            addButton: jest.fn().mockReturnValue({ onclick: null }),
            onclose: null,
            onmaximize: null,
            getWidgetBody: jest.fn().mockReturnValue(body),
            getWidgetFrame: jest
                .fn()
                .mockReturnValue({ getBoundingClientRect: () => ({ height: 500 }) }),
            isMaximized: jest.fn().mockReturnValue(false)
        };

        window.widgetWindows = {
            windowFor: jest.fn().mockReturnValue(widgetWin)
        };

        myChartMock = { getContext: jest.fn().mockReturnValue({}) };
        global.docById = jest.fn().mockReturnValue(myChartMock);

        global.analyzeProject = jest.fn().mockReturnValue({});
        global.runAnalytics = jest.fn();
        global.scoreToChartData = jest.fn().mockReturnValue({});
        global.getChartOptions = jest.fn().mockImplementation(cb => {
            capturedCb = cb;
            return {};
        });

        radarMock = {
            toBase64Image: jest.fn().mockReturnValue("data:image/png;base64,fakedata"),
            stop: jest.fn(),
            destroy: jest.fn()
        };
        global.Chart = jest.fn().mockImplementation(() => ({
            Radar: jest.fn().mockReturnValue(radarMock)
        }));
    });

    test("constructor initialises widget and calls doAnalytics", () => {
        const sw = new StatsWindow(activity);

        expect(window.widgetWindows.windowFor).toHaveBeenCalledWith(sw, "stats", "stats");
        expect(widgetWin.clear).toHaveBeenCalled();
        expect(widgetWin.show).toHaveBeenCalled();
        expect(widgetWin.sendToCenter).toHaveBeenCalled();
        expect(sw.isOpen).toBe(true);
        expect(global.analyzeProject).toHaveBeenCalledWith(activity);
        expect(global.runAnalytics).toHaveBeenCalledWith(activity);
        expect(announceToScreenReader).toHaveBeenCalledWith("Statistics opened");
    });

    test("announces Statistics closed on onclose", () => {
        new StatsWindow(activity);
        announceToScreenReader.mockClear();

        widgetWin.onclose();

        expect(announceToScreenReader).toHaveBeenCalledWith("Statistics closed");
    });

    test("releases the chart after capturing its image on each refresh", () => {
        const sw = new StatsWindow(activity);
        for (let i = 1; i <= 3; i++) {
            capturedCb();
            expect(radarMock.toBase64Image).toHaveBeenCalledTimes(i);
            expect(radarMock.stop).toHaveBeenCalledTimes(i);
            expect(radarMock.destroy).toHaveBeenCalledTimes(i);
            expect(body.querySelector("img").src).toContain("fakedata");
            expect(sw._chart).toBeNull();
            if (i < 3) sw.refresh();
        }
        widgetWin.onclose();
        expect(radarMock.destroy).toHaveBeenCalledTimes(3);
    });

    test("closing during rendering cancels the chart and ignores a late callback", () => {
        const sw = new StatsWindow(activity);
        const callback = capturedCb;
        widgetWin.onclose();
        callback();

        expect(radarMock.stop).toHaveBeenCalledTimes(1);
        expect(radarMock.destroy).toHaveBeenCalledTimes(1);
        expect(radarMock.toBase64Image).not.toHaveBeenCalled();
        expect(body.querySelector("img")).toBeNull();
        expect(activity.blocks.hideBlocks).not.toHaveBeenCalled();
        expect(activity.loading).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        expect(sw._inFlight).toBe(false);
    });

    test("maximizing disposes the previous chart and ignores its completion", () => {
        const sw = new StatsWindow(activity);
        const oldCallback = capturedCb;
        const oldChart = radarMock;
        const nextChart = {
            toBase64Image: jest.fn().mockReturnValue("data:image/png;base64,next"),
            stop: jest.fn(),
            destroy: jest.fn()
        };
        global.Chart.mockImplementation(() => ({ Radar: () => nextChart }));
        widgetWin.onmaximize();
        expect(oldChart.destroy).toHaveBeenCalledTimes(1);
        oldCallback();
        expect(oldChart.toBase64Image).not.toHaveBeenCalled();
        expect(nextChart.destroy).not.toHaveBeenCalled();

        capturedCb();
        expect(nextChart.destroy).toHaveBeenCalledTimes(1);
        expect(body.querySelector("img").src).toContain("next");
        expect(sw._chart).toBeNull();
    });

    test("does not start delayed analysis or refresh after closing", () => {
        const sw = new StatsWindow(activity);
        widgetWin.onclose();
        global.analyzeProject.mockClear();
        sw.doAnalytics();
        sw.refresh();
        expect(global.analyzeProject).not.toHaveBeenCalled();
    });

    test("closing before Chart.js loads does not create a chart afterwards", async () => {
        const chartConstructor = window.Chart;
        delete window.Chart;
        let finishLoading;
        const loader = jest.spyOn(StatsWindow.prototype, "_ensureChartLoaded").mockReturnValue(
            new Promise(resolve => {
                finishLoading = resolve;
            })
        );
        try {
            const sw = new StatsWindow(activity);
            widgetWin.onclose();
            window.Chart = chartConstructor;
            finishLoading();
            await Promise.resolve();
            expect(global.analyzeProject).not.toHaveBeenCalled();
            expect(chartConstructor).not.toHaveBeenCalled();
            expect(sw._chart).toBeNull();
        } finally {
            window.Chart = chartConstructor;
            loader.mockRestore();
        }
    });

    test("releases the chart and busy state if capturing the image fails", () => {
        const sw = new StatsWindow(activity);
        radarMock.toBase64Image.mockImplementation(() => {
            throw new Error("snapshot failed");
        });
        expect(() => capturedCb()).toThrow("snapshot failed");
        expect(radarMock.destroy).toHaveBeenCalledTimes(1);
        expect(activity.loading).toBe(false);
        expect(sw._inFlight).toBe(false);
    });

    test("onclose cleans up and marks window closed", () => {
        const sw = new StatsWindow(activity);
        widgetWin.onclose();

        expect(sw.isOpen).toBe(false);
        expect(activity.blocks.showBlocks).toHaveBeenCalled();
        expect(widgetWin.destroy).toHaveBeenCalled();
        expect(activity.logo.statsWindow).toBeNull();
    });

    test("onmaximize sets flex layout when maximized", () => {
        const sw = new StatsWindow(activity);
        global.analyzeProject.mockClear();

        widgetWin.isMaximized.mockReturnValue(true);
        widgetWin.onmaximize();

        expect(body.style.display).toBe("flex");
        expect(body.style.justifyContent).toBe("space-between");
        expect(body.style.padding).toBe("0px 2vw");
        expect(body.style.alignItems).toBe("flex-start");
        expect(body.style.flexWrap).toBe("wrap");
        expect(body.style.gap).toBe("16px");
        expect(body.style.overflow).toBe("auto");
        expect(global.analyzeProject).toHaveBeenCalled();
    });

    test("onmaximize resets padding when not maximized", () => {
        const sw = new StatsWindow(activity);
        widgetWin.isMaximized.mockReturnValue(false);
        widgetWin.onmaximize();

        expect(body.style.padding).toBe("0px");
    });

    test("onmaximize clears existing body content before rerender", () => {
        const sw = new StatsWindow(activity);
        const staleNode = document.createElement("p");
        staleNode.textContent = "stale";
        body.appendChild(staleNode);
        const previousJsonObject = sw.jsonObject;
        global.analyzeProject.mockClear();

        widgetWin.isMaximized.mockReturnValue(false);
        widgetWin.onmaximize();

        expect(body.textContent).not.toContain("stale");
        expect(sw.jsonObject).not.toBe(previousJsonObject);
        expect(global.analyzeProject).toHaveBeenCalledTimes(1);
    });

    test("chart callback sets img width to 200 when not maximized", () => {
        widgetWin.isMaximized.mockReturnValue(false);
        const sw = new StatsWindow(activity);

        expect(capturedCb).not.toBeNull();
        capturedCb();

        const imgs = body.querySelectorAll("img");
        expect(imgs.length).toBeGreaterThanOrEqual(1);
        expect(imgs[imgs.length - 1].width).toBe(200);
        expect(activity.blocks.hideBlocks).toHaveBeenCalled();
        expect(activity.showBlocksAfterRun).toBe(false);
        expect(document.body.style.cursor).toBe("default");
    });

    test("chart callback uses frame height for img width when maximized", () => {
        widgetWin.isMaximized.mockReturnValue(true);
        const sw = new StatsWindow(activity);

        capturedCb();

        const imgs = body.querySelectorAll("img");
        expect(imgs[imgs.length - 1].width).toBe(420); // 500 - 80
    });

    test("chart image stays within the widget body when the viewport narrows", () => {
        widgetWin.isMaximized.mockReturnValue(true);
        new StatsWindow(activity);

        capturedCb();

        const imgs = body.querySelectorAll("img");
        const img = imgs[imgs.length - 1];

        expect(img.style.maxWidth).toBe("100%");
        expect(img.style.height).toBe("auto");
        expect(img.style.minWidth).toBe("0");
        expect(img.style.objectFit).toBe("contain");
    });

    test("doAnalytics initializes chart with canvas context and analytics data", () => {
        const chartData = { labels: ["a"] };
        const chartOptions = { responsive: true };
        global.scoreToChartData.mockReturnValue(chartData);
        global.getChartOptions.mockImplementation(cb => {
            capturedCb = cb;
            return chartOptions;
        });

        const sw = new StatsWindow(activity);

        expect(global.docById).toHaveBeenCalledWith("myChart");
        expect(myChartMock.getContext).toHaveBeenCalledWith("2d");
        expect(global.scoreToChartData).toHaveBeenCalledWith({});
        expect(global.getChartOptions).toHaveBeenCalledWith(expect.any(Function));
        expect(global.Chart).toHaveBeenCalledWith(myChartMock.getContext.mock.results[0].value);
        expect(activity.blocks.activeBlock).toBeNull();
        expect(document.body.style.cursor).toBe("wait");
        expect(activity.loading).toBe(true);
    });

    test("doAnalytics appends json list container with left float style", () => {
        const sw = new StatsWindow(activity);

        expect(sw.jsonObject).toBeInstanceOf(HTMLUListElement);
        expect(sw.jsonObject.style.float).toBe("left");
        expect(body.lastChild).toBe(sw.jsonObject);
    });

    test("chart callback reads base64 image from radar chart", () => {
        const sw = new StatsWindow(activity);

        capturedCb();

        expect(radarMock.toBase64Image).toHaveBeenCalled();
        const imgs = body.querySelectorAll("img");
        expect(imgs[imgs.length - 1].src).toContain("data:image/png;base64,fakedata");
    });

    test("chart callback appends chart image after stats list", () => {
        const sw = new StatsWindow(activity);

        capturedCb();

        expect(body.children[0]).toBe(sw.jsonObject);
        expect(body.children[body.children.length - 1].tagName).toBe("IMG");
    });

    test("onmaximize reruns analytics and updates chart callback reference", () => {
        const sw = new StatsWindow(activity);
        const firstCb = capturedCb;
        global.getChartOptions.mockClear();

        widgetWin.onmaximize();

        expect(global.getChartOptions).toHaveBeenCalledTimes(1);
        expect(capturedCb).not.toBe(firstCb);
    });

    test("displayInfo renders all stats fields with correct Hz", () => {
        const sw = new StatsWindow(activity);

        sw.displayInfo({
            duples: 5,
            triplets: 2,
            quintuplets: 0,
            pitchNames: new Set(["A", "C#", "E"]),
            numberOfNotes: 20,
            lowestNote: ["A4", 60, 440],
            highestNote: ["C5", 72, 523.25],
            rests: 4,
            ornaments: 1
        });

        const html = sw.jsonObject.innerHTML;
        expect(html).toContain("duples: 5");
        expect(html).toContain("triplets: 2");
        expect(html).toContain("quintuplets: 0");
        expect(html).toContain("pitch names: A, C#, E");
        expect(html).toContain("number of notes: 20");
        expect(html).toContain("lowest note: A4");
        expect(html).toContain("lowest note: A4,440Hz");
        expect(html).toContain("highest note: C5");
        expect(html).toContain("highest note: C5,523Hz");
        expect(html).toContain("rests used: 4");
        expect(html).toContain("ornaments used: 1");
    });

    test("displayInfo does not throw and shows N/A when no notes were played", () => {
        const sw = new StatsWindow(activity);

        expect(() =>
            sw.displayInfo({
                duples: 0,
                triplets: 0,
                quintuplets: 0,
                pitchNames: new Set(),
                numberOfNotes: 0,
                rests: 0,
                ornaments: 0
            })
        ).not.toThrow();

        const html = sw.jsonObject.innerHTML;
        expect(html).toContain("lowest note: N/A");
        expect(html).toContain("highest note: N/A");
        expect(sw.jsonObject.children[7].textContent).toBe("Pitch range: N/A");
        expect(html).toContain("number of notes: 0");
    });

    const formatSemitones = value =>
        value.toLocaleString(undefined, { maximumSignificantDigits: 4 });
    const twoOctaves = (2).toLocaleString();

    test.each([
        [220, 440, `${formatSemitones(12)} 12-TET semitones (1 octave)`],
        [220, 440.0000000000001, `${formatSemitones(12)} 12-TET semitones (1 octave)`],
        [220, 880, `${formatSemitones(24)} 12-TET semitones (${twoOctaves} octaves)`],
        [440, 440, `${formatSemitones(0)} 12-TET semitones`],
        [440, 440 * 2 ** (1 / 24), `${formatSemitones(0.5)} 12-TET semitones`],
        [undefined, 440, "N/A"],
        [220, "440", "N/A"],
        [0, 440, "N/A"],
        [-220, 440, "N/A"],
        [220, Infinity, "N/A"],
        [NaN, 440, "N/A"],
        [440, 220, "N/A"]
    ])("displayInfo shows the pitch range for %s to %s Hz", (low, high, expected) => {
        const sw = new StatsWindow(activity);

        sw.displayInfo({ lowestNote: ["A3", 0, low], highestNote: ["A4", 1, high] });

        expect(sw.jsonObject.children[7].textContent).toBe(`Pitch range: ${expected}`);
    });

    test("refresh replaces the pitch range with a single updated row", () => {
        const sw = new StatsWindow(activity);
        sw.displayInfo({ lowestNote: ["A3", 0, 220], highestNote: ["A4", 1, 440] });
        capturedCb();

        sw.refresh();
        sw.displayInfo({ lowestNote: ["A3", 0, 220], highestNote: ["A5", 1, 880] });

        const rows = [...body.querySelectorAll("li")].filter(li =>
            li.textContent.startsWith("Pitch range:")
        );
        expect(rows.map(li => li.textContent)).toEqual([
            `Pitch range: ${formatSemitones(24)} 12-TET semitones (${twoOctaves} octaves)`
        ]);
    });

    test("displayInfo formats totalSeconds using formatSeconds when provided", () => {
        const sw = new StatsWindow(activity);
        global.formatSeconds = jest.fn().mockReturnValue("02:05");

        sw.displayInfo({
            duples: 1,
            triplets: 0,
            quintuplets: 0,
            pitchNames: new Set(["A4"]),
            numberOfNotes: 1,
            rests: 0,
            ornaments: 0,
            totalSeconds: 125
        });

        const html = sw.jsonObject.innerHTML;
        expect(html).toContain("total duration: 02:05");
        expect(global.formatSeconds).toHaveBeenCalledWith(125);
    });

    test("adds reload.svg Refresh button to toolbar and re-runs analytics on click", () => {
        const sw = new StatsWindow(activity);
        expect(widgetWin.addButton).toHaveBeenCalledWith("reload.svg", 32, "Refresh");

        const btnObj = widgetWin.addButton.mock.results[0].value;
        expect(typeof btnObj.onclick).toBe("function");

        global.analyzeProject.mockClear();
        btnObj.onclick();

        expect(global.analyzeProject).toHaveBeenCalledTimes(1);
    });

    test("refresh method clears body and re-executes doAnalytics", () => {
        const sw = new StatsWindow(activity);
        const stale = document.createElement("div");
        stale.textContent = "stale-data";
        body.appendChild(stale);

        global.analyzeProject.mockClear();
        sw.refresh();

        expect(body.textContent).not.toContain("stale-data");
        expect(global.analyzeProject).toHaveBeenCalledTimes(1);
    });

    test("guards against in-flight rapid double-clicks while refresh is running", () => {
        const sw = new StatsWindow(activity);
        global.analyzeProject.mockClear();

        sw._inFlight = true;
        sw.refresh();

        expect(global.analyzeProject).not.toHaveBeenCalled();
    });

    describe("busy-state release", () => {
        let errorSpy;

        beforeEach(() => {
            errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            document.body.style.cursor = "";
        });

        afterEach(() => {
            errorSpy.mockRestore();
        });

        test("chart callback clears activity.loading on the success path", () => {
            const sw = new StatsWindow(activity);
            expect(activity.loading).toBe(true);

            capturedCb();

            expect(activity.loading).toBe(false);
            expect(document.body.style.cursor).toBe("default");
        });

        test("a completed run releases _inFlight so Refresh works again", () => {
            // Asserting _inFlight === false straight after construction would
            // pass even if the success callback never released it, since it
            // starts false. Drive a full run, then prove the next refresh is
            // allowed to start analysis.
            const sw = new StatsWindow(activity);
            capturedCb();

            global.analyzeProject.mockClear();
            sw.refresh();

            expect(global.analyzeProject).toHaveBeenCalledTimes(1);
        });

        test("a throwing analyzeProject does not leave the UI wedged", () => {
            global.analyzeProject.mockImplementation(() => {
                throw new Error("malformed project data");
            });

            const sw = new StatsWindow(activity);

            expect(activity.loading).toBe(false);
            expect(document.body.style.cursor).toBe("default");
            expect(sw._inFlight).toBe(false);
            expect(errorSpy).toHaveBeenCalled();
        });

        test("a throwing chart constructor does not leave the UI wedged", () => {
            global.Chart.mockImplementation(() => ({
                Radar: () => {
                    throw new Error("chart render failed");
                }
            }));

            const sw = new StatsWindow(activity);

            expect(activity.loading).toBe(false);
            expect(document.body.style.cursor).toBe("default");
            expect(sw._inFlight).toBe(false);
        });

        test("constructing the widget does not rethrow when analysis fails", () => {
            global.runAnalytics.mockImplementation(() => {
                throw new Error("worker crashed");
            });

            expect(() => new StatsWindow(activity)).not.toThrow();
        });

        test("Refresh still works after a failed analysis", () => {
            global.analyzeProject.mockImplementation(() => {
                throw new Error("malformed project data");
            });
            const sw = new StatsWindow(activity);

            // Recover: the next run succeeds, and must not be blocked by the
            // _inFlight flag left over from the failed one.
            global.analyzeProject.mockReturnValue([1]);
            global.analyzeProject.mockClear();
            sw.refresh();

            expect(global.analyzeProject).toHaveBeenCalledTimes(1);
        });

        test("missing canvas element releases busy state without throwing and recovers on Refresh", () => {
            const sw = new StatsWindow(activity);
            capturedCb();
            global.docById.mockReturnValueOnce(null);
            global.analyzeProject.mockClear();

            expect(() => sw.refresh()).not.toThrow();
            expect(activity.loading).toBe(false);
            expect(document.body.style.cursor).toBe("default");
            expect(sw._inFlight).toBe(false);
            expect(global.analyzeProject).not.toHaveBeenCalled();

            sw.refresh();
            expect(global.analyzeProject).toHaveBeenCalledTimes(1);
        });

        test("null 2D canvas context releases busy state and recovers on Refresh", () => {
            const sw = new StatsWindow(activity);
            capturedCb();
            myChartMock.getContext.mockReturnValueOnce(null);
            global.analyzeProject.mockClear();

            expect(() => sw.refresh()).not.toThrow();
            expect(activity.loading).toBe(false);
            expect(document.body.style.cursor).toBe("default");
            expect(sw._inFlight).toBe(false);
            expect(global.analyzeProject).not.toHaveBeenCalled();

            sw.refresh();
            expect(global.analyzeProject).toHaveBeenCalledTimes(1);
        });

        test("maximizing with an unavailable canvas releases prior loading state", () => {
            const sw = new StatsWindow(activity);
            sw._inFlight = true;
            expect(activity.loading).toBe(true);
            global.docById.mockReturnValueOnce(null);

            expect(() => widgetWin.onmaximize()).not.toThrow();
            expect(activity.loading).toBe(false);
            expect(document.body.style.cursor).toBe("default");
            expect(sw._inFlight).toBe(false);
        });

        test("displayInfo ignores calls when jsonObject or stats are unavailable", () => {
            const sw = new StatsWindow(activity);
            sw.jsonObject = null;

            expect(() => sw.displayInfo({})).not.toThrow();

            sw.doAnalytics();
            expect(() => sw.displayInfo(null)).not.toThrow();
        });
    });
});
