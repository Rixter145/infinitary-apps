import { spawn } from "node:child_process";
import { join } from "node:path";
import koffi from "koffi";
import { hostEnv } from "../hostEnv";

/**
 * The one Windows job every crew program is in, outside the job its own
 * shell or heavy run leads (docs/heavy-runs.md, "While you use a Windows
 * PC"). Its programs run at below-normal priority, and while it carries a
 * cap they share that much of all the processors between them.
 */

/** `JobObjectBasicAccountingInformation`, `...BasicLimitInformation` and `...CpuRateControlInformation`. */
const BASIC_ACCOUNTING = 1;
const BASIC_LIMITS = 2;
const CPU_RATE_CONTROL = 15;
const BASIC_ACCOUNTING_BYTES = 48;
/** `JOBOBJECT_BASIC_LIMIT_INFORMATION` on 64-bit Windows: its size, `LimitFlags` and `PriorityClass`. */
const BASIC_LIMITS_BYTES = 64;
const LIMIT_FLAGS = 16;
const PRIORITY_CLASS = 56;
const LIMIT_PRIORITY_CLASS = 0x20;
const BELOW_NORMAL_PRIORITY_CLASS = 0x4000;
/** `JOB_OBJECT_CPU_RATE_CONTROL_ENABLE | JOB_OBJECT_CPU_RATE_CONTROL_HARD_CAP`. */
const HARD_CAP = 0x1 | 0x4;
/** `PROCESS_SET_QUOTA | PROCESS_TERMINATE`, what assigning a program to a job needs. */
const ASSIGN_ACCESS = 0x0100 | 0x0001;
/** A FILETIME span counts 100 ns ticks. */
const TICKS_PER_MS = 10_000;

type Handle = unknown;

type Native = {
  createJob: (attributes: null, name: null) => Handle;
  openProcess: (access: number, inherit: number, pid: number) => Handle;
  closeHandle: (handle: Handle) => number;
  assign: (job: Handle, process: Handle) => number;
  setJob: (job: Handle, kind: number, info: Buffer, size: number) => number;
  queryJob: (job: Handle, kind: number, info: Buffer, size: number, returned: number[]) => number;
};

let native: Native | undefined;

function system(): Native {
  if (native) return native;
  const kernel32 = koffi.load("kernel32.dll");
  native = {
    // i18n-exempt: a native function signature, never shown to a person.
    createJob: kernel32.func(
      "void * __stdcall CreateJobObjectW(void *attributes, const char16_t *name)",
    ),
    // i18n-exempt: a native function signature, never shown to a person.
    openProcess: kernel32.func(
      "void * __stdcall OpenProcess(uint32_t access, int32_t inherit, uint32_t pid)",
    ),
    // i18n-exempt: a native function signature, never shown to a person.
    closeHandle: kernel32.func("int32_t __stdcall CloseHandle(void *handle)"),
    // i18n-exempt: a native function signature, never shown to a person.
    assign: kernel32.func("int32_t __stdcall AssignProcessToJobObject(void *job, void *process)"),
    // i18n-exempt: a native function signature, never shown to a person.
    setJob: kernel32.func(
      "int32_t __stdcall SetInformationJobObject(void *job, int32_t kind, void *info, uint32_t size)",
    ),
    // i18n-exempt: a native function signature, never shown to a person.
    queryJob: kernel32.func(
      "int32_t __stdcall QueryInformationJobObject(void *job, int32_t kind, _Out_ void *info, uint32_t size, _Out_ uint32_t *returned)",
    ),
  } as Native;
  return native;
}

/**
 * A program that ends at once, started the way a crew shell is (detached),
 * to be the job's first member. A job takes its place among a program's
 * other jobs from its first member and then refuses every program from
 * elsewhere. A program the app starts attached is also in the job the
 * app's process library ends with the app: were it first, no crew shell
 * could join, and heavy runs would end when the app quits.
 */
function anchor(job: Handle): boolean {
  const env = hostEnv();
  const child = spawn(
    env.ComSpec ?? join(env.SystemRoot ?? "C:\\Windows", "System32", "cmd.exe"),
    ["/d", "/q", "/k"],
    { detached: true, windowsHide: true, stdio: ["pipe", "ignore", "ignore"], env },
  );
  child.on("error", () => {});
  child.stdin.on("error", () => {});
  try {
    if (!child.pid) return false;
    const { openProcess, assign, closeHandle } = system();
    const process = openProcess(ASSIGN_ACCESS, 0, child.pid);
    if (!process) return false;
    try {
      return assign(job, process) !== 0;
    } finally {
      closeHandle(process);
    }
  } finally {
    // At the end of its input the program ends.
    child.stdin.end();
    child.unref();
  }
}

/** A new job with its priority limit and its first member, or undefined where Windows refuses a step. */
function makeCrewJob(): Handle | undefined {
  const { createJob, setJob, closeHandle } = system();
  const job = createJob(null, null);
  if (!job) return undefined;
  const limits = Buffer.alloc(BASIC_LIMITS_BYTES);
  limits.writeUInt32LE(LIMIT_PRIORITY_CLASS, LIMIT_FLAGS);
  limits.writeUInt32LE(BELOW_NORMAL_PRIORITY_CLASS, PRIORITY_CLASS);
  if (!setJob(job, BASIC_LIMITS, limits, limits.length) || !anchor(job)) {
    closeHandle(job);
    return undefined;
  }
  return job;
}

export class WindowsCrewJob {
  /** Undefined until first needed; null for good once making it failed. */
  private handle: Handle | null | undefined;

  constructor(private readonly make: () => Handle | undefined = makeCrewJob) {}

  private job(): Handle | undefined {
    if (this.handle === undefined) {
      // Marked failed first, so a throw is remembered too: the cap is read
      // every second and every crew program joins, and each try starts a program.
      this.handle = null;
      this.handle = this.make() ?? null;
    }
    return this.handle ?? undefined;
  }

  /**
   * Put a program, by a handle that may assign it, in the crew job. A
   * program must join before the job its own group leads, which then nests
   * inside this one. False where Windows refuses: such a program keeps its
   * group and runs outside the cap.
   */
  join(process: unknown): boolean {
    try {
      const job = this.job();
      return job ? system().assign(job, process) !== 0 : false;
    } catch {
      return false;
    }
  }

  /** Hold the crew's programs to a share of all processors, in percent, or let them go. */
  cap(share: number | null): boolean {
    try {
      const job = this.job();
      if (!job) return false;
      // `JOBOBJECT_CPU_RATE_CONTROL_INFORMATION`: its flags, then the rate in hundredths of a percent.
      const rate = Buffer.alloc(8);
      if (share !== null) {
        rate.writeUInt32LE(HARD_CAP, 0);
        rate.writeUInt32LE(Math.round(share * 100), 4);
      }
      return system().setJob(job, CPU_RATE_CONTROL, rate, rate.length) !== 0;
    } catch {
      return false;
    }
  }

  /** The processor time every program that was ever in the job has used, or null where unread. */
  usedMs(): number | null {
    if (!this.handle) return 0;
    try {
      const info = Buffer.alloc(BASIC_ACCOUNTING_BYTES);
      if (!system().queryJob(this.handle, BASIC_ACCOUNTING, info, info.length, [0])) return null;
      // `TotalUserTime`, then `TotalKernelTime`.
      return Number(info.readBigInt64LE(0) + info.readBigInt64LE(8)) / TICKS_PER_MS;
    } catch {
      return null;
    }
  }
}

/** One crew job in each app process, around every job `windowsJobs` leads. */
export const windowsCrewJob = new WindowsCrewJob();
