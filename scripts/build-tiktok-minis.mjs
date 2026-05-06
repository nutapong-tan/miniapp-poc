import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const appRoot = path.join(repoRoot, "apps", "miniprogram");
const publicOutputDir = path.join(appRoot, ".output", "public");
const clientManifestPath = path.join(publicOutputDir, "_build", ".vite", "manifest.json");
const minisConfigPath = path.join(appRoot, "minis.config.json");
const stagingDir = path.join(appRoot, "dist");
const envFiles = [path.join(repoRoot, ".env")];

function assertExists(targetPath, message) {
  if (!fs.existsSync(targetPath)) {
    throw new Error(message);
  }
}

function copyDirectory(sourceDir, targetDir) {
  fs.cpSync(sourceDir, targetDir, {
    recursive: true,
    force: true,
  });
}

function normalizePackagePath(relativePath) {
  return relativePath.split(path.sep).join("/");
}

function assertNonEmptyString(value, label) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Missing required TikTok Minis config field: ${label}`);
  }
}

function resolveRelativePath(baseDir, relativePath, label) {
  if (typeof relativePath !== "string" || relativePath.trim().length === 0) {
    throw new Error(`Missing required TikTok Minis config field: ${label}`);
  }

  const normalized = relativePath.trim();
  const resolved = path.resolve(baseDir, normalized);
  const relative = path.relative(baseDir, resolved);

  if (path.isAbsolute(normalized) || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`${label} must stay within ${baseDir}`);
  }

  return resolved;
}

function loadEnvFromFiles() {
  const loaded = {};

  for (const envFile of envFiles) {
    if (!fs.existsSync(envFile)) {
      continue;
    }

    const content = fs.readFileSync(envFile, "utf8");
    for (const rawLine of content.split(/\r?\n/u)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) {
        continue;
      }

      const separatorIndex = line.indexOf("=");
      if (separatorIndex === -1) {
        continue;
      }

      const key = line.slice(0, separatorIndex).trim();
      const value = line.slice(separatorIndex + 1).trim().replace(/^['"]|['"]$/g, "");
      if (!(key in loaded)) {
        loaded[key] = value;
      }
    }
  }

  return loaded;
}

function normalizeBaseUrl(value) {
  if (!value) {
    return "./";
  }

  return value.endsWith("/") ? value : `${value}/`;
}

function deriveRelativeBaseHrefFromHtmlEntry(htmlEntryValue) {
  const htmlDir = path.posix.dirname(htmlEntryValue);
  if (!htmlDir || htmlDir === ".") {
    return "./";
  }

  const relativeToRoot = path.posix.relative(htmlDir, ".") || ".";
  return relativeToRoot.endsWith("/") ? relativeToRoot : `${relativeToRoot}/`;
}

function createSdkSnippet(clientKey) {
  const serializedClientKey = JSON.stringify(clientKey || "");

  return [
    '<script src="https://connect.tiktok-minis.com/drama/sdk.js"></script>',
    "<script>",
    `  window.__TIKTOK_MINIS_CLIENT_KEY__ = ${serializedClientKey};`,
    "  if (window.TTMinis) {",
    `    window.TTMinis.init({ clientKey: ${serializedClientKey} });`,
    "  } else {",
    "    console.warn('TTMinis SDK script is missing or failed to load.');",
    "  }",
    "</script>",
  ].join("\n");
}

function createDebugConsoleSnippet(enabled) {
  if (!enabled) {
    return "";
  }

  return [
    '<script src="https://connect.tiktok-minis.com/libs/vConsole.js"></script>',
    "<script>",
    "  if (window.VConsole) {",
    "    window.__miniappVConsole = new window.VConsole();",
    "  }",
    "  window.addEventListener('error', function(event) {",
    "    console.error('[TikTok Minis] window error', event.message, event.filename, event.lineno, event.colno);",
    "  });",
    "  window.addEventListener('unhandledrejection', function(event) {",
    "    console.error('[TikTok Minis] unhandled rejection', event.reason);",
    "  });",
    "  console.info('[TikTok Minis] debug console enabled');",
    "</script>",
  ].join("\n");
}

function findAssetsInViteManifest(manifest, id, assetMap = new Map(), stack = []) {
  if (stack.includes(id)) {
    return [];
  }

  const cached = assetMap.get(id);
  if (cached) {
    return cached;
  }

  const chunk = manifest[id];
  if (!chunk) {
    return [];
  }

  const assets = [...(chunk.assets?.filter(Boolean) || []), ...(chunk.css?.filter(Boolean) || [])];

  if (chunk.imports) {
    stack.push(id);
    for (const importedChunkId of chunk.imports) {
      assets.push(...findAssetsInViteManifest(manifest, importedChunkId, assetMap, stack));
    }
    stack.pop();
  }

  assets.push(chunk.file);

  const allAssets = Array.from(new Set(assets));
  assetMap.set(id, allAssets);

  return allAssets;
}

function createHtmlTagsForAssets(assets) {
  return assets
    .filter((asset) => asset.endsWith(".css") || asset.endsWith(".js") || asset.endsWith(".mjs"))
    .map((asset) => ({
      tag: "link",
      attrs: {
        href: `/_build/${asset}`,
        key: `/_build/${asset}`,
        ...(asset.endsWith(".css") ? { rel: "stylesheet", fetchPriority: "high" } : { rel: "modulepreload" }),
      },
    }));
}

function createBrowserManifest(clientManifest) {
  const browserManifest = {};

  for (const [input, chunk] of Object.entries(clientManifest)) {
    if (!chunk?.isEntry) {
      continue;
    }

    browserManifest[input] = {
      output: `/_build/${chunk.file}`,
      assets: createHtmlTagsForAssets(findAssetsInViteManifest(clientManifest, input)),
    };
  }

  return browserManifest;
}

function createClientManifestSnippet(clientManifest) {
  const serializedManifest = JSON.stringify(createBrowserManifest(clientManifest));

  return [
    "<script>",
    `  window.manifest = ${serializedManifest};`,
    "  globalThis.manifest = window.manifest;",
    "</script>",
  ].join("\n");
}

function shouldKeepInPackage(relativePath) {
  const normalizedPath = normalizePackagePath(relativePath);
  const fileName = path.posix.basename(normalizedPath);

  if (fileName === ".DS_Store") {
    return false;
  }

  if (
    normalizedPath.startsWith("_server/") ||
    normalizedPath.startsWith("_build/.vite/") ||
    normalizedPath.startsWith("assets/ssr-")
  ) {
    return false;
  }

  if (
    normalizedPath.endsWith(".br") ||
    normalizedPath.endsWith(".gz") ||
    normalizedPath.endsWith(".map")
  ) {
    return false;
  }

  return true;
}

function createManifestTree(rootDir, currentDir = rootDir) {
  const entries = fs
    .readdirSync(currentDir, { withFileTypes: true })
    .sort((left, right) => left.name.localeCompare(right.name));

  return entries.flatMap((entry) => {
    const absolutePath = path.join(currentDir, entry.name);
    const relativePath = normalizePackagePath(path.relative(rootDir, absolutePath));

    if (entry.isDirectory()) {
      const children = createManifestTree(rootDir, absolutePath);
      if (children.length === 0) {
        return [];
      }

      return {
        type: "folder",
        name: entry.name,
        children,
      };
    }

    if (!shouldKeepInPackage(relativePath)) {
      return [];
    }

    return {
      type: "file",
      name: entry.name,
    };
  });
}

function pruneStagingDirectory(rootDir, currentDir = rootDir) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });

  for (const entry of entries) {
    const absolutePath = path.join(currentDir, entry.name);
    const relativePath = normalizePackagePath(path.relative(rootDir, absolutePath));

    if (entry.isDirectory()) {
      pruneStagingDirectory(rootDir, absolutePath);
      const remainingEntries = fs.readdirSync(absolutePath);
      if (remainingEntries.length === 0) {
        fs.rmSync(absolutePath, { recursive: true, force: true });
      }
      continue;
    }

    if (!shouldKeepInPackage(relativePath)) {
      fs.rmSync(absolutePath, { force: true });
    }
  }
}

function summarizePackageFiles(rootDir) {
  const files = collectFiles(rootDir);
  return {
    fileCount: files.length,
    totalBytes: files.reduce((sum, file) => sum + file.stats.size, 0),
  };
}

function writeFile(targetPath, contents) {
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, contents);
}

function hasValidManifestFile(manifestPath) {
  if (!fs.existsSync(manifestPath)) {
    return false;
  }

  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    return Boolean(
      manifest &&
        typeof manifest === "object" &&
        Array.isArray(manifest.resource_list) &&
        manifest.resource_list.length > 0,
    );
  } catch {
    return false;
  }
}

function runOfficialMinisBuild(targetDir, clientKey) {
  const cliHomeDir = path.join(appRoot, ".tiktok-minis-home");
  const officialArchivePath = path.join(cliHomeDir, "__TTMinis__", clientKey, "minis.zip");
  fs.mkdirSync(cliHomeDir, { recursive: true });

  const result = spawnSync("minis", ["build"], {
    cwd: targetDir,
    env: {
      ...process.env,
      HOME: cliHomeDir,
      USERPROFILE: cliHomeDir,
    },
    stdio: "inherit",
  });

  if (result.error) {
    throw new Error(`Failed to execute official TikTok Minis CLI: ${result.error.message}`);
  }

  if (typeof result.status === "number" && result.status !== 0) {
    throw new Error(`Official TikTok Minis CLI exited with status ${result.status}`);
  }

  return fs.existsSync(officialArchivePath) ? officialArchivePath : null;
}

const CRC32_TABLE = new Uint32Array(256).map((_, index) => {
  let current = index;
  for (let bit = 0; bit < 8; bit += 1) {
    current = (current & 1) === 1 ? 0xedb88320 ^ (current >>> 1) : current >>> 1;
  }
  return current >>> 0;
});

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = CRC32_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function getZipTimestamp(date) {
  const year = Math.max(date.getFullYear(), 1980);
  const dosTime =
    ((date.getHours() & 0x1f) << 11) | ((date.getMinutes() & 0x3f) << 5) | ((Math.floor(date.getSeconds() / 2)) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) | (((date.getMonth() + 1) & 0x0f) << 5) | (date.getDate() & 0x1f);

  return { dosTime, dosDate };
}

function collectFiles(rootDir, currentDir = rootDir) {
  const entries = fs
    .readdirSync(currentDir, { withFileTypes: true })
    .sort((left, right) => left.name.localeCompare(right.name));

  const files = [];

  for (const entry of entries) {
    const absolutePath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFiles(rootDir, absolutePath));
      continue;
    }

    const relativePath = normalizePackagePath(path.relative(rootDir, absolutePath));
    if (!shouldKeepInPackage(relativePath)) {
      continue;
    }
    files.push({
      absolutePath,
      relativePath,
      stats: fs.statSync(absolutePath),
    });
  }

  return files;
}

function createZipFromDist(sourceDir, zipFilePath) {
  fs.rmSync(zipFilePath, { force: true });

  const files = collectFiles(sourceDir);
  const fd = fs.openSync(zipFilePath, "w");
  const centralDirectoryRecords = [];
  let offset = 0;

  try {
    for (const file of files) {
      const data = fs.readFileSync(file.absolutePath);
      const fileNameBuffer = Buffer.from(file.relativePath, "utf8");
      const { dosTime, dosDate } = getZipTimestamp(file.stats.mtime);
      const checksum = crc32(data);

      const localHeader = Buffer.alloc(30);
      localHeader.writeUInt32LE(0x04034b50, 0);
      localHeader.writeUInt16LE(20, 4);
      localHeader.writeUInt16LE(0, 6);
      localHeader.writeUInt16LE(0, 8);
      localHeader.writeUInt16LE(dosTime, 10);
      localHeader.writeUInt16LE(dosDate, 12);
      localHeader.writeUInt32LE(checksum, 14);
      localHeader.writeUInt32LE(data.length, 18);
      localHeader.writeUInt32LE(data.length, 22);
      localHeader.writeUInt16LE(fileNameBuffer.length, 26);
      localHeader.writeUInt16LE(0, 28);

      fs.writeSync(fd, localHeader);
      fs.writeSync(fd, fileNameBuffer);
      fs.writeSync(fd, data);

      const centralHeader = Buffer.alloc(46);
      centralHeader.writeUInt32LE(0x02014b50, 0);
      centralHeader.writeUInt16LE(20, 4);
      centralHeader.writeUInt16LE(20, 6);
      centralHeader.writeUInt16LE(0, 8);
      centralHeader.writeUInt16LE(0, 10);
      centralHeader.writeUInt16LE(dosTime, 12);
      centralHeader.writeUInt16LE(dosDate, 14);
      centralHeader.writeUInt32LE(checksum, 16);
      centralHeader.writeUInt32LE(data.length, 20);
      centralHeader.writeUInt32LE(data.length, 24);
      centralHeader.writeUInt16LE(fileNameBuffer.length, 28);
      centralHeader.writeUInt16LE(0, 30);
      centralHeader.writeUInt16LE(0, 32);
      centralHeader.writeUInt16LE(0, 34);
      centralHeader.writeUInt16LE(0, 36);
      centralHeader.writeUInt32LE(0, 38);
      centralHeader.writeUInt32LE(offset, 42);

      centralDirectoryRecords.push({
        centralHeader,
        fileNameBuffer,
      });

      offset += localHeader.length + fileNameBuffer.length + data.length;
    }

    const centralDirectoryOffset = offset;
    for (const record of centralDirectoryRecords) {
      fs.writeSync(fd, record.centralHeader);
      fs.writeSync(fd, record.fileNameBuffer);
      offset += record.centralHeader.length + record.fileNameBuffer.length;
    }

    const centralDirectorySize = offset - centralDirectoryOffset;
    const endOfCentralDirectory = Buffer.alloc(22);
    endOfCentralDirectory.writeUInt32LE(0x06054b50, 0);
    endOfCentralDirectory.writeUInt16LE(0, 4);
    endOfCentralDirectory.writeUInt16LE(0, 6);
    endOfCentralDirectory.writeUInt16LE(centralDirectoryRecords.length, 8);
    endOfCentralDirectory.writeUInt16LE(centralDirectoryRecords.length, 10);
    endOfCentralDirectory.writeUInt32LE(centralDirectorySize, 12);
    endOfCentralDirectory.writeUInt32LE(centralDirectoryOffset, 16);
    endOfCentralDirectory.writeUInt16LE(0, 20);
    fs.writeSync(fd, endOfCentralDirectory);
  } finally {
    fs.closeSync(fd);
  }
}

function validateMinisConfig(minisConfig) {
  assertNonEmptyString(minisConfig.clientKey, "clientKey");
  assertNonEmptyString(minisConfig.appId, "appId");
  assertNonEmptyString(minisConfig.version, "version");

  const buildConfig = minisConfig.build ?? {};
  assertNonEmptyString(buildConfig.htmlEntry ?? minisConfig.htmlEntry, "build.htmlEntry");
  assertNonEmptyString(buildConfig.outputDir ?? minisConfig.outputDir, "build.outputDir");

  const allowList = minisConfig.domain?.allowList;
  if (!Array.isArray(allowList) || allowList.length === 0) {
    throw new Error("minis.config.json must include domain.allowList with at least one domain");
  }

  for (const domain of allowList) {
    if (typeof domain !== "string" || !domain.startsWith("https://")) {
      throw new Error(`Invalid allowList entry: ${domain}. TikTok Minis domains must start with https://`);
    }
  }
}

