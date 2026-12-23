import { spawn } from "node:child_process";

/** Starts the API mock and Next.js together, and closes them together. */
const port = process.env.MOCK_PORT ?? "4010";
const env = { ...process.env, MOCK_PORT: port, BACKEND_INTERNAL_URL: `http://localhost:${port}` };

// Each command has its own process group: npm does not forward the signal to the processes it starts.
const children = ["mock", "dev"].map((script) => spawn("npm", ["run", script], { stdio: "inherit", env, detached: true }));

let stopping = false;
function stop(code: number) {
  if (stopping) return;
  stopping = true;
  for (const { pid } of children) {
    try {
      if (pid) process.kill(-pid, "SIGTERM");
    } catch {
      // The group has already ended.
    }
  }
  process.exit(code);
}

children.forEach((child) => child.on("exit", (code) => stop(code ?? 0)));
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, () => stop(0));
