import { createRequire } from "node:module";

/**
 * Entry the delete test bundles and runs inside Electron: `<folder>` is
 * deleted as the home deletes what it moved into the trash. `<path>` is the
 * computer's search path: empty, as on Windows without Git's tools there, or
 * the folder that holds Git's `rm`. With `rm-only` the delete inside Electron
 * fails, so a folder that goes was removed by `rm`.
 */
const [folder, path, only] = process.argv.slice(2) as [string, string, "rm-only"?];
process.env.PATH = path;
if (only) {
  const plain = createRequire(import.meta.url)("original-fs");
  plain.promises.rm = () => Promise.reject(new Error("the delete inside Electron is off"));
}
// Loaded after the line above: ../../src/core/plainFs.ts takes `rm` as it loads.
import("../../src/core/workspace/deleteTree")
  .then(({ deleteTree }) => deleteTree(folder))
  .catch((error: Error) => {
    console.error(error.message);
    process.exit(1);
  });
