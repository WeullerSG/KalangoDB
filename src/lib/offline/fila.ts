// Registros feitos no aparelho que ainda não chegaram ao servidor, e a última
// lista baixada, guardados no IndexedDB do navegador. Assim dá para cadastrar
// e consultar sem internet; o envio acontece em ./sincronizar.ts.
import type { FunctionArgs } from "convex/server";
import { api } from "../../../convex/_generated/api";
import type { Doc } from "../../../convex/_generated/dataModel";

export type DadosRegistro = Omit<
  FunctionArgs<typeof api.observations.create>,
  "clientId"
>;

export type ArquivoGuardado = {
  // muda a cada arquivo escolhido: o envio só apaga o arquivo que enviou
  id: string;
  blob: Blob;
  nome?: string | null;
  contentType?: string | null;
};

export type Pendente = {
  uuid: string; // vai como clientId: o servidor não duplica reenvios
  dono: string; // usuário que cadastrou (outro login no aparelho não envia)
  criadoEm: number;
  versao: number; // sobe a cada edição feita no aparelho
  dados: DadosRegistro;
  foto?: ArquivoGuardado;
  canto?: ArquivoGuardado;
  idServidor?: Doc<"observations">["_id"]; // já criado no servidor
  versaoEnviada?: number; // versão dos dados que o servidor tem
  erro?: string; // último erro de envio, para mostrar na lista
  edicao?: boolean; // alteração de um registro que já estava no servidor
};

// registro da lista: os do servidor e os que ainda estão no aparelho
export type RegistroLista = Doc<"observations"> & {
  pendente?: { uuid: string; erro?: string; edicao?: boolean };
};

const BANCO = "kalango-offline";
const PENDENTES = "pendentes";
const CACHE = "cache";

export function filaDisponivel() {
  return typeof indexedDB !== "undefined";
}

let banco: Promise<IDBDatabase> | null = null;

function abrir(): Promise<IDBDatabase> {
  banco ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(BANCO, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PENDENTES)) {
        db.createObjectStore(PENDENTES, { keyPath: "uuid" });
      }
      if (!db.objectStoreNames.contains(CACHE)) db.createObjectStore(CACHE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      banco = null;
      reject(req.error);
    };
  });
  return banco;
}

function esperar<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function concluir(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("Gravação cancelada"));
  });
}

// ---------- avisos de mudança (para a tela atualizar)

const ouvintes = new Set<() => void>();

export function aoMudarFila(ouvinte: () => void) {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}

function avisar() {
  for (const ouvinte of ouvintes) ouvinte();
}

// ---------- registros pendentes

export async function listarPendentes(dono: string): Promise<Pendente[]> {
  const db = await abrir();
  const todos = await esperar<Pendente[]>(
    db.transaction(PENDENTES).objectStore(PENDENTES).getAll(),
  );
  return todos
    .filter((p) => p.dono === dono)
    .sort((a, b) => a.criadoEm - b.criadoEm);
}

export async function lerPendente(uuid: string) {
  const db = await abrir();
  return (
    (await esperar<Pendente | undefined>(
      db.transaction(PENDENTES).objectStore(PENDENTES).get(uuid),
    )) ?? null
  );
}

// lê e grava na mesma transação: uma edição no formulário e o envio em
// andamento não apagam a mudança um do outro. `mudar` devolve null para remover.
export async function alterarPendente(
  uuid: string,
  mudar: (atual: Pendente | null) => Pendente | null,
): Promise<Pendente | null> {
  const db = await abrir();
  const tx = db.transaction(PENDENTES, "readwrite");
  const loja = tx.objectStore(PENDENTES);
  let resultado: Pendente | null = null;
  const req = loja.get(uuid);
  req.onsuccess = () => {
    const atual = (req.result as Pendente | undefined) ?? null;
    resultado = mudar(atual);
    if (resultado) loja.put(resultado);
    else if (atual) loja.delete(uuid);
  };
  await concluir(tx);
  avisar();
  return resultado;
}

// ---------- última lista baixada do servidor

export async function lerCache<T>(chave: string): Promise<T | null> {
  const db = await abrir();
  return (
    (await esperar<T | undefined>(
      db.transaction(CACHE).objectStore(CACHE).get(chave),
    )) ?? null
  );
}

export async function gravarCache(chave: string, valor: unknown) {
  const db = await abrir();
  const tx = db.transaction(CACHE, "readwrite");
  tx.objectStore(CACHE).put(valor, chave);
  await concluir(tx);
}

// ---------- usuário do aparelho

// O token do login (JWT) traz o id do usuário em "sub" ("usuario|sessao").
// Lido no aparelho, funciona sem internet.
export function donoDoToken(token: string | null): string | null {
  if (!token) return null;
  try {
    const parte = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = JSON.parse(
      decodeURIComponent(
        Array.from(atob(parte), (c) =>
          ("%" + c.charCodeAt(0).toString(16).padStart(2, "0")).slice(-3),
        ).join(""),
      ),
    );
    return typeof json.sub === "string" ? json.sub.split("|")[0] : null;
  } catch {
    return null;
  }
}

// ---------- registros do aparelho no formato da lista

const urls = new Map<string, string>();

// endereço local da foto guardada, para mostrar sem internet
function urlDoArquivo(arquivo?: ArquivoGuardado) {
  if (!arquivo || typeof URL.createObjectURL !== "function") return undefined;
  let url = urls.get(arquivo.id);
  if (!url) {
    url = URL.createObjectURL(arquivo.blob);
    urls.set(arquivo.id, url);
  }
  return url;
}

// junta a lista do servidor com os registros que ainda estão no aparelho,
// da captura mais recente para a mais antiga (como o servidor ordena)
export function juntarComPendentes(
  doServidor: Doc<"observations">[],
  pendentes: Pendente[],
): RegistroLista[] {
  const ids = new Set<string>(doServidor.map((r) => r._id));
  const porId = new Map(
    pendentes.filter((p) => p.idServidor).map((p) => [p.idServidor!, p]),
  );
  // registro do servidor com mudança ainda no aparelho: mostra como ficou
  const servidor: RegistroLista[] = doServidor.map((r) => {
    const p = porId.get(r._id);
    if (!p) return r;
    return {
      ...r,
      ...(p.versao !== p.versaoEnviada ? p.dados : {}),
      fotoUrl: urlDoArquivo(p.foto) ?? r.fotoUrl,
      cantoUrl: urlDoArquivo(p.canto) ?? r.cantoUrl,
      pendente: { uuid: p.uuid, erro: p.erro, edicao: p.edicao },
    };
  });
  const locais: RegistroLista[] = pendentes
    // já criado no servidor e presente na lista: aparece junto ao do servidor
    .filter((p) => !(p.idServidor && ids.has(p.idServidor)))
    .map((p) => ({
      ...p.dados,
      _id: `pendente:${p.uuid}` as Doc<"observations">["_id"],
      _creationTime: p.criadoEm,
      clientId: p.dono as Doc<"observations">["clientId"],
      uuidCliente: p.uuid,
      fotoUrl: urlDoArquivo(p.foto),
      cantoUrl: urlDoArquivo(p.canto),
      pendente: { uuid: p.uuid, erro: p.erro, edicao: p.edicao },
    }));
  return [...locais, ...servidor].sort(
    (a, b) => b.notedAt - a.notedAt || b._creationTime - a._creationTime,
  );
}