assertExists(
  publicOutputDir,
  "Missing apps/miniprogram/.output/public. Run the Solid build before packaging for TikTok Minis.",
);
assertExists(
  clientManifestPath,
  "Missing client manifest for the Solid build. Run the Solid build before packaging for TikTok Minis.",
);
assertExists(
  minisConfigPath,
  "Missing apps/miniprogram/minis.config.json. Fill it in before building the TikTok Minis package.",
);

const clientManifest = JSON.parse(fs.readFileSync(clientManifestPath, "utf8"));
const minisConfig = JSON.parse(fs.readFileSync(minisConfigPath, "utf8"));
const clientEntry = clientManifest["virtual:$vinxi/handler/client"];
const fileEnv = loadEnvFromFiles();
const buildConfig = minisConfig.build ?? {};

validateMinisConfig(minisConfig);

if (!clientEntry?.file) {
  throw new Error("Could not find the Solid client entry in the Vite manifest.");
}

const outputDirValue = (buildConfig.outputDir ?? minisConfig.outputDir).trim();
const htmlEntryValue = (buildConfig.htmlEntry ?? minisConfig.htmlEntry).trim();
const packageRootDir = resolveRelativePath(stagingDir, outputDirValue, "outputDir");
const htmlEntryPath = resolveRelativePath(packageRootDir, htmlEntryValue, "htmlEntry");
const htmlEntryRelativeDir = path.dirname(htmlEntryValue);
const fallbackHtmlPath = resolveRelativePath(
  packageRootDir,
  path.join(htmlEntryRelativeDir, "404.html"),
  "htmlEntry fallback directory",
);
const cssFiles = clientEntry.css ?? [];
const clientScript = clientEntry.file;
const title = process.env.TIKTOK_MINIS_TITLE || fileEnv.TIKTOK_MINIS_TITLE || "MiniApp Programs";
const description =
  process.env.TIKTOK_MINIS_DESCRIPTION ||
  fileEnv.TIKTOK_MINIS_DESCRIPTION ||
  "Programs directory packaged from the Solid client for TikTok Minis.";
