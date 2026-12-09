import { readFile } from "node:fs/promises";
import { createServer } from "node:http";

const routes = new Map([
  ["/", ["web/index.html", "text/html"]],
  ["/styles.css", ["web/styles.css", "text/css"]],
  ["/app.mjs", ["web/app.mjs", "text/javascript"]],
  ["/checker.mjs", ["checker.mjs", "text/javascript"]],
  ["/examples/scenarios.mjs", ["examples/scenarios.mjs", "text/javascript"]],
]);

for (const file of ["library-policy", "mixed", "supported", "unsupported"]) {
  const path = `examples/${file}.txt`;
  routes.set(`/${path}`, [path, "text/plain"]);
}

createServer(async (request, response) => {
  const asset = routes.get(request.url);
  if (!asset || request.method !== "GET") {
    response.writeHead(404).end();
    return;
  }

  try {
    const [file, type] = asset;
    const body = await readFile(new URL(file, import.meta.url));
    response.writeHead(200, {
      "Content-Type": `${type}; charset=utf-8`,
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'",
      "X-Content-Type-Options": "nosniff",
    }).end(body);
  } catch {
    response.writeHead(500).end();
  }
}).listen(0, "127.0.0.1", function announce() {
  console.log(`Grounded or not is running at http://127.0.0.1:${this.address().port}/`);
});
