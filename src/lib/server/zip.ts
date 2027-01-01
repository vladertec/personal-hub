import "server-only";
import { inflateRawSync } from "node:zlib";

interface Entry {
  name: string;
  read(): Buffer;
}

function entries(archive: Buffer): Entry[] {
  const end = archive.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) throw new Error("Not a ZIP archive");
  const count = archive.readUInt16LE(end + 10);
  const list: Entry[] = [];
  let at = archive.readUInt32LE(end + 16);
  for (let i = 0; i < count; i++) {
    const method = archive.readUInt16LE(at + 10);
    const size = archive.readUInt32LE(at + 20);
    const nameLength = archive.readUInt16LE(at + 28);
    const local = archive.readUInt32LE(at + 42);
    list.push({
      name: archive.toString("utf8", at + 46, at + 46 + nameLength),
      read() {
        const start = local + 30 + archive.readUInt16LE(local + 26) + archive.readUInt16LE(local + 28);
        const body = archive.subarray(start, start + size);
        if (method === 0) return Buffer.from(body);
        if (method !== 8) throw new Error(`Unsupported ZIP method ${method}`);
        return inflateRawSync(body);
      },
    });
    at += 46 + nameLength + archive.readUInt16LE(at + 30) + archive.readUInt16LE(at + 32);
  }
  return list;
}

/** Reads the first file of a ZIP archive. BIS bulk downloads contain exactly one CSV. */
export function unzipFirst(archive: Buffer): Buffer {
  const [first] = entries(archive);
  if (!first) throw new Error("Empty ZIP archive");
  return first.read();
}

/** Reads the named files of a ZIP archive and leaves the others packed. A missing file is left out. */
export function unzipFiles(archive: Buffer, names: readonly string[]): Map<string, Buffer> {
  const wanted = new Set(names);
  return new Map(entries(archive).filter((e) => wanted.has(e.name)).map((e) => [e.name, e.read()]));
}
