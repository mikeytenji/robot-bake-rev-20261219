import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
} from "node:fs";
import { resolve } from "node:path";

// Entry bot for the friendly robot baking image bounty.
// The finished artwork ships in this repo as entry.png (1024x1024).
// This program copies those exact bytes into the grader output
// directory so the image the judges see is bit-for-bit the image
// that was reviewed and approved before submission.

function resolveDir(raw: string | undefined, fallback: string): string {
  const chosen = raw && raw.trim().length > 0 ? raw.trim() : fallback;
  // path.resolve keeps an absolute path as-is and anchors a relative
  // path at the current working directory. Joining blindly would
  // corrupt an absolute grader path, so resolve is used on purpose.
  return resolve(chosen);
}

function sha256OfFile(filePath: string): string {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

function assertPngSignature(filePath: string): void {
  // Every PNG file starts with the same eight signature bytes.
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  const head = readFileSync(filePath).subarray(0, signature.length);
  for (let i = 0; i < signature.length; i += 1) {
    if (head[i] !== signature[i]) {
      throw new Error("entry.png does not carry a PNG signature: " + filePath);
    }
  }
}

function main(): void {
  const botDir = resolveDir(process.env.MAKEFUN_BOT_DIR, process.cwd());
  const outputDir = resolveDir(process.env.MAKEFUN_OUTPUT_DIR, "/output");

  const sourcePath = resolve(botDir, "entry.png");
  if (!existsSync(sourcePath)) {
    throw new Error("entry.png not found at " + sourcePath);
  }

  const sourceSize = statSync(sourcePath).size;
  if (sourceSize === 0) {
    throw new Error("entry.png is empty at " + sourcePath);
  }

  mkdirSync(outputDir, { recursive: true });

  const targetPath = resolve(outputDir, "entry.png");
  copyFileSync(sourcePath, targetPath);

  const targetSize = statSync(targetPath).size;
  if (targetSize !== sourceSize) {
    throw new Error(
      "copied size mismatch: source " + sourceSize + " target " + targetSize
    );
  }

  // Size alone could hide a corrupted copy, so the digests of the
  // source and the delivered file must also match exactly, and the
  // delivered file must still open with a valid PNG signature.
  assertPngSignature(targetPath);
  const sourceDigest = sha256OfFile(sourcePath);
  const targetDigest = sha256OfFile(targetPath);
  if (sourceDigest !== targetDigest) {
    throw new Error(
      "copied digest mismatch: source " +
        sourceDigest +
        " target " +
        targetDigest
    );
  }

  console.log("entry.png copied byte-for-byte");
  console.log("source:", sourcePath);
  console.log("target:", targetPath);
  console.log("bytes:", targetSize);
  console.log("sha256:", targetDigest);
}

main();
