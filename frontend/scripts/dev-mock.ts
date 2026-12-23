import { spawn } from "node:child_process";

/** Avvia insieme il mock dell'API e Next.js, e li chiude insieme. */
const port = process.env.MOCK_PORT ?? "4010";
const env = { ...process.env, MOCK_PORT: port, BACKEND_INTERNAL_URL: `http://localhost:${port}` };

// Ogni comando ha un proprio gruppo di processi: npm non inoltra il segnale ai processi che avvia.
const children = ["mock", "dev"].map((script) => spawn("npm", ["run", script], { stdio: "inherit", env, detached: true }));

let stopping = false;
function stop(code: number) {
  if (stopping) return;
  stopping = true;
  for (const { pid } of children) {
    try {
      if (pid) process.kill(-pid, "SIGTERM");
    } catch {
      // Il gruppo è già terminato.
    }
  }
  process.exit(code);
}

children.forEach((child) => child.on("exit", (code) => stop(code ?? 0)));
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, () => stop(0));
