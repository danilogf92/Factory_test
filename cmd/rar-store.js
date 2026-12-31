// RAR 4, stored files only. No external archiver or decompressor required.
const { crc32 } = require("node:zlib");
const SIGNATURE = Buffer.from([0x52,0x61,0x72,0x21,0x1a,0x07,0]);
const LIMIT = 50 * 1024 * 1024;

function header(type, flags, body) {
    const h = Buffer.alloc(7 + body.length);
    h[2] = type; h.writeUInt16LE(flags, 3);
    h.writeUInt16LE(h.length, 5);
    body.copy(h, 7);
    h.writeUInt16LE(crc32(h.subarray(2)) & 0xffff, 0);
    return h;
}

function createRar(files) {
    const parts = [SIGNATURE, header(0x73, 0, Buffer.alloc(6))];
    for (const [name, data] of files) {
        if (!/^[a-zA-Z0-9_./-]+$/.test(name) || name.length > 240) {
            throw new Error("Unsupported archive filename: " + name);
        }
        const filename = Buffer.from(name, "ascii");
        const body = Buffer.alloc(25 + filename.length);
        body.writeUInt32LE(data.length, 0);
        body.writeUInt32LE(data.length, 4);
        body[8] = 2; // Windows
        body.writeUInt32LE(crc32(data), 9);
        body.writeUInt32LE(0x5d9f0000, 13); // fixed DOS date
        body[17] = 20; body[18] = 0x30; // stored
        body.writeUInt16LE(filename.length, 19);
        body.writeUInt32LE(0x20, 21); // regular file
        filename.copy(body, 25);
        parts.push(header(0x74, 0x8000, body), data);
    }
    parts.push(header(0x7b, 0, Buffer.alloc(0)));
    const result = Buffer.concat(parts);
    if (result.length > LIMIT) throw new Error("Archive too large");
    return result;
}

function readRar(buf) {
    if (buf.length > LIMIT || !buf.subarray(0,7).equals(SIGNATURE)) throw new Error("Expected RAR4 stored archive");
    let i = 7, started = false, ended = false;
    const files = new Map();
    const seen = new Set();
    while (i < buf.length) {
        if (i + 7 > buf.length) throw new Error("Truncated header");
        const type = buf[i+2], flags = buf.readUInt16LE(i+3), len = buf.readUInt16LE(i+5);
        if (len < 7 || i + len > buf.length) throw new Error("Invalid header length");
        const h = buf.subarray(i,i+len);
        if ((crc32(h.subarray(2)) & 0xffff) !== h.readUInt16LE(0)) throw new Error("Header checksum mismatch");
        i += len;
        if (!started) {
            if (type !== 0x73 || flags !== 0 || len !== 13) throw new Error("Unsupported main header");
            started = true;
            continue;
        }
        if (type === 0x7b && flags === 0 && len === 7) { ended = true; break; }
        if (type !== 0x74 || flags !== 0x8000 || len < 32 || h[15] !== 2 || h[24] !== 20 || h[25] !== 0x30 || h.readUInt32LE(28) !== 0x20) throw new Error("Only stored regular RAR4 files are supported");
        const size = h.readUInt32LE(7), nameLength = h.readUInt16LE(26);
        if (size !== h.readUInt32LE(11) || 32 + nameLength !== len || i + size > buf.length) throw new Error("Invalid file header");
        const name = h.subarray(32).toString("latin1");
        if (!/^[a-zA-Z0-9_./-]+$/.test(name) || seen.has(name.toLowerCase())) throw new Error("Invalid or duplicate filename");
        seen.add(name.toLowerCase());
        const data = buf.subarray(i,i+size); i += size;
        if (crc32(data) !== h.readUInt32LE(16)) throw new Error("File checksum mismatch: " + name);
        files.set(name,data);
    }
    if (!started || !ended || i !== buf.length) throw new Error("Incomplete archive");
    return files;
}
module.exports = {createRar,readRar,LIMIT};
