// Copyright (c) 2026 Music Blocks contributors
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

const zlib = require("zlib");
const ZipHelper = require("../ZipHelper");

const EOCD_SIG = 0x06054b50;
const CENTRAL_DIR_SIG = 0x02014b50;

function findCentralDirOffset(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let i = bytes.length - 22; i >= 0; i--) {
        if (view.getUint32(i, true) === EOCD_SIG) {
            return { eocdOffset: i, cdOffset: view.getUint32(i + 16, true) };
        }
    }
    throw new Error("EOCD not found in test archive");
}

function appendArchiveComment(zipBytes, commentBytes) {
    const out = new Uint8Array(zipBytes.length + commentBytes.length);
    out.set(zipBytes, 0);
    out.set(commentBytes, zipBytes.length);
    const view = new DataView(out.buffer);
    view.setUint16(zipBytes.length - 2, commentBytes.length, true);
    return out;
}

describe("ZipHelper", () => {
    test("round-trips empty archive, strings, Uint8Array, null/undefined, and UTF-8 names", async () => {
        expect(await ZipHelper.parseZip(ZipHelper.createZip([]))).toEqual([]);

        const raw = new Uint8Array([0, 1, 2, 255]);
        const archive = ZipHelper.createZip([
            { name: "folder/", data: "" },
            { name: "mélodie/note-🎵.json", data: '{"ok":true}', modified: new Date(2026, 0, 2) },
            { name: "bytes.bin", data: raw },
            { name: "null.txt", data: null },
            { name: "undef.txt", data: undefined }
        ]);

        const entries = await ZipHelper.parseZip(archive);
        expect(entries).toHaveLength(4);
        expect(entries[0].name).toBe("mélodie/note-🎵.json");
        expect(ZipHelper.decodeUtf8(entries[0].data)).toBe('{"ok":true}');
        expect(entries[1].name).toBe("bytes.bin");
        expect(Array.from(entries[1].data)).toEqual([0, 1, 2, 255]);
        expect(ZipHelper.decodeUtf8(entries[2].data)).toBe("");
        expect(ZipHelper.decodeUtf8(entries[3].data)).toBe("");
    });

    test("accepts ArrayBuffer and TypedArray view inputs", async () => {
        const zip = ZipHelper.createZip([{ name: "a.txt", data: "hi" }]);
        const padded = new Uint8Array(zip.length + 8);
        padded.set(zip, 4);
        const view = new DataView(padded.buffer, 4, zip.length);

        const fromBuf = await ZipHelper.parseZip(zip.buffer.slice(0));
        const fromView = await ZipHelper.parseZip(view);
        expect(ZipHelper.decodeUtf8(fromBuf[0].data)).toBe("hi");
        expect(ZipHelper.decodeUtf8(fromView[0].data)).toBe("hi");
    });

    test("validates EOCD comment length so EOCD signature bytes inside a comment do not spoof parsing", async () => {
        const zip = ZipHelper.createZip([{ name: "hello.txt", data: "world" }]);
        const fakeSigComment = new Uint8Array(26);
        const commentView = new DataView(fakeSigComment.buffer);
        commentView.setUint32(0, EOCD_SIG, true);
        commentView.setUint16(20, 0, true);

        const withComment = appendArchiveComment(zip, fakeSigComment);
        const entries = await ZipHelper.parseZip(withComment);
        expect(entries).toHaveLength(1);
        expect(entries[0].name).toBe("hello.txt");
        expect(ZipHelper.decodeUtf8(entries[0].data)).toBe("world");
    });

    test("rejects central directory entries whose extra/comment length extends past EOCD", async () => {
        const zip = ZipHelper.createZip([{ name: "a.txt", data: "abc" }]);
        const { cdOffset } = findCentralDirOffset(zip);
        const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
        expect(view.getUint32(cdOffset, true)).toBe(CENTRAL_DIR_SIG);

        // Inflate extraLen so pos + 46 + nameLen + extraLen + commentLen > eocdOffset
        view.setUint16(cdOffset + 30, 50, true);

        await expect(ZipHelper.parseZip(zip)).rejects.toThrow("Invalid ZIP central directory");
    });

    test("rejects STORE entries where compressedSize does not match uncompressedSize", async () => {
        const zip = ZipHelper.createZip([{ name: "a.txt", data: "abc" }]);
        const { cdOffset } = findCentralDirOffset(zip);
        const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);

        view.setUint32(cdOffset + 24, 99, true);

        await expect(ZipHelper.parseZip(zip)).rejects.toThrow("Invalid ZIP entry bounds");
    });

    test("rejects invalid inputs, bad CRC, encrypted entries, and unsupported methods", async () => {
        expect(() => ZipHelper.createZip("nope")).toThrow(TypeError);
        await expect(ZipHelper.parseZip("nope")).rejects.toThrow(TypeError);
        await expect(ZipHelper.parseZip(new Uint8Array(10))).rejects.toThrow("Invalid ZIP archive");
        await expect(ZipHelper.parseZip(new Uint8Array(30))).rejects.toThrow("Invalid ZIP archive");

        const badCrc = ZipHelper.createZip([{ name: "a.txt", data: "abc" }]);
        badCrc[badCrc.length - 1] ^= 0;
        const { cdOffset } = findCentralDirOffset(badCrc);
        const badCrcView = new DataView(badCrc.buffer, badCrc.byteOffset, badCrc.byteLength);
        badCrcView.setUint32(cdOffset + 16, badCrcView.getUint32(cdOffset + 16, true) ^ 1, true);
        await expect(ZipHelper.parseZip(badCrc)).rejects.toThrow("ZIP CRC mismatch for a.txt");

        const encrypted = ZipHelper.createZip([{ name: "a.txt", data: "abc" }]);
        const encCd = findCentralDirOffset(encrypted).cdOffset;
        new DataView(encrypted.buffer, encrypted.byteOffset, encrypted.byteLength).setUint16(
            encCd + 8,
            0x0001,
            true
        );
        await expect(ZipHelper.parseZip(encrypted)).rejects.toThrow(
            "Encrypted ZIP entries are not supported"
        );

        const badMethod = ZipHelper.createZip([{ name: "a.txt", data: "abc" }]);
        const methCd = findCentralDirOffset(badMethod).cdOffset;
        new DataView(badMethod.buffer, badMethod.byteOffset, badMethod.byteLength).setUint16(
            methCd + 10,
            99,
            true
        );
        await expect(ZipHelper.parseZip(badMethod)).rejects.toThrow(
            "Unsupported ZIP compression method: 99"
        );
    });

    test("parses DEFLATE-compressed entry cleanly", async () => {
        const plain = Buffer.from("music blocks backup test payload", "utf8");
        const deflated = zlib.deflateRawSync(plain);

        // Reuse createZip to build a valid STORE archive then swap payload to DEFLATE
        // Wrap Buffer in Uint8Array so jsdom realm instanceof Uint8Array matches
        const deflatedBytes = Uint8Array.from(deflated);
        const zip = ZipHelper.createZip([{ name: "data.txt", data: deflatedBytes }]);
        const { cdOffset } = findCentralDirOffset(zip);
        const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);

        // Compute CRC-32 of the uncompressed plaintext using zlib.crc32 (Node 22+) or manual fallback
        const expectedCrc =
            typeof zlib.crc32 === "function"
                ? zlib.crc32(plain) >>> 0
                : (() => {
                      let crc = 0xffffffff;
                      for (let i = 0; i < plain.length; i++) {
                          crc ^= plain[i];
                          for (let k = 0; k < 8; k++) {
                              crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
                          }
                      }
                      return (crc ^ 0xffffffff) >>> 0;
                  })();

        view.setUint16(cdOffset + 10, 8, true);
        view.setUint32(cdOffset + 16, expectedCrc, true);
        view.setUint32(cdOffset + 24, plain.length, true);

        const entries = await ZipHelper.parseZip(zip);
        expect(entries).toHaveLength(1);
        expect(ZipHelper.decodeUtf8(entries[0].data)).toBe("music blocks backup test payload");
    });
});
