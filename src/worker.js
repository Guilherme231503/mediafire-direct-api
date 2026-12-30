// Entrada para Cloudflare Workers
import { handleRequest } from "./handler.js";

export default { fetch: (request) => handleRequest(request) };
