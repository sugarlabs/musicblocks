const { createWidgetLifecycle, aiWidgetConsent } = require("../ai-widget-lifecycle");

describe("ai-widget-lifecycle", () => {
    let lifecycle;
    let isActive;

    beforeEach(() => {
        global.fetch = jest.fn();
        isActive = jest.fn(() => true);
        lifecycle = createWidgetLifecycle({}, isActive);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("starts unmounted with no pending requests", () => {
        expect(lifecycle.isMounted).toBe(false);
        expect(lifecycle.pendingRequests.size).toBe(0);
        expect(lifecycle.isWidgetActive()).toBe(false);
    });

    it("reports active only while mounted and the callback passes", () => {
        lifecycle.isMounted = true;
        expect(lifecycle.isWidgetActive()).toBe(true);

        isActive.mockReturnValue(false);
        expect(lifecycle.isWidgetActive()).toBe(false);
    });

    describe("mount generations", () => {
        it("starts a new generation on every mount", () => {
            const first = lifecycle.mount();
            expect(lifecycle.isMounted).toBe(true);

            lifecycle.unmount();
            expect(lifecycle.isMounted).toBe(false);

            const second = lifecycle.mount();
            expect(second).not.toBe(first);
        });

        it("recognizes the generation of the current mount", () => {
            const generation = lifecycle.mount();

            expect(lifecycle.isSameMount(generation)).toBe(true);
        });

        it("rejects a generation captured before a close and reopen", () => {
            const generation = lifecycle.mount();

            lifecycle.unmount();
            lifecycle.mount();

            // The widget looks active again, but the captured generation is stale.
            expect(lifecycle.isWidgetActive()).toBe(true);
            expect(lifecycle.isSameMount(generation)).toBe(false);
        });

        it("rejects a generation captured before a close that has no reopen", () => {
            const generation = lifecycle.mount();

            lifecycle.unmount();

            expect(lifecycle.isSameMount(generation)).toBe(false);
        });
    });

    it("aborts and clears pending requests", () => {
        const abortSpy = jest.fn();
        lifecycle.pendingRequests.add({ abort: abortSpy });

        lifecycle.abortPendingRequests();

        expect(abortSpy).toHaveBeenCalled();
        expect(lifecycle.pendingRequests.size).toBe(0);
    });

    it("tracks in-flight requests and releases them on success", async () => {
        global.fetch.mockResolvedValue({
            ok: true,
            json: async () => ({ result: "ok" })
        });

        const promise = lifecycle.postJSON("http://localhost/api", { a: 1 });
        expect(lifecycle.pendingRequests.size).toBe(1);

        await expect(promise).resolves.toEqual({ result: "ok" });
        expect(lifecycle.pendingRequests.size).toBe(0);
    });

    it("releases a request after a network failure", async () => {
        global.fetch.mockRejectedValue(new Error("network down"));

        await expect(
            lifecycle.postJSON("http://localhost/api", {}, undefined, "request failed")
        ).resolves.toEqual({ error: "request failed" });
        expect(lifecycle.pendingRequests.size).toBe(0);
    });

    it("releases a request after an abort", async () => {
        global.fetch.mockImplementation(
            () =>
                new Promise((resolve, reject) => {
                    const controller = lifecycle.pendingRequests.values().next().value;
                    controller.signal.addEventListener("abort", () => {
                        const error = new Error("aborted");
                        error.name = "AbortError";
                        reject(error);
                    });
                })
        );

        const promise = lifecycle.postJSON("http://localhost/api", {});
        lifecycle.abortPendingRequests();

        await expect(promise).resolves.toBeNull();
        expect(lifecycle.pendingRequests.size).toBe(0);
    });

    describe("with fake timers", () => {
        beforeEach(() => {
            jest.useFakeTimers();
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        it("aborts a stalled request after the timeout and returns the error value", async () => {
            global.fetch.mockImplementation(
                () =>
                    new Promise((resolve, reject) => {
                        const controller = lifecycle.pendingRequests.values().next().value;
                        controller.signal.addEventListener("abort", () => {
                            const error = new Error("aborted");
                            error.name = "AbortError";
                            reject(error);
                        });
                    })
            );

            const promise = lifecycle.postJSON("http://localhost/api", {}, 1000, "timed out");

            const assertion = expect(promise).resolves.toEqual({ error: "timed out" });
            await Promise.resolve();
            jest.advanceTimersByTime(1001);
            await assertion;
        });

        it("aborts a stalled non-OK HTTP body read after timeout and returns the error value", async () => {
            global.fetch.mockImplementation(
                () =>
                    new Promise(resolve => {
                        const controller = lifecycle.pendingRequests.values().next().value;
                        resolve({
                            ok: false,
                            status: 429,
                            statusText: "Too Many Requests",
                            json: () =>
                                new Promise((_, reject) => {
                                    controller.signal.addEventListener("abort", () => {
                                        const error = new Error("aborted");
                                        error.name = "AbortError";
                                        reject(error);
                                    });
                                })
                        });
                    })
            );

            const promise = lifecycle.postJSON("http://localhost/api", {}, 1000, "timed out");

            const assertion = expect(promise).resolves.toEqual({ error: "timed out" });
            await Promise.resolve();
            jest.advanceTimersByTime(1001);
            await assertion;
        });

        it("throws on timeout when throwOnError is set", async () => {
            global.fetch.mockImplementation(
                () =>
                    new Promise((resolve, reject) => {
                        const controller = lifecycle.pendingRequests.values().next().value;
                        controller.signal.addEventListener("abort", () => {
                            const error = new Error("aborted");
                            error.name = "AbortError";
                            reject(error);
                        });
                    })
            );

            const promise = lifecycle.postJSON("http://localhost/api", {}, 1000, null, true);

            const assertion = expect(promise).rejects.toThrow();
            await Promise.resolve();
            jest.advanceTimersByTime(1001);
            await assertion;
        });
    });

    it("throws on HTTP error when throwOnError is set", async () => {
        global.fetch.mockResolvedValue({
            ok: false,
            status: 500,
            statusText: "Internal Server Error",
            json: async () => ({})
        });

        await expect(
            lifecycle.postJSON("http://localhost/api", {}, null, null, true)
        ).rejects.toThrow("HTTP 500: Internal Server Error");
    });

    it("keeps the server's reply on the error thrown for an HTTP error", async () => {
        global.fetch.mockResolvedValue({
            ok: false,
            status: 429,
            statusText: "Too Many Requests",
            json: async () => ({ error: "Please wait a little." })
        });

        await expect(
            lifecycle.postJSON("http://localhost/api", {}, null, null, true)
        ).rejects.toMatchObject({ status: 429, reply: { error: "Please wait a little." } });
    });

    it("returns reply.error on non-OK JSON responses and falls back to errorMessage on FastAPI detail without throwOnError", async () => {
        global.fetch.mockResolvedValueOnce({
            ok: false,
            status: 429,
            statusText: "Too Many Requests",
            json: async () => ({ error: "Please wait a little." })
        });
        await expect(
            lifecycle.postJSON("http://localhost/api", {}, null, "fallback error")
        ).resolves.toEqual({ error: "Please wait a little." });

        global.fetch.mockResolvedValueOnce({
            ok: false,
            status: 404,
            statusText: "Not Found",
            json: async () => ({ detail: "Not Found" })
        });
        await expect(
            lifecycle.postJSON("http://localhost/api", {}, null, "fallback error")
        ).resolves.toEqual({ error: "fallback error" });
    });

    it("returns errorMessage without throwing SyntaxError on non-JSON HTTP error responses", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        global.fetch.mockResolvedValue({
            ok: false,
            status: 502,
            statusText: "Bad Gateway",
            json: async () => {
                throw new SyntaxError("Unexpected token '<'");
            }
        });

        await expect(
            lifecycle.postJSON("http://localhost/api", {}, null, "fallback error")
        ).resolves.toEqual({ error: "fallback error" });
        expect(errorSpy).not.toHaveBeenCalled();
        errorSpy.mockRestore();
    });

    it("preserves explicit cancellation when aborted while reading a non-OK response body", async () => {
        let abortListenerAttached;
        const ready = new Promise(resolve => {
            abortListenerAttached = resolve;
        });

        global.fetch.mockImplementation(async () => {
            const controller = lifecycle.pendingRequests.values().next().value;
            return {
                ok: false,
                status: 429,
                statusText: "Too Many Requests",
                json: () =>
                    new Promise((_, reject) => {
                        controller.signal.addEventListener("abort", () => {
                            const error = new Error("aborted");
                            error.name = "AbortError";
                            reject(error);
                        });
                        abortListenerAttached();
                    })
            };
        });

        const promise = lifecycle.postJSON("http://localhost/api", {}, null, "fallback error");
        await ready;
        lifecycle.abortPendingRequests();

        await expect(promise).resolves.toBeNull();
        expect(lifecycle.pendingRequests.size).toBe(0);
    });

    it.each([null, "text", 42, true])(
        "returns errorMessage when a non-throwing request resolves with %p JSON",
        async payload => {
            global.fetch.mockResolvedValue({
                ok: true,
                json: async () => payload
            });

            await expect(
                lifecycle.postJSON("http://localhost/api", {}, null, "fallback error")
            ).resolves.toEqual({ error: "fallback error" });
        }
    );

    it("extracts trimmed user-facing server error reasons from reply.error", () => {
        expect(lifecycle.extractErrorReason({ reply: { error: "  from error  " } })).toBe(
            "from error"
        );
        expect(lifecycle.extractErrorReason({ reply: { error: "   " } })).toBe("");
        expect(lifecycle.extractErrorReason({ reply: { error: 123 } })).toBe("");
        expect(lifecycle.extractErrorReason({ reply: { error: {} } })).toBe("");
        expect(lifecycle.extractErrorReason({ reply: { detail: "Not Found" } })).toBe("");
        expect(lifecycle.extractErrorReason({ reply: null })).toBe("");
        expect(lifecycle.extractErrorReason(null)).toBe("");
    });

    it("reads the open project's id, or undefined before Planet loads", () => {
        const widget = {};
        const tracker = createWidgetLifecycle(widget, () => true);
        expect(tracker.projectId()).toBeUndefined();

        widget.activity = { planet: { getCurrentProjectID: () => "1234" } };
        expect(tracker.projectId()).toBe("1234");
    });

    describe("consent", () => {
        let container;

        beforeEach(() => {
            global._ = text => text;
            aiWidgetConsent.given = false;
            container = document.createElement("div");
        });

        it("counts consent given in one widget for the other", () => {
            const other = createWidgetLifecycle({}, () => true);
            expect(other.hasConsent()).toBe(false);

            lifecycle.giveConsent();

            expect(other.hasConsent()).toBe(true);
        });

        it("gives consent and runs the waiting request when the child agrees", () => {
            const onAgree = jest.fn();
            const onDecline = jest.fn();
            lifecycle.showConsentBanner(container, {
                classPrefix: "reflection",
                text: "Reflection will send your project to: ",
                url: "http://localhost:8000",
                onAgree,
                onDecline
            });
            const banner = container.querySelector(".reflection-consent-banner");
            expect(banner.textContent).toContain("Before we start");
            expect(banner.textContent).toContain("http://localhost:8000");

            banner.querySelectorAll("button")[0].onclick();

            expect(lifecycle.hasConsent()).toBe(true);
            expect(onAgree).toHaveBeenCalledTimes(1);
            expect(onDecline).not.toHaveBeenCalled();
            expect(container.querySelector(".reflection-consent-banner")).toBeNull();
        });

        it("gives no consent when the child declines", () => {
            const onAgree = jest.fn();
            const onDecline = jest.fn();
            const options = { classPrefix: "reflection", text: "", url: "", onAgree, onDecline };
            lifecycle.showConsentBanner(container, options);
            // Asking again replaces the banner instead of stacking a second one.
            lifecycle.showConsentBanner(container, options);
            expect(container.querySelectorAll(".reflection-consent-banner").length).toBe(1);

            container.querySelector(".reflection-cancel-btn").onclick();

            expect(lifecycle.hasConsent()).toBe(false);
            expect(onDecline).toHaveBeenCalledTimes(1);
            expect(onAgree).not.toHaveBeenCalled();
            expect(container.querySelector(".reflection-consent-banner")).toBeNull();
        });

        it("sets region ARIA, button types, wrap layout, and outline visibility", () => {
            lifecycle.showConsentBanner(container, {
                classPrefix: "reflection",
                text: "Send to ",
                url: "http://localhost:8000",
                onAgree: jest.fn(),
                onDecline: jest.fn()
            });

            const banner = container.querySelector(".ai-consent-banner");
            const acceptBtn = banner.querySelector(".ai-consent-accept");
            const declineBtn = banner.querySelector(".ai-consent-cancel");

            expect(banner.classList.contains("reflection-consent-banner")).toBe(true);
            expect(banner.getAttribute("role")).toBe("region");
            const titleId = banner.getAttribute("aria-labelledby");
            expect(titleId).toMatch(/^reflection-consent-title-\d+$/);
            expect(banner.querySelector(`#${titleId}`).textContent).toBe("Before we start");
            expect(acceptBtn.type).toBe("button");
            expect(acceptBtn.classList.contains("reflection-accept-btn")).toBe(true);
            expect(acceptBtn.style.outline).toBe("2px solid transparent");
            expect(acceptBtn.parentElement.style.flexWrap).toBe("wrap");
            expect(declineBtn.type).toBe("button");
            expect(declineBtn.classList.contains("reflection-cancel-btn")).toBe(true);
            expect(declineBtn.style.outline).toBe("2px solid transparent");
        });

        it("defaults class prefix to ai when classPrefix is omitted", () => {
            const banner = lifecycle.showConsentBanner(container, {
                text: "Send to ",
                url: "http://localhost:8000",
                onAgree: jest.fn(),
                onDecline: jest.fn()
            });

            const titleId = banner.getAttribute("aria-labelledby");
            expect(banner.classList.contains("ai-consent-banner")).toBe(true);
            expect(titleId).toMatch(/^ai-consent-title-\d+$/);
            expect(banner.querySelector(`#${titleId}`)).not.toBeNull();
        });

        it("assigns unique title IDs across separate consent banners with the same prefix", () => {
            const otherContainer = document.createElement("div");
            const first = lifecycle.showConsentBanner(container, {
                classPrefix: "reflection",
                text: "Send to ",
                url: "http://localhost:8000",
                onAgree: jest.fn(),
                onDecline: jest.fn()
            });
            const second = lifecycle.showConsentBanner(otherContainer, {
                classPrefix: "reflection",
                text: "Send to ",
                url: "http://localhost:8000",
                onAgree: jest.fn(),
                onDecline: jest.fn()
            });

            expect(first.getAttribute("aria-labelledby")).not.toBe(
                second.getAttribute("aria-labelledby")
            );
            expect(first.querySelector("div").id).toBe(first.getAttribute("aria-labelledby"));
            expect(second.querySelector("div").id).toBe(second.getAttribute("aria-labelledby"));
        });

        it("replaces only banners with the same prefix when classPrefix is omitted", () => {
            lifecycle.showConsentBanner(container, {
                classPrefix: "reflection",
                text: "Send to ",
                url: "http://localhost:8000",
                onAgree: jest.fn(),
                onDecline: jest.fn()
            });
            lifecycle.showConsentBanner(container, {
                text: "Send to ",
                url: "http://localhost:8000",
                onAgree: jest.fn(),
                onDecline: jest.fn()
            });
            lifecycle.showConsentBanner(container, {
                text: "Send again to ",
                url: "http://localhost:8000",
                onAgree: jest.fn(),
                onDecline: jest.fn()
            });

            expect(container.querySelectorAll(".reflection-consent-banner")).toHaveLength(1);
            expect(container.querySelectorAll(".ai-consent-banner")).toHaveLength(2);
        });
    });
});
