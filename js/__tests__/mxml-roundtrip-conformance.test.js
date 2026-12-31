// Copyright (c) 2026 Sugarlabs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

"use strict";

// MusicXML export -> import round-trip conformance.
//
// Each case starts from a notationStaging structure, runs it through the real
// exporter and importer (see mxml-roundtrip-harness.js), and asserts that the
// musical content a round trip must preserve comes back. Every case here is a
// property that already holds on the current code: the corpus is the safety net
// that keeps future changes from silently dropping notes, rests, pitches, drums
// or staccato marks. A new case that fails is a genuine round-trip gap.

const { roundTrip, note, importMxmlDetailed } = require("./mxml-roundtrip-harness");

describe("MusicXML export -> import round trip", () => {
    it("keeps a single pitched quarter note", async () => {
        const { summary } = await roundTrip({ 0: [note(["C4"])] });

        expect(summary.noteCount).toBeGreaterThanOrEqual(1);
        expect(summary.pitches).toEqual(["C"]);
        expect(summary.drums).toEqual([]);
        expect(summary.staccatoCount).toBe(0);
    });

    it("keeps a rest between two notes", async () => {
        const { summary } = await roundTrip({ 0: [note(["C4"]), note(["R"]), note(["D4"])] });

        expect(summary.restCount).toBeGreaterThanOrEqual(1);
        expect(summary.pitches).toEqual(["C", "D"]);
        expect(summary.drums).toEqual([]);
    });

    it("keeps three distinct pitches", async () => {
        const { summary } = await roundTrip({
            0: [note(["C4"]), note(["D4"]), note(["E4"])]
        });

        expect(summary.pitches).toEqual(["C", "D", "E"]);
        expect(summary.noteCount).toBeGreaterThanOrEqual(3);
    });

    it("keeps every pitch of a chord", async () => {
        const { summary } = await roundTrip({ 0: [note(["C4", "E4", "G4"])] });

        expect(summary.pitches).toEqual(["C", "E", "G"]);
    });

    it("keeps a staccato mark on a note", async () => {
        const { summary } = await roundTrip({ 0: [note(["C4"], 4, { staccato: true })] });

        expect(summary.staccatoCount).toBe(1);
        expect(summary.pitches).toEqual(["C"]);
    });

    it("keeps both drums of a two-drum note", async () => {
        const { summary } = await roundTrip({
            0: [note(["R"], 4, { drums: ["kick drum", "snare drum"] })]
        });

        expect(summary.drums).toEqual(["kick drum", "snare drum"]);
    });
});

describe("MusicXML import rejection", () => {
    it("reports an error and loads nothing for malformed XML", async () => {
        const { errors, loadCalls, result } = await importMxmlDetailed("<score-partwise><part>");

        expect(errors).toHaveLength(1);
        expect(loadCalls).toBe(0);
        expect(result).toBeNull();
    });

    it("reports an error and loads nothing for valid XML with no importable part", async () => {
        const xml =
            '<?xml version="1.0" encoding="UTF-8"?>' +
            '<score-partwise version="3.1"><part-list></part-list></score-partwise>';
        const { errors, loadCalls, result } = await importMxmlDetailed(xml);

        expect(errors).toHaveLength(1);
        expect(loadCalls).toBe(0);
        expect(result).toBeNull();
    });
});
