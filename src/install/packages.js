import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path) => JSON.parse(readFileSync(path, "utf8"));

// The libraries that are not installed in the version the project asks for. After an update
// of the project there may be new ones.
export function missingPackages(root, packages) {
  const { dependencies = {} } = read(join(root, "package.json"));
  return Object.entries(dependencies)
    .filter(([name, version]) => {
      const installed = join(root, packages, name, "package.json");
      return !existsSync(installed) || read(installed).version !== version;
    })
    .map(([name]) => name);
}
