import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const quoted = (text) => `'${text.replaceAll("'", "''")}'`;

/**
 * Windows Task Scheduler reads the time on the computer's own clock.
 * `StartWhenAvailable` is what runs a missed start once, when the computer
 * is back. No administrator rights: it runs while this user is signed in.
 * In that session node.exe would open a console window that, closed, ends the
 * run mid-delete, so a headless console hosts it. That host answers 0 whatever
 * node answered, or when node never started, so `check` reads the result list.
 */
function windowsScript({ name, at, command }) {
  const host = join(process.env.SystemRoot ?? "C:\\Windows", "System32", "conhost.exe");
  return [
    "$ErrorActionPreference = 'Stop'",
    `$action = New-ScheduledTaskAction -Execute ${quoted(host)} -Argument ${quoted(
      ["--headless", ...command.map((arg) => `"${arg}"`)].join(" "),
    )}`,
    `$trigger = New-ScheduledTaskTrigger -Daily -At ${quoted(at)}`,
    "$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries",
    `Register-ScheduledTask -TaskName ${quoted(name)} -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null`,
  ].join("\n");
}

const unitWord = (text) =>
  `"${text.replaceAll("\\", "\\\\").replaceAll('"', '\\"').replaceAll("%", "%%").replaceAll("$", "$$$$")}"`;

/** `Persistent=true` is what runs a missed start once, when the computer is back. */
export function systemdUnits({ name, at, command, path }) {
  return {
    [`${name}.service`]: [
      "[Unit]",
      "Description=Clean up finished agent leftovers",
      "",
      "[Service]",
      "Type=oneshot",
      `Environment=${unitWord(`PATH=${path}`).replaceAll("$$", "$")}`,
      `ExecStart=${command.map(unitWord).join(" ")}`,
      "",
    ].join("\n"),
    [`${name}.timer`]: [
      "[Unit]",
      "Description=Daily cleanup of finished agent leftovers",
      "",
      "[Timer]",
      `OnCalendar=*-*-* ${at}:00 America/Los_Angeles`,
      "Persistent=true",
      "",
      "[Install]",
      "WantedBy=timers.target",
      "",
    ].join("\n"),
  };
}

function must(file, args) {
  const done = spawnSync(file, args, { encoding: "utf8" });
  if (done.status !== 0) {
    throw new Error(`${file} failed: ${(done.stderr || done.error?.message || "").trim()}`);
  }
}

/** Registers the daily run, or with `print` only shows what would be registered. */
export function schedule({ name, at, command, print }) {
  if (process.platform === "win32") {
    const script = windowsScript({ name, at, command });
    if (print) return script;
    must("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script]);
    return `Registered the scheduled task ${name}, daily at ${at} on this computer's clock.`;
  }
  const units = systemdUnits({ name, at, command, path: process.env.PATH ?? "" });
  if (print) {
    return Object.entries(units)
      .map(([file, text]) => `# ${file}\n${text}`)
      .join("\n");
  }
  const dir = join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "systemd", "user");
  mkdirSync(dir, { recursive: true });
  for (const [file, text] of Object.entries(units)) writeFileSync(join(dir, file), text);
  must("systemctl", ["--user", "daemon-reload"]);
  must("systemctl", ["--user", "enable", "--now", `${name}.timer`]);
  return `Enabled the user timer ${name}.timer, daily at ${at} Pacific. It runs while you are signed out only with lingering on (loginctl enable-linger).`;
}

/** When Task Scheduler last started the daily run, or null when it never has. */
export function lastWindowsStart(name) {
  if (process.platform !== "win32") {
    throw new Error(`check reads Windows Task Scheduler; here, systemctl --user status ${name}`);
  }
  const script = [
    "$ErrorActionPreference = 'Stop'",
    `$task = Get-ScheduledTask -TaskPath '\\' -TaskName ${quoted(name)}`,
    "$last = ($task | Get-ScheduledTaskInfo).LastRunTime",
    "$started = if ($last) { $last.ToUniversalTime().ToString('o') } else { $null }",
    "ConvertTo-Json -Compress @{ started = $started; running = $task.State -eq 'Running' }",
  ].join("\n");
  const done = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], {
    encoding: "utf8",
    timeout: 120_000,
  });
  if (done.status !== 0) {
    throw new Error(`the scheduled task ${name} could not be read: ${(done.stderr || "").trim()}`);
  }
  const { started, running } = JSON.parse(done.stdout);
  const at = started === null ? Number.NaN : Date.parse(started);
  // Task Scheduler dates a task that never ran in 1999.
  return at > Date.parse("2000-01-01") ? { at, running } : null;
}

// A start writes its list under the time it began, moments after Task Scheduler's own.
const START_MS = 10 * 60_000;

/** Why the daily run's last start is no success, one line each; none when it is. */
export function startProblems(start, reportDir) {
  if (!start) return ["the daily run has never started"];
  if (start.running) return ["the daily run is still going"];
  const began = new Date(start.at).toISOString();
  const lists = readdirSync(reportDir)
    .filter((name) => /^cleanup-.*\.json$/.test(name))
    .sort()
    .map((name) => JSON.parse(readFileSync(join(reportDir, name), "utf8")));
  // Task Scheduler keeps whole seconds.
  const list = lists.find(({ startedAt }) => {
    const after = Date.parse(startedAt) - start.at;
    return after > -1000 && after < START_MS;
  });
  if (!list) return [`the run started ${began} left no result list, so it failed`];
  if (!list.finishedAt && list.problems.length === 0) return [`the run started ${began} failed`];
  return list.problems;
}
