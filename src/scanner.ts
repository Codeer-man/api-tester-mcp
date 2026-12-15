import fs from "node:fs/promises";
import path from "node:path";

//discovered routes format
export interface DiscoveredRoute {
  framework: "Express" | "NestJS";
  method: string;
  path: string;
  file: string;
}

// ignoring folders
const IGNORED_DIRS = new Set([
  "node_modules",
  "dist",
  "build",
  ".git",
  "coverage",
]);

async function walkFiles(dir: string): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    // ignore folders
    if (IGNORED_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);

    // if it is a folder recurssion until file is found
    if (entry.isDirectory()) {
      files.push(...(await walkFiles(fullPath)));
    } else if (/\.(ts|js|mjs|cjs)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

function normalizePath(prefix: string, routePath: string): string {
  const combined = `/${prefix}/${routePath}`.replace(/\/+/g, "/");
  return combined.length > 1 ? combined.replace(/\/$/, "") : "/";
}

// Resolves imported relative paths (e.g., "./routes/user" -> "/abs/path/src/routes/user.ts")
async function resolveImportFile(
  fromFile: string, //File containing the import
  importSpec: string, //	Imported file path
  allFiles: Set<string>, //	All files found in Step 3
): Promise<string | null> {
  if (!importSpec.startsWith(".")) return null;

  // get the folder which is containing file
  const baseDir = path.dirname(fromFile);
  // combine folder and imported path
  const rawTarget = path.resolve(baseDir, importSpec.replace(/\.js$/, ""));

  const candidates = [
    rawTarget,
    `${rawTarget}.ts`,
    `${rawTarget}.js`,
    path.join(rawTarget, "index.ts"),
    path.join(rawTarget, "index.js"),
  ];

  for (const candidate of candidates) {
    if (allFiles.has(candidate)) return candidate;
  }
  return null;
}

export async function scanProjectRoutes(
  projectDir: string,
): Promise<DiscoveredRoute[]> {
  // collect all filed
  const resolvedRoot = path.resolve(projectDir); // full project path.
  const files = await walkFiles(resolvedRoot); //Gets all the source files.
  const fileSet = new Set(files); //Stores the file paths in a Set.
  const fileContents = new Map<string, string>(); //Stores the contents of each file.

  // read all the files
  for (const filePath of files) {
    fileContents.set(filePath, await fs.readFile(filePath, "utf-8"));
  }

  // Pass 1: Map imported router files to their mounted prefixes (e.g., app.use('/api/users', userRouter))
  const filePrefixes = new Map<string, string[]>();

  const esmImportRegex = /import\s+(\w+)\s+from\s+['"`]([^'"`]+)['"`]/g;
  const cjsRequireRegex =
    /(?:const|let|var)\s+(\w+)\s*=\s*require\s*\(\s*['"`]([^'"`]+)['"`]\s*\)/g;
  const appUseRegex = /\b\w+\.use\s*\(\s*['"`]([^'"`]+)['"`]\s*,\s*(\w+)/g;

  for (const [filePath, content] of fileContents.entries()) {
    const varToImportPath = new Map<string, string>();
    let match: RegExpExecArray | null;

    esmImportRegex.lastIndex = 0;
    while ((match = esmImportRegex.exec(content)) !== null) {
      varToImportPath.set(match[1]!, match[2]!);
    }

    cjsRequireRegex.lastIndex = 0;
    while ((match = cjsRequireRegex.exec(content)) !== null) {
      varToImportPath.set(match[1]!, match[2]!);
    }

    appUseRegex.lastIndex = 0;
    while ((match = appUseRegex.exec(content)) !== null) {
      const mountPrefix = match[1];
      const routerVar = match[2];
      const importSpec = varToImportPath.get(routerVar!);

      if (importSpec) {
        const targetFile = await resolveImportFile(
          filePath,
          importSpec,
          fileSet,
        );
        if (targetFile) {
          const existing = filePrefixes.get(targetFile) || [];
          existing.push(mountPrefix!);
          filePrefixes.set(targetFile, existing);
        }
      }
    }
  }

  // Pass 2: Extract routes from all Express & NestJS files
  const routes: DiscoveredRoute[] = [];

  // Matches app.get(...), router.post(...), userRouter.put(...), etc.
  const expressRouteRegex =
    /\b\w+\.(get|post|put|patch|delete)\s*\(\s*['"`]([^'"`]+)['"`]/gi;
  const nestControllerRegex = /@Controller\s*\(\s*['"`]([^'"`]*)['"`]\s*\)/i;
  const nestMethodRegex =
    /@(Get|Post|Put|Patch|Delete)\s*\(\s*(?:['"`]([^'"`]*)['"`])?\s*\)/gi;

  for (const [filePath, content] of fileContents.entries()) {
    const relativeFile = path
      .relative(resolvedRoot, filePath)
      .replace(/\\/g, "/");
    const prefixes = filePrefixes.get(filePath) || [""];

    // 1. Express routes (combines mounted prefix from app.ts + route path in routes/*.ts)
    let match: RegExpExecArray | null;
    expressRouteRegex.lastIndex = 0;
    while ((match = expressRouteRegex.exec(content)) !== null) {
      const method = match[1]!.toUpperCase();
      const rawRoute = match[2];

      // Skip false positives like axios.get('http://...')
      if (rawRoute!.startsWith("http://") || rawRoute!.startsWith("https://"))
        continue;

      for (const prefix of prefixes) {
        routes.push({
          framework: "Express",
          method,
          path: normalizePath(prefix, rawRoute!),
          file: relativeFile,
        });
      }
    }

    // 2. NestJS controller routes
    const controllerMatch = nestControllerRegex.exec(content);
    if (controllerMatch) {
      const basePrefix = controllerMatch[1] || "";
      nestMethodRegex.lastIndex = 0;
      while ((match = nestMethodRegex.exec(content)) !== null) {
        routes.push({
          framework: "NestJS",
          method: match[1]!.toUpperCase(),
          path: normalizePath(basePrefix, match[2] || ""),
          file: relativeFile,
        });
      }
    }
  }

  return routes;
}
