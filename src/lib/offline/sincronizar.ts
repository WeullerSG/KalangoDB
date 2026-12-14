// Envia ao servidor os registros guardados no aparelho (./fila.ts).
// Roda ao abrir o app, quando a conexão volta e a cada 30 s.
import { uploadBlob } from "@/hooks/uploadVideo";
import { mensagemDeErro, undefinedParaNull } from "@/lib/parse";
import { ConvexError } from "convex/values";
import type { ConvexReactClient } from "convex/react";
import { api } from "../../../convex/_generated/api";
import {
  alterarPendente,
  filaDisponivel,
  lerPendente,
  listarPendentes,
} from "./fila";

export function conectado(convex: ConvexReactClient) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return false;
  }
  return convex.connectionState().isWebSocketConnected;
}

// Sem conexão de verdade: o navegador avisa que está offline, ou a conexão
// com o servidor caiu/não abre. Logo ao abrir o app (ainda conectando) não conta.
export function semConexao(convex: ConvexReactClient) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return true;
  }
  const estado = convex.connectionState();
  return (
    !estado.isWebSocketConnected &&
    (estado.hasEverConnected || estado.connectionRetries > 0)
  );
}

let rodando: Promise<void> | null = null;
let deNovo = false;

// Uma rodada por vez; um pedido no meio de uma rodada faz mais uma no fim.
export function sincronizar(
  convex: ConvexReactClient,
  dono: string,
): Promise<void> {
  if (!filaDisponivel()) return Promise.resolve();
  if (rodando) {
    deNovo = true;
    return rodando;
  }
  rodando = (async () => {
    do {
      deNovo = false;
      await rodada(convex, dono);
    } while (deNovo);
  })().finally(() => {
    rodando = null;
  });
  return rodando;
}

async function rodada(convex: ConvexReactClient, dono: string) {
  for (const item of await listarPendentes(dono)) {
    if (!conectado(convex)) return;
    try {
      await enviar(convex, item.uuid);
    } catch (err) {
      await alterarPendente(item.uuid, (p) =>
        p ? { ...p, erro: mensagemDeErro(err) } : null,
      );
      // o servidor recusou este registro: segue para os outros.
      // Outros erros (rede, upload) param a rodada até a próxima tentativa.
      if (!(err instanceof ConvexError)) return;
    }
  }
}

async function enviar(convex: ConvexReactClient, uuid: string) {
  // repete até não sobrar nada: o registro pode ser editado no aparelho
  // enquanto é enviado
  for (let volta = 0; volta < 5; volta++) {
    const item = await lerPendente(uuid);
    if (!item) return;

    if (!item.idServidor) {
      const id = await convex.mutation(api.observations.create, {
        clientId: item.uuid,
        ...item.dados,
      });
      await alterarPendente(uuid, (p) =>
        p
          ? {
              ...p,
              idServidor: id,
              versaoEnviada: item.versao,
              erro: undefined,
            }
          : null,
      );
      continue;
    }

    if (item.versao !== item.versaoEnviada) {
      await convex.mutation(api.observations.update, {
        id: item.idServidor,
        ...undefinedParaNull(item.dados),
      });
      await alterarPendente(uuid, (p) =>
        p ? { ...p, versaoEnviada: item.versao, erro: undefined } : null,
      );
      continue;
    }

    const arquivo = item.foto ?? item.canto;
    if (arquivo) {
      const tipo = item.foto ? "foto" : "canto";
      const key = await uploadBlob(
        arquivo.blob,
        arquivo,
        tipo === "foto" ? "fotos" : "cantos",
        (args) => convex.action(api.runs.generateUploadUrl, args),
      );
      await convex.mutation(api.observations.attachMediaToObservation, {
        id: item.idServidor,
        tipo,
        key,
      });
      // só tira o arquivo enviado (outro pode ter sido escolhido nesse meio-tempo)
      await alterarPendente(uuid, (p) =>
        p && p[tipo]?.id === arquivo.id
          ? { ...p, [tipo]: undefined, erro: undefined }
          : p,
      );
      continue;
    }

    // tudo enviado: sai do aparelho (se não foi editado de novo agora)
    const saiu = await alterarPendente(uuid, (p) =>
      p && p.versao === p.versaoEnviada && !p.foto && !p.canto && p.idServidor
        ? null
        : p,
    );
    if (!saiu) return;
  }
}
