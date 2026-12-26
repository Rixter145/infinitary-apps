import { deleteTree } from "../../src/core/workspace/deleteTree";

/**
 * Entry the delete test bundles and runs inside Electron: `<folder>` is
 * deleted as the home deletes what it moved into the trash, on a computer
 * with no `rm` on its path, as a Windows one without Git's tools there has
 * none.
 */
const [folder] = process.argv.slice(2) as [string];
process.env.PATH = "";
deleteTree(folder).catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
