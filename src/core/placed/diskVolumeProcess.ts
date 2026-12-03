import { Worker } from "node:worker_threads";
import { hostEnv } from "../hostEnv";
import { READ_VOLUME } from "./diskVolumeProbe";
import type { DiskHelperAnswer, DiskHelperAsk } from "./diskVolumes";

const port = (
  process as typeof process & {
    parentPort?: {
      on: (event: "message", receive: (message: { data: DiskHelperAsk }) => void) => void;
      postMessage: (message: DiskHelperAnswer) => void;
    };
  }
).parentPort;

// One worker per ask, so a filesystem that never answers holds back no other ask.
port?.on("message", ({ data: { id, path } }) => {
  const worker = new Worker(READ_VOLUME, { eval: true, workerData: path, env: hostEnv() });
  worker.once("message", (reading) => port.postMessage({ id, reading }));
  worker.once("error", () => port.postMessage({ id, reading: undefined }));
});
