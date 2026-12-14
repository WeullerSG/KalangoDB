import { useAuthToken } from "@convex-dev/auth/react";
import { useConvex, useConvexAuth } from "convex/react";
import { useEffect, useMemo, useState } from "react";
import {
  aoMudarFila,
  donoDoToken,
  filaDisponivel,
  listarPendentes,
  type Pendente,
} from "./fila";
import { conectado, semConexao, sincronizar } from "./sincronizar";

// eventos do navegador (no app nativo não existem)
function ouvir(
  alvo: "window" | "document",
  evento: string,
  fn: () => void,
): () => void {
  const obj =
    alvo === "window"
      ? typeof window !== "undefined"
        ? window
        : undefined
      : typeof document !== "undefined"
        ? document
        : undefined;
  if (!obj || typeof obj.addEventListener !== "function") return () => {};
  obj.addEventListener(evento, fn);
  return () => obj.removeEventListener(evento, fn);
}

// id do usuário logado neste aparelho (vale também sem internet)
export function useDono() {
  const token = useAuthToken();
  return useMemo(() => donoDoToken(token), [token]);
}

// registros do usuário que ainda estão só no aparelho
export function usePendentes(dono: string | null) {
  const [pendentes, setPendentes] = useState<Pendente[]>([]);
  useEffect(() => {
    if (!dono || !filaDisponivel()) {
      setPendentes([]);
      return;
    }
    let ativo = true;
    const ler = () =>
      listarPendentes(dono)
        .then((lista) => ativo && setPendentes(lista))
        .catch(console.error);
    ler();
    const parar = aoMudarFila(ler);
    return () => {
      ativo = false;
      parar();
    };
  }, [dono]);
  return pendentes;
}

// false quando o aparelho está sem conexão com o servidor
export function useConectado() {
  const convex = useConvex();
  const [estado, setEstado] = useState(() => !semConexao(convex));
  useEffect(() => {
    const atualizar = () => setEstado(!semConexao(convex));
    const parar = [
      convex.subscribeToConnectionState(atualizar),
      ouvir("window", "online", atualizar),
      ouvir("window", "offline", atualizar),
    ];
    atualizar();
    return () => parar.forEach((p) => p());
  }, [convex]);
  return estado;
}

// Envia a fila sempre que dá: ao entrar, quando a conexão volta,
// quando o app volta para a frente e a cada 30 s.
export function useSincronizacao(dono: string | null) {
  const convex = useConvex();
  const { isAuthenticated } = useConvexAuth();
  useEffect(() => {
    if (!isAuthenticated || !dono || !filaDisponivel()) return;
    const rodar = () => {
      if (conectado(convex)) sincronizar(convex, dono).catch(console.error);
    };
    const aoVoltar = () => {
      if (document.visibilityState === "visible") rodar();
    };
    rodar();
    let estavaConectado = conectado(convex);
    const parar = convex.subscribeToConnectionState((s) => {
      if (s.isWebSocketConnected && !estavaConectado) rodar();
      estavaConectado = s.isWebSocketConnected;
    });
    const pararOnline = ouvir("window", "online", rodar);
    const pararVolta = ouvir("document", "visibilitychange", aoVoltar);
    const intervalo = setInterval(rodar, 30_000);
    return () => {
      parar();
      pararOnline();
      pararVolta();
      clearInterval(intervalo);
    };
  }, [isAuthenticated, dono, convex]);
}
