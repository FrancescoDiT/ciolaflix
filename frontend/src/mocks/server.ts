import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { getResponse } from "msw";
import { createHandlers } from "./handlers";

/**
 * The same mock as the tests, exposed as an HTTP server, so that Server Components can use it too: a service worker in
 * the browser cannot reach them.
 */
const port = Number(process.env.MOCK_PORT ?? 4010);
const handlers = createHandlers();
const sample = readFileSync(new URL("./sample.webm", import.meta.url));

function sendSample(req: IncomingMessage, res: ServerResponse) {
  const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? "");
  const start = range ? Number(range[1]) : 0;
  const end = range?.[2] ? Number(range[2]) : sample.length - 1;
  res.writeHead(range ? 206 : 200, {
    "Content-Type": "video/webm",
    "Accept-Ranges": "bytes",
    "Content-Length": end - start + 1,
    ...(range && { "Content-Range": `bytes ${start}-${end}/${sample.length}` }),
  });
  res.end(sample.subarray(start, end + 1));
}

async function handle(req: IncomingMessage, res: ServerResponse) {
  if (req.url?.startsWith("/api/v1/mock-media/")) return sendSample(req, res);

  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(", ") : value);
  }
  const request = new Request(`http://localhost:${port}${req.url}`, {
    method: req.method,
    headers,
    body: chunks.length ? Buffer.concat(chunks) : undefined,
  });

  const response = await getResponse(handlers, request);
  if (!response) {
    res.writeHead(404).end();
    return;
  }
  response.headers.forEach((value, name) => {
    if (name !== "set-cookie") res.setHeader(name, value);
  });
  const cookies = response.headers.getSetCookie();
  if (cookies.length) res.setHeader("Set-Cookie", cookies);
  res.writeHead(response.status);
  res.end(Buffer.from(await response.arrayBuffer()));
}

const server = createServer((req, res) => {
  handle(req, res).catch((error: unknown) => {
    console.error(error);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
});
// Longer than Next.js keeps its connections: a request on one that is being closed here would become a 500.
server.keepAliveTimeout = 60_000;
server.listen(port, () => console.log(`Mock API on http://localhost:${port}/api/v1`));
