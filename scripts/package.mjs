import { ZipArchive } from "archiver";
import { createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const releaseDir = resolve(root, "release");
await mkdir(releaseDir, { recursive: true });

const releaseZip = resolve(releaseDir, "mini-kraken.zip");
const output = createWriteStream(releaseZip);
const archive = new ZipArchive({ zlib: { level: 9 } });

const completed = new Promise((resolveCompleted, reject) => {
  output.on("close", resolveCompleted);
  archive.on("error", reject);
});

archive.pipe(output);
archive.file(resolve(root, "module.json"), { name: "module.json" });
archive.directory(resolve(root, "dist"), "dist");
archive.directory(resolve(root, "styles"), "styles");
archive.directory(resolve(root, "assets"), "assets");
archive.directory(resolve(root, "languages"), "languages");
archive.directory(resolve(root, "templates"), "templates");
archive.file(resolve(root, "README.md"), { name: "README.md" });
await archive.finalize();
await completed;

console.log(`Created ${releaseZip}`);
