// Adapta o núcleo para o formato (req, res) do Node
import { handleRequest } from "./handler.js";

export async function nodeHandler(req, res) {
  try {
    const protocol = req.headers["x-forwarded-proto"] === "https" ? "https" : "http";
    const url = `${protocol}://${req.headers.host ?? "localhost"}${req.url}`;
    const response = await handleRequest(new Request(url, { method: req.method }));
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(req.method === "HEAD" ? undefined : await response.text());
  } catch {
    res.writeHead(400).end();
  }
}
