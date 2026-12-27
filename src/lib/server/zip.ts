import "server-only";
import { inflateRawSync } from "node:zlib";

/** Reads the first file of a ZIP archive. BIS bulk downloads contain exactly one CSV. */
export function unzipFirst(archive: Buffer): Buffer {
  const end = archive.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) throw new Error("Not a ZIP archive");
  const entry = archive.readUInt32LE(end + 16);
  const method = archive.readUInt16LE(entry + 10);
  const size = archive.readUInt32LE(entry + 20);
  const local = archive.readUInt32LE(entry + 42);
  const start = local + 30 + archive.readUInt16LE(local + 26) + archive.readUInt16LE(local + 28);
  const body = archive.subarray(start, start + size);
  if (method === 0) return Buffer.from(body);
  if (method !== 8) throw new Error(`Unsupported ZIP method ${method}`);
  return inflateRawSync(body);
}
