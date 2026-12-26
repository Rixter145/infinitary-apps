import { deleteTree } from "../../src/core/workspace/deleteTree";

/**
 * Entry the delete test bundles and runs inside Electron: `<folder>` is
 * deleted as the home deletes what it moved into the trash. `<path>` is the
 * computer's search path: empty, as on Windows without Git's tools there, or
 * the folder that holds Git's `rm`.
 */
const [folder, path] = process.argv.slice(2) as [string, string];
process.env.PATH = path;
deleteTree(folder).catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