const defaultBaseHref = deriveRelativeBaseHrefFromHtmlEntry(htmlEntryValue);
const baseHref = normalizeBaseUrl(process.env.TIKTOK_MINIS_BASE_PATH || fileEnv.TIKTOK_MINIS_BASE_PATH || defaultBaseHref);
const deprecatedEnvClientKey = process.env.TIKTOK_MINIS_CLIENT_KEY || fileEnv.TIKTOK_MINIS_CLIENT_KEY;
if (deprecatedEnvClientKey) {
  console.warn(
    "Ignoring deprecated TIKTOK_MINIS_CLIENT_KEY from env. Use apps/miniprogram/minis.config.json as the only source of truth.",
  );
}
const clientKey = minisConfig.clientKey;
const debugConsoleEnabled = (process.env.TIKTOK_MINIS_DEBUG_CONSOLE || fileEnv.TIKTOK_MINIS_DEBUG_CONSOLE || "true") !== "false";
const zipFileName =
  process.env.TIKTOK_MINIS_ZIP_NAME || fileEnv.TIKTOK_MINIS_ZIP_NAME || "tiktok-minis-code-asset.zip";
const zipFilePath = path.join(appRoot, zipFileName);

fs.rmSync(stagingDir, { recursive: true, force: true });
fs.mkdirSync(packageRootDir, { recursive: true });
copyDirectory(publicOutputDir, packageRootDir);

