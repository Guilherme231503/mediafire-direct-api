# MediaFire Direct API

Coloque um link do MediaFire depois de `/api-` e o download começa direto, sem precisar clicar no botão.

```
https://mediafire-direct-api.vercel.app/api-https://www.mediafire.com/file/ID/nome/file
```

Esse endereço está no ar. Para ter o seu, siga os passos abaixo e troque `SEU-ENDERECO` nos exemplos.

## Hospedar

O GitHub guarda o código, mas o GitHub Pages não executa APIs. Use um destes (ambos têm plano grátis):

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Guilherme231503/mediafire-direct-api)
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/Guilherme231503/mediafire-direct-api)

No PC ou em uma VPS, com Node 18 ou mais novo (não há dependências para instalar):

```
npm start
```

A API abre em `http://localhost:3000`. Para mudar a porta, defina a variável `PORT`.

## Usar

| Rota | Resultado |
| --- | --- |
| `/api-LINK` | Redireciona (302) para o arquivo |
| `/api-LINK?json=1` | Devolve `{ "id": "...", "url": "..." }` |
| `/api?url=LINK` | Igual à primeira; use com `encodeURIComponent` |

No lugar de `LINK` também dá para usar só o ID do arquivo.

Em um site:

```html
<a href="https://SEU-ENDERECO/api-https://www.mediafire.com/file/ID/nome/file">Baixar</a>
```

Em JavaScript:

```js
const link = encodeURIComponent("https://www.mediafire.com/file/ID/nome/file");
const { url } = await fetch(`https://SEU-ENDERECO/api?url=${link}&json=1`).then((r) => r.json());
```

Erros voltam como `{ "error": "mensagem" }`, com status 400, 404 ou 502.

## Limites

- Só arquivos. Pastas, arquivos com senha e arquivos bloqueados pelo MediaFire não funcionam.
- O link direto expira. Compartilhe o link da API, não o link final.
- A API lê a página do MediaFire. Se eles mudarem a página, pode ser preciso ajustar `findDirectUrl` em `src/handler.js`.
