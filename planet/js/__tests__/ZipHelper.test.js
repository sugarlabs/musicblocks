/**
 * MusicBlocks v3.4.1
 *
 * @copyright 2026 Music Blocks contributors
 *
 * @license
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

const ZipHelper = require("../ZipHelper.js");

describe("ZipHelper", () => {
    describe("createZip / parseZip round-trip", () => {
        test("throws TypeError when entries is not an array", () => {
            expect(() => ZipHelper.createZip(null)).toThrow(TypeError);
            expect(() => ZipHelper.createZip("not-an-array")).toThrow(TypeError);
        });

        test("creates and parses an empty archive", async () => {
            const zip = ZipHelper.createZip([]);
            expect(zip).toBeInstanceOf(Uint8Array);
            expect(zip.length).toBe(22);
            const entries = await ZipHelper.parseZip(zip);
            expect(entries).toEqual([]);
        });

        test("round-trips ASCII and UTF-8 filenames with string, Uint8Array, null, and undefined data", async () => {
            const binary = new Uint8Array([0, 1, 2, 127, 128, 255]);
            const zip = ZipHelper.createZip([
                {
                    name: "metadata.json",
                    data: '{"title":"Bansuri"}',
                    modified: new Date(1970, 0, 1)
                },
                {
                    name: "notes/रागमाला.txt",
                    data: "Sa Re Ga Pa",
                    modified: new Date(2150, 11, 31)
                },
                { name: "raw.bin", data: binary },
                { name: "empty-null.txt", data: null },
                { name: "empty-undef.txt", data: undefined },
                { name: "folder/", data: "" }
            ]);

            const parsed = await ZipHelper.parseZip(zip);
            expect(parsed.map(e => e.name)).toEqual([
                "metadata.json",
                "notes/रागमाला.txt",
                "raw.bin",
                "empty-null.txt",
                "empty-undef.txt"
            ]);
            expect(ZipHelper.decodeUtf8(parsed[0].data)).toBe('{"title":"Bansuri"}');
            expect(ZipHelper.decodeUtf8(parsed[1].data)).toBe("Sa Re Ga Pa");
            expect(Array.from(parsed[2].data)).toEqual(Array.from(binary));
            expect(parsed[3].data.length).toBe(0);
            expect(parsed[4].data.length).toBe(0);
        });

        test("clamps DOS modification years to the 1980-2107 range", () => {
            const earlyZip = ZipHelper.createZip([
                { name: "early.txt", data: "", modified: new Date(1970, 0, 1) }
            ]);
            const earlyView = new DataView(
                earlyZip.buffer,
                earlyZip.byteOffset,
                earlyZip.byteLength
            );
            const earlyDosDate = earlyView.getUint16(12, true);
            expect(((earlyDosDate >>> 9) & 0x7f) + 1980).toBe(1980);

            const lateZip = ZipHelper.createZip([
                { name: "late.txt", data: "", modified: new Date(2150, 11, 31) }
            ]);
            const lateView = new DataView(lateZip.buffer, lateZip.byteOffset, lateZip.byteLength);
            const lateDosDate = lateView.getUint16(12, true);
            expect(((lateDosDate >>> 9) & 0x7f) + 1980).toBe(2107);
        });

        test("accepts ArrayBuffer and TypedArray views in parseZip", async () => {
            const zip = ZipHelper.createZip([{ name: "a.txt", data: "hello" }]);
            const parsedFromBuffer = await ZipHelper.parseZip(zip.buffer);
            expect(ZipHelper.decodeUtf8(parsedFromBuffer[0].data)).toBe("hello");

            const view = new Int8Array(zip.buffer, zip.byteOffset, zip.byteLength);
            const parsedFromView = await ZipHelper.parseZip(view);
            expect(ZipHelper.decodeUtf8(parsedFromView[0].data)).toBe("hello");
        });
    });

    describe("parseZip error handling", () => {
        test("throws TypeError on unsupported input type", async () => {
            await expect(ZipHelper.parseZip("invalid")).rejects.toThrow(TypeError);
        });

        test("throws on truncated or non-ZIP bytes", async () => {
            await expect(ZipHelper.parseZip(new Uint8Array(10))).rejects.toThrow(
                "Invalid ZIP archive"
            );
            await expect(ZipHelper.parseZip(new Uint8Array(32))).rejects.toThrow(
                "Invalid ZIP archive"
            );
        });

        test("throws on CRC mismatch when file data is tampered with", async () => {
            const zip = ZipHelper.createZip([{ name: "note.txt", data: "abc" }]);
            const tampered = zip.slice();
            // File payload starts right after local header (30 + filename length 8 = 38)
            tampered[38] ^= 0xff;
            await expect(ZipHelper.parseZip(tampered)).rejects.toThrow(
                "ZIP CRC mismatch for note.txt"
            );
        });

        test("throws on encrypted ZIP entry", async () => {
            const zip = ZipHelper.createZip([{ name: "secret.txt", data: "hi" }]);
            const encrypted = zip.slice();
            // Central directory starts after local header (30 + 10) + data (2) = 42
            // General purpose bit flag is at offset +8 inside central directory header
            encrypted[42 + 8] |= 0x01;
            await expect(ZipHelper.parseZip(encrypted)).rejects.toThrow(
                "Encrypted ZIP entries are not supported"
            );
        });
    });

    describe("decodeUtf8", () => {
        test("decodes UTF-8 byte sequences", () => {
            const bytes = new Uint8Array([0x6d, 0x75, 0x73, 0x69, 0x63]);
            expect(ZipHelper.decodeUtf8(bytes)).toBe("music");
        });
    });
});
