import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const LENGTH_BYTES = 4;
const digest = (data) => createHash("sha256").update(data).digest("hex");

// The file: the length of the header, the header as JSON, then the vectors as 4 byte numbers.
// Anything that does not add up means the file is not used and everything is made again.
function read(path, identity) {
  const saved = new Map();
  if (!existsSync(path)) return { saved, unusable: false };
  try {
    const file = readFileSync(path);
    const end = LENGTH_BYTES + file.readUInt32LE(0);
    const header = JSON.parse(file.subarray(LENGTH_BYTES, end).toString("utf8"));
    const data = Uint8Array.prototype.slice.call(file, end);
    if (header.identity !== identity) return { saved, unusable: false };
    const expected = header.keys.length * header.size * Float32Array.BYTES_PER_ELEMENT;
    if (data.length !== expected || digest(data) !== header.digest) return { saved, unusable: true };
    const numbers = new Float32Array(data.buffer);
    header.keys.forEach((key, i) => saved.set(key, numbers.slice(i * header.size, (i + 1) * header.size)));
    return { saved, unusable: false };
  } catch {
    return { saved: new Map(), unusable: true };
  }
}

function write(path, identity, vectors) {
  const keys = [...vectors.keys()];
  const size = vectors.get(keys[0])?.length ?? 0;
  const numbers = new Float32Array(keys.length * size);
  keys.forEach((key, i) => numbers.set(vectors.get(key), i * size));
  const data = Buffer.from(numbers.buffer);
  const header = Buffer.from(JSON.stringify({ identity, size, keys, digest: digest(data) }));
  const length = Buffer.alloc(LENGTH_BYTES);
  length.writeUInt32LE(header.length);
  mkdirSync(dirname(path), { recursive: true });
  // Written beside and then moved, so that a stop in the middle leaves no half file
  writeFileSync(`${path}.new`, Buffer.concat([length, header, data]));
  renameSync(`${path}.new`, path);
}

/**
 * Saved vectors of document texts. A vector is found by the fingerprint of its text and is only
 * used with the same model. The texts themselves are not saved.
 * @param {string} path  the file
 * @param {string} identity  of the model
 * @param {(text: string) => Promise<ArrayLike<number>>} embed
 */
export function openVectors(path, identity, embed) {
  const { saved, unusable } = read(path, identity);
  const used = new Map();
  const counts = { reused: 0, made: 0 };

  return {
    unusable,
    counts,
    async embed(text) {
      const key = digest(text);
      const known = used.get(key) ?? saved.get(key);
      const vector = known ?? Float32Array.from(await embed(text));
      counts[known ? "reused" : "made"] += 1;
      used.set(key, vector);
      return vector;
    },
    // Only what was asked for is kept: vectors of removed texts go. Saving only makes the next
    // start faster, so a failure is given back to be told and nothing stops.
    save() {
      if (counts.made === 0 && used.size === saved.size) return null;
      try {
        write(path, identity, used);
        return null;
      } catch (error) {
        return error;
      }
    },
  };
}
