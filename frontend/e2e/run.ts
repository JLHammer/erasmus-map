// Runs the browser checks one after another and prints a pass/fail table.
//
//   npm run e2e                    every check
//   npm run e2e -- credits news    only these (by file name, without .ts)
//
// Each runs as its own Node process, so one that hangs or crashes can't take the others
// with it. What a check prints goes to e2e/shots/<name>/output.log; on a failure its
// failed lines are printed too. If the dev server isn't answering on APP_URL, it's
// started for the run and stopped afterwards. Exits with 1 if any check failed.
//
// If another project has port 5173, run this app's dev server on another one and pass
// it on, e.g. E2E_PORT=5174 npm run e2e (see APP_URL in common.ts).
//
// The checks run on the real graphics card and change the map through the app's own
// stores, so leave the machine alone meanwhile: a file saved mid-run makes Vite reload
// the page, which stops that check (watchForReloads in common.ts).
import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { APP_TITLE, APP_URL } from "./common.ts";

const HERE = fileURLToPath(new URL(".", import.meta.url));
/** Not checks: the shared code, the app's modules for the page, the runner and perf.ts. */
const NOT_CHECKS = new Set(["common", "app", "run", "perf"]);
/** A check that runs longer than this is stopped and counted as failed. */
const TIMEOUT_MS = 10 * 60_000;

const all = readdirSync(HERE)
  .filter((f) => f.endsWith(".ts"))
  .map((f) => f.slice(0, -3))
  .filter((name) => !NOT_CHECKS.has(name))
  .sort();
const asked = process.argv.slice(2);
const unknown = asked.filter((name) => !all.includes(name));
if (unknown.length > 0) {
  console.error(`No such check: ${unknown.join(", ")}. The checks: ${all.join(", ")}`);
  process.exit(1);
}
const names = asked.length > 0 ? asked : all;

/** Whether this app's dev server answers on APP_URL. */
async function serverAnswers() {
  try {
    return (await (await fetch(APP_URL)).text()).includes(APP_TITLE);
  } catch {
    return false;
  }
}

/** Starts the dev server if it isn't running, and waits until it answers. */
async function startServer(): Promise<ChildProcess | null> {
  if (await serverAnswers()) return null;
  const port = new URL(APP_URL).port;
  console.log(`Starting the dev server for ${APP_URL} …`);
  const server = spawn("npx", ["vite", "--port", port, "--strictPort"], {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    shell: true,
    stdio: "ignore",
  });
  for (let i = 0; i < 60; i++) {
    if (await serverAnswers()) return server;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  server.kill();
  throw new Error(
    `This app's dev server didn't answer on ${APP_URL} within a minute. If another ` +
      `project has the port, run this one on another and set E2E_PORT.`,
  );
}

interface Result {
  name: string;
  ok: boolean;
  passed: number;
  failed: number;
  seconds: number;
  /** The failed lines, or why it stopped. */
  problems: string[];
}

/** Runs one check, writing its output to shots/<name>/output.log. */
function runCheck(name: string): Promise<Result> {
  const started = Date.now();
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [`${HERE}${name}.ts`], { cwd: HERE });
    let output = "";
    child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
    const timer = setTimeout(() => {
      output += `\nStopped after ${TIMEOUT_MS / 60_000} minutes.\n`;
      child.kill();
    }, TIMEOUT_MS);
    child.on("close", (code) => {
      clearTimeout(timer);
      const dir = `${HERE}shots/${name}`;
      mkdirSync(dir, { recursive: true });
      writeFileSync(`${dir}/output.log`, output);
      const tally = /CHECKS: (\d+) passed, (\d+) failed/.exec(output);
      const failedLines = output.split("\n").filter((line) => line.startsWith("✗"));
      // A script that never got to finish() checked nothing, whatever its exit code.
      const problems =
        failedLines.length > 0
          ? failedLines
          : code !== 0
            ? [output.trim().split("\n").slice(-5).join("\n")]
            : tally
              ? []
              : ["It ended without a CHECKS line: does it end with finish(browser)?"];
      resolve({
        name,
        ok: code === 0 && tally !== null,
        passed: Number(tally?.[1] ?? 0),
        failed: Number(tally?.[2] ?? 0),
        seconds: Math.round((Date.now() - started) / 1000),
        problems,
      });
    });
  });
}

const server = await startServer();
const results: Result[] = [];
try {
  for (const name of names) {
    process.stdout.write(`${name.padEnd(22)}`);
    const result = await runCheck(name);
    results.push(result);
    console.log(
      `${result.ok ? "pass" : "FAIL"}  ${String(result.passed).padStart(3)} ✓ ` +
        `${String(result.failed).padStart(2)} ✗  ${result.seconds} s`,
    );
    for (const problem of result.problems) console.log(`    ${problem.replace(/\n/g, "\n    ")}`);
  }
} finally {
  server?.kill();
}

const failed = results.filter((r) => !r.ok);
const checks = results.reduce((sum, r) => sum + r.passed + r.failed, 0);
console.log(
  `\n${results.length - failed.length} of ${results.length} scripts passed, ${checks} checks in all.` +
    (failed.length > 0 ? ` Failed: ${failed.map((r) => r.name).join(", ")}.` : ""),
);
console.log(`Output of each in e2e/shots/<name>/output.log`);
process.exit(failed.length > 0 ? 1 : 0);
