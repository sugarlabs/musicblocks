/* global DecompressionStream */

/**
 * Minimal dependency-free ZIP (PKZIP) writer and reader for Local Planet backups.
 * Writes standard STORE (method 0) archives with UTF-8 filenames and CRC-32,
 * and reads both STORE (0) and DEFLATE (8) archives.
 */
const ZipHelper = (() => {
    const LOCAL_FILE_HEADER_SIG = 0x04034b50;
    const CENTRAL_DIR_HEADER_SIG = 0x02014b50;
    const END_OF_CENTRAL_DIR_SIG = 0x06054b50;
    const METHOD_STORE = 0;
    const METHOD_DEFLATE = 8;
    const UTF8_FLAG = 0x0800;

    const crcTable = (() => {
        const table = new Uint32Array(256);
        for (let i = 0; i < 256; i++) {
            let c = i;
            for (let k = 0; k < 8; k++) {
                c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
            }
            table[i] = c >>> 0;
        }
        return table;
    })();

    function crc32(bytes) {
        let crc = 0xffffffff;
        for (let i = 0; i < bytes.length; i++) {
            crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
        }
        return (crc ^ 0xffffffff) >>> 0;
    }

    function encodeUtf8(str) {
        if (typeof TextEncoder !== "undefined") {
            return new TextEncoder().encode(str);
        }
        const utf8 = unescape(encodeURIComponent(str));
        const bytes = new Uint8Array(utf8.length);
        for (let i = 0; i < utf8.length; i++) {
            bytes[i] = utf8.charCodeAt(i);
        }
        return bytes;
    }

    function decodeUtf8(bytes) {
        if (typeof TextDecoder !== "undefined") {
            return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
        }
        let str = "";
        for (let i = 0; i < bytes.length; i++) {
            str += String.fromCharCode(bytes[i]);
        }
        try {
            return decodeURIComponent(escape(str));
        } catch {
            return str;
        }
    }

    function toDosDateTime(timestamp) {
        const date = timestamp instanceof Date ? timestamp : new Date(timestamp || Date.now());
        const year = Math.max(1980, Math.min(2107, date.getFullYear()));
        const month = date.getMonth() + 1;
        const day = date.getDate();
        const hours = date.getHours();
        const minutes = date.getMinutes();
        const seconds = Math.floor(date.getSeconds() / 2);
        const dosTime = (hours << 11) | (minutes << 5) | seconds;
        const dosDate = ((year - 1980) << 9) | (month << 5) | day;
        return { dosTime, dosDate };
    }

    function createZip(entries) {
        if (!Array.isArray(entries)) {
            throw new TypeError("entries must be an array");
        }

        const prepared = [];
        let localOffset = 0;
        let centralDirSize = 0;

        for (const entry of entries) {
            const nameBytes = encodeUtf8(String(entry.name));
            const dataBytes =
                entry.data instanceof Uint8Array
                    ? entry.data
                    : encodeUtf8(
                          entry.data === null || entry.data === undefined ? "" : String(entry.data)
                      );
            const crc = crc32(dataBytes);
            const { dosTime, dosDate } = toDosDateTime(entry.modified);
            const localHeaderSize = 30 + nameBytes.length;
            const centralHeaderSize = 46 + nameBytes.length;

            prepared.push({
                nameBytes,
                dataBytes,
                crc,
                dosTime,
                dosDate,
                localOffset
            });

            localOffset += localHeaderSize + dataBytes.length;
            centralDirSize += centralHeaderSize;
        }

        const totalSize = localOffset + centralDirSize + 22;
        const out = new Uint8Array(totalSize);
        const view = new DataView(out.buffer);
        let pos = 0;

        for (const item of prepared) {
            view.setUint32(pos, LOCAL_FILE_HEADER_SIG, true);
            view.setUint16(pos + 4, 20, true);
            view.setUint16(pos + 6, UTF8_FLAG, true);
            view.setUint16(pos + 8, METHOD_STORE, true);
            view.setUint16(pos + 10, item.dosTime, true);
            view.setUint16(pos + 12, item.dosDate, true);
            view.setUint32(pos + 14, item.crc, true);
            view.setUint32(pos + 18, item.dataBytes.length, true);
            view.setUint32(pos + 22, item.dataBytes.length, true);
            view.setUint16(pos + 26, item.nameBytes.length, true);
            view.setUint16(pos + 28, 0, true);
            out.set(item.nameBytes, pos + 30);
            pos += 30 + item.nameBytes.length;
            out.set(item.dataBytes, pos);
            pos += item.dataBytes.length;
        }

        const centralDirOffset = pos;
        for (const item of prepared) {
            view.setUint32(pos, CENTRAL_DIR_HEADER_SIG, true);
            view.setUint16(pos + 4, 20, true);
            view.setUint16(pos + 6, 20, true);
            view.setUint16(pos + 8, UTF8_FLAG, true);
            view.setUint16(pos + 10, METHOD_STORE, true);
            view.setUint16(pos + 12, item.dosTime, true);
            view.setUint16(pos + 14, item.dosDate, true);
            view.setUint32(pos + 16, item.crc, true);
            view.setUint32(pos + 20, item.dataBytes.length, true);
            view.setUint32(pos + 24, item.dataBytes.length, true);
            view.setUint16(pos + 28, item.nameBytes.length, true);
            view.setUint16(pos + 30, 0, true);
            view.setUint16(pos + 32, 0, true);
            view.setUint16(pos + 34, 0, true);
            view.setUint16(pos + 36, 0, true);
            view.setUint32(pos + 38, 0, true);
            view.setUint32(pos + 42, item.localOffset, true);
            out.set(item.nameBytes, pos + 46);
            pos += 46 + item.nameBytes.length;
        }

        view.setUint32(pos, END_OF_CENTRAL_DIR_SIG, true);
        view.setUint16(pos + 4, 0, true);
        view.setUint16(pos + 6, 0, true);
        view.setUint16(pos + 8, prepared.length, true);
        view.setUint16(pos + 10, prepared.length, true);
        view.setUint32(pos + 12, centralDirSize, true);
        view.setUint32(pos + 16, centralDirOffset, true);
        view.setUint16(pos + 20, 0, true);

        return out;
    }

    async function inflateRaw(compressedBytes) {
        if (typeof DecompressionStream !== "undefined") {
            const ds = new DecompressionStream("deflate-raw");
            const writer = ds.writable.getWriter();
            const writePromise = writer.write(compressedBytes).then(() => writer.close());
            const response = new Response(ds.readable);
            const buffer = await response.arrayBuffer();
            await writePromise;
            return new Uint8Array(buffer);
        }
        if (typeof require === "function") {
            const zlib = require("zlib");
            return new Uint8Array(zlib.inflateRawSync(compressedBytes));
        }
        throw new Error("Deflate decompression is not supported in this environment");
    }

    function toUint8Array(input) {
        if (input instanceof Uint8Array) {
            return input;
        }
        if (input instanceof ArrayBuffer) {
            return new Uint8Array(input);
        }
        if (ArrayBuffer.isView(input)) {
            return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
        }
        throw new TypeError("Unsupported ZIP input");
    }

    async function parseZip(input) {
        const bytes = toUint8Array(input);
        if (bytes.length < 22) {
            throw new Error("Invalid ZIP archive");
        }
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        const minOffset = Math.max(0, bytes.length - 65557);
        let eocdOffset = -1;
        for (let i = bytes.length - 22; i >= minOffset; i--) {
            if (view.getUint32(i, true) === END_OF_CENTRAL_DIR_SIG) {
                const eocdCommentLen = view.getUint16(i + 20, true);
                if (i + 22 + eocdCommentLen === bytes.length) {
                    eocdOffset = i;
                    break;
                }
            }
        }
        if (eocdOffset === -1) {
            throw new Error("Invalid ZIP archive");
        }

        const totalEntries = view.getUint16(eocdOffset + 10, true);
        const centralDirOffset = view.getUint32(eocdOffset + 16, true);
        if (centralDirOffset > eocdOffset) {
            throw new Error("Invalid ZIP archive");
        }

        const entries = [];
        let pos = centralDirOffset;
        for (let idx = 0; idx < totalEntries; idx++) {
            if (pos + 46 > eocdOffset || view.getUint32(pos, true) !== CENTRAL_DIR_HEADER_SIG) {
                throw new Error("Invalid ZIP central directory");
            }
            const flags = view.getUint16(pos + 8, true);
            const method = view.getUint16(pos + 10, true);
            const expectedCrc = view.getUint32(pos + 16, true);
            const compressedSize = view.getUint32(pos + 20, true);
            const uncompressedSize = view.getUint32(pos + 24, true);
            const nameLen = view.getUint16(pos + 28, true);
            const extraLen = view.getUint16(pos + 30, true);
            const commentLen = view.getUint16(pos + 32, true);
            const localHeaderOffset = view.getUint32(pos + 42, true);

            const entryEnd = pos + 46 + nameLen + extraLen + commentLen;
            if (entryEnd > eocdOffset) {
                throw new Error("Invalid ZIP central directory");
            }
            const name = decodeUtf8(bytes.subarray(pos + 46, pos + 46 + nameLen));
            pos = entryEnd;

            if (flags & 0x0001) {
                throw new Error("Encrypted ZIP entries are not supported");
            }
            if (name.endsWith("/")) {
                continue;
            }

            if (
                localHeaderOffset + 30 > centralDirOffset ||
                view.getUint32(localHeaderOffset, true) !== LOCAL_FILE_HEADER_SIG
            ) {
                throw new Error("Invalid ZIP local file header");
            }
            const localNameLen = view.getUint16(localHeaderOffset + 26, true);
            const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
            const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
            const dataEnd = dataStart + compressedSize;
            if (dataEnd > centralDirOffset) {
                throw new Error("Invalid ZIP entry bounds");
            }

            if (method === METHOD_STORE && compressedSize !== uncompressedSize) {
                throw new Error("Invalid ZIP entry bounds");
            }
            const rawSlice = bytes.subarray(dataStart, dataEnd);
            let data;
            if (method === METHOD_STORE) {
                data = rawSlice.slice();
            } else if (method === METHOD_DEFLATE) {
                data = await inflateRaw(rawSlice);
            } else {
                throw new Error(`Unsupported ZIP compression method: ${method}`);
            }

            if (crc32(data) !== expectedCrc) {
                throw new Error(`ZIP CRC mismatch for ${name}`);
            }
            entries.push({ name, data });
        }

        return entries;
    }

    return {
        createZip,
        parseZip,
        decodeUtf8
    };
})();

if (typeof module !== "undefined" && module.exports) {
    module.exports = ZipHelper;
}
