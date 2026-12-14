// Service worker do KalangoDB: guarda o app no aparelho para abrir sem internet.
// - Página: tenta a rede primeiro (pega versões novas do site); sem rede,
//   usa a última guardada.
// - Arquivos do build (/_expo/static, nome muda a cada versão): guardados
//   para sempre; versões antigas são apagadas depois de duas atualizações.
// - Outros arquivos do site (ícones, fontes): rede primeiro, guardado de reserva.
// Dados (Convex), fotos e mapas são de outros endereços e não passam por aqui.

const CACHE_PAGINA = "kalango-pagina-v1";
const CACHE_ARQUIVOS = "kalango-arquivos-v1";
const LISTAS = "/__arquivos-das-versoes"; // arquivos das 2 últimas versões
const ESPERA_REDE_MS = 4000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    fetch("/", { cache: "no-store" })
      .then((resposta) => guardarPagina(resposta))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((nomes) =>
        Promise.all(
          nomes
            .filter(
              (n) =>
                n.startsWith("kalango-") &&
                n !== CACHE_PAGINA &&
                n !== CACHE_ARQUIVOS,
            )
            .map((n) => caches.delete(n)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(pagina(event));
  } else if (url.pathname.startsWith("/_expo/static/")) {
    event.respondWith(arquivoFixo(req));
  } else {
    event.respondWith(redePrimeiro(req));
  }
});

// Guarda a página "/" e todos os arquivos que ela carrega.
async function guardarPagina(resposta) {
  if (!resposta.ok) return;
  const html = await resposta.clone().text();
  const cachePagina = await caches.open(CACHE_PAGINA);
  await cachePagina.put("/", resposta);

  const arquivos = [
    ...new Set(
      [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1]),
    ),
  ];
  const cache = await caches.open(CACHE_ARQUIVOS);
  for (const arquivo of arquivos) {
    if (!(await cache.match(arquivo))) {
      await cache.add(arquivo).catch(() => undefined);
    }
  }
  await limparVersoesAntigas(cache, arquivos);
}

// Mantém os arquivos do build das duas últimas versões da página.
async function limparVersoesAntigas(cache, atuais) {
  const salvo = await cache.match(LISTAS);
  const listas = salvo ? await salvo.json() : [];
  const ultima = listas[listas.length - 1];
  const novas =
    JSON.stringify(ultima) === JSON.stringify(atuais)
      ? listas
      : [...listas, atuais].slice(-2);
  await cache.put(LISTAS, new Response(JSON.stringify(novas)));

  const manter = new Set(novas.flat());
  for (const req of await cache.keys()) {
    const caminho = new URL(req.url).pathname;
    if (caminho.startsWith("/_expo/static/") && !manter.has(caminho)) {
      await cache.delete(req);
    }
  }
}

async function pagina(event) {
  const inicio = new URL(event.request.url).pathname === "/";
  const daRede = fetch(event.request).then((resposta) => {
    // só a página inicial é guardada; sem rede ela serve qualquer endereço
    if (inicio && resposta.ok && !resposta.redirected) {
      event.waitUntil(guardarPagina(resposta.clone()));
    }
    return resposta;
  });
  const guardada = await caches.match("/", { cacheName: CACHE_PAGINA });
  if (!guardada) return daRede;

  // sinal fraco: não espera a rede para sempre
  const limite = new Promise((resolve) =>
    setTimeout(() => resolve(null), ESPERA_REDE_MS),
  );
  try {
    const resposta = await Promise.race([daRede, limite]);
    return resposta ?? guardada;
  } catch {
    return guardada;
  }
}

async function arquivoFixo(req) {
  const cache = await caches.open(CACHE_ARQUIVOS);
  const guardado = await cache.match(req);
  if (guardado) return guardado;
  const resposta = await fetch(req);
  if (resposta.ok) await cache.put(req, resposta.clone());
  return resposta;
}

async function redePrimeiro(req) {
  const cache = await caches.open(CACHE_ARQUIVOS);
  try {
    const resposta = await fetch(req);
    if (resposta.ok) await cache.put(req, resposta.clone());
    return resposta;
  } catch (err) {
    const guardado = await cache.match(req);
    if (guardado) return guardado;
    throw err;
  }
}