const cssTags = cssFiles
  .map((file) => `    <link rel="stylesheet" href="${baseHref}_build/${file}" />`)
  .join("\n");

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <base href="${baseHref}" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <link rel="icon" href="${baseHref}favicon.ico" />
${cssTags}
    ${createSdkSnippet(clientKey)}
    ${createDebugConsoleSnippet(debugConsoleEnabled)}
    ${createClientManifestSnippet(clientManifest)}
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="${baseHref}_build/${clientScript}"></script>
  </body>
</html>
`;

writeFile(htmlEntryPath, html);
writeFile(fallbackHtmlPath, html);
fs.copyFileSync(minisConfigPath, path.join(stagingDir, "minis.config.json"));
pruneStagingDirectory(stagingDir);

const officialArchivePath = runOfficialMinisBuild(stagingDir, clientKey);

const manifestPath = path.join(stagingDir, "minis.manifest.json");
const officialManifestIsValid = hasValidManifestFile(manifestPath);
if (!officialManifestIsValid) {
  const manifest = {
    name: "minis.manifest.json",
    resource_list: createManifestTree(stagingDir),
  };

  writeFile(manifestPath, JSON.stringify(manifest, null, 2));
}

if (officialArchivePath && officialManifestIsValid) {
  fs.copyFileSync(officialArchivePath, zipFilePath);
} else {
  if (officialArchivePath && !officialManifestIsValid) {
    console.warn(
      "Official TikTok Minis CLI produced an incomplete minis.manifest.json. Falling back to the validated custom zip from dist.",
    );
  }
  createZipFromDist(stagingDir, zipFilePath);
}

const packageSummary = summarizePackageFiles(stagingDir);
const zipSizeBytes = fs.statSync(zipFilePath).size;

console.log(`TikTok Minis package prepared at ${path.relative(repoRoot, stagingDir)}`);
console.log(`TikTok Minis zip ready at ${path.relative(repoRoot, zipFilePath)}`);
console.log(
  `TikTok Minis main package: ${packageSummary.fileCount} files, ${(packageSummary.totalBytes / (1024 * 1024)).toFixed(2)} MB uncompressed`,
);
console.log(`TikTok Minis upload zip: ${(zipSizeBytes / (1024 * 1024)).toFixed(2)} MB`);
