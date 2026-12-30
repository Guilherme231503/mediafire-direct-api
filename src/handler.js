// Núcleo da API. Usa só fetch/Request/Response, então roda igual em
// Cloudflare Workers, Vercel, Node 18+, Deno e Bun.

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const HEADERS = {
  "access-control-allow-origin": "*",
  "cache-control": "no-store", // o link direto expira
};

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const isMediafireHost = (host) => host === "mediafire.com" || host.endsWith(".mediafire.com");

/** Extrai o ID do arquivo de um link do MediaFire (ou do próprio ID). */
export function getFileId(input) {
  let text = input.trim();
  if (/^[a-z0-9]{10,20}$/i.test(text)) return text;

  // Servidores costumam trocar "https://" por "https:/" dentro do caminho.
  text = text.replace(/^(https?):\/+/i, "$1://");
  if (!/^https?:\/\//i.test(text)) text = `https://${text}`;

  let url;
  try {
    url = new URL(text);
  } catch {
    throw new ApiError(400, "Link inválido.");
  }
  if (!isMediafireHost(url.hostname)) throw new ApiError(400, "O link precisa ser do mediafire.com.");
  if (url.pathname.startsWith("/folder/")) throw new ApiError(400, "Pastas não são suportadas, só arquivos.");

  const id =
    url.pathname.match(/^\/(?:file|file_premium|view|download)\/([a-z0-9]+)/i)?.[1] ??
    url.search.match(/^\?([a-z0-9]{10,20})(?:&|$)/i)?.[1];
  if (!id) throw new ApiError(400, "Não achei o ID do arquivo nesse link.");
  return id;
}

/** Acha o link direto no HTML da página do arquivo. */
export function findDirectUrl(html) {
  const button = html.match(/<a\b[^>]*\bid=["']downloadButton["'][^>]*>/i)?.[0] ?? "";
  const candidates = [button.match(/\shref=["']([^"']+)["']/i)?.[1]];

  const scrambled = button.match(/\bdata-scrambled-url=["']([^"']+)["']/i)?.[1];
  if (scrambled) {
    try {
      candidates.push(atob(scrambled));
    } catch {
      // não era base64; segue para a próxima opção
    }
  }
  candidates.push(html.match(/https?:\/\/download\d+\.mediafire\.com\/[^"'\s<>]+/i)?.[0]);

  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const url = new URL(candidate.replace(/&amp;/g, "&"), "https://www.mediafire.com");
      if (/^https?:$/.test(url.protocol) && /^download\d*\.mediafire\.com$/i.test(url.hostname)) return url.href;
    } catch {
      // candidato inválido
    }
  }
  return null;
}

/** Recebe um link do MediaFire e devolve o link direto do arquivo. */
export async function resolveMediafire(link) {
  const id = getFileId(link);
  let page;
  let html;
  try {
    page = await fetch(`https://www.mediafire.com/file/${id}`, {
      headers: { "user-agent": USER_AGENT, "accept-language": "en-US,en;q=0.9" },
      signal: AbortSignal.timeout(15000),
    });
    html = await page.text();
  } catch {
    throw new ApiError(502, "O MediaFire não respondeu.");
  }

  const url = findDirectUrl(html);
  if (url) return { id, url };
  if (page.status === 404 || page.url.includes("error.php")) {
    throw new ApiError(404, "Arquivo não encontrado ou removido.");
  }
  if (!page.ok) throw new ApiError(502, `O MediaFire recusou o pedido (HTTP ${page.status}).`);
  throw new ApiError(502, "Link direto não encontrado (arquivo com senha, bloqueado ou a página mudou).");
}

function getLinkFromRequest(url) {
  const fromQuery = url.searchParams.get("url");
  if (fromQuery) return fromQuery;

  // /api-LINK, /api-link/LINK, /api/LINK
  const raw = url.pathname.match(/^\/api(?:-link\/|-|\/)(.+)$/i)?.[1];
  if (!raw) return null;
  let link;
  try {
    link = decodeURIComponent(raw);
  } catch {
    link = raw;
  }
  // Formato antigo: mediafire.com/?ID
  return /mediafire\.com\/?(?:download\.php)?$/i.test(link) ? link + url.search : link;
}

export async function handleRequest(request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { ...HEADERS, "access-control-allow-methods": "GET, HEAD" } });
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    return Response.json({ error: "Use GET." }, { status: 405, headers: HEADERS });
  }

  const url = new URL(request.url);
  try {
    const link = getLinkFromRequest(url);
    if (!link) {
      const status = url.pathname === "/" ? 200 : 400;
      return Response.json(
        {
          uso: `${url.origin}/api-https://www.mediafire.com/file/ID/nome/file`,
          json: `${url.origin}/api-https://www.mediafire.com/file/ID/nome/file?json=1`,
        },
        { status, headers: HEADERS },
      );
    }
    const result = await resolveMediafire(link);
    if (url.searchParams.get("json") === "1") return Response.json(result, { headers: HEADERS });
    return new Response(null, { status: 302, headers: { ...HEADERS, location: result.url } });
  } catch (error) {
    const known = error instanceof ApiError;
    if (!known) console.error(error);
    return Response.json(
      { error: known ? error.message : "Erro interno." },
      { status: known ? error.status : 500, headers: HEADERS },
    );
  }
}
