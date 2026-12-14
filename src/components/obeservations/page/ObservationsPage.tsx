import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { exportToCsv } from "@/hooks/useCsvExport";
import { mensagemDeErro } from "@/lib/parse";
import { useAuthActions } from "@convex-dev/auth/react";
import {
  filaDisponivel,
  gravarCache,
  juntarComPendentes,
  lerCache,
  type RegistroLista,
} from "@/lib/offline/fila";
import { useConectado, useDono, usePendentes } from "@/lib/offline/hooks";
import { useQuery } from "convex/react";
import {
  CloudOff,
  Download,
  LogOut,
  Search,
  Settings,
} from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { api } from "../../../../convex/_generated/api";
import { Doc, Id } from "../../../../convex/_generated/dataModel";
import { GRUPOS, grupoDe } from "../../../../convex/model/especies";
import LizardsCard from "../components/lizardsCard";
import LizardsDetails from "./LizardsDetails";

interface ObservationsPageProps {
  onViewRuns?: (observationClientId: Id<"observations">) => void;
}

export default function ObservationsPage({
  onViewRuns,
}: ObservationsPageProps) {
  const { signOut } = useAuthActions();
  const doServidor = useQuery(api.observations.list);
  const dono = useDono();
  const pendentes = usePendentes(dono);
  const conectado = useConectado();
  const chaveCache = dono ? `lista:${dono}` : null;

  // guarda a última lista para abrir sem internet
  const [doCache, setDoCache] = useState<Doc<"observations">[] | null>(null);
  useEffect(() => {
    if (!chaveCache || !filaDisponivel()) return;
    if (doServidor) {
      gravarCache(chaveCache, doServidor).catch(console.error);
    } else {
      lerCache<Doc<"observations">[]>(chaveCache)
        .then(setDoCache)
        .catch(console.error);
    }
  }, [chaveCache, doServidor]);

  const calangos = useMemo(
    () => juntarComPendentes(doServidor ?? doCache ?? [], pendentes),
    [doServidor, doCache, pendentes],
  );
  const comErro = pendentes.filter((p) => p.erro).length;
  const [busca, setBusca] = useState("");
  // "" = todos os grupos
  const [grupoFiltro, setGrupoFiltro] = useState("");
  const data = useQuery(api.exports.getUserDataForExport);
  const [exportError, setExportError] = useState("");
  const handleExport = async () => {
    setExportError("");
    if (!data) {
      setExportError(
        conectado
          ? "Os dados ainda estão carregando. Tente de novo."
          : "Sem internet: a exportação precisa de conexão.",
      );
      return;
    }
    try {
      await exportToCsv(data, "kalango-dados");
    } catch (err) {
      setExportError(mensagemDeErro(err));
    }
  };
  const [selectedLizard, setSelectedLizard] = useState<RegistroLista | null>(
    null,
  );

  useEffect(() => {
    setSelectedLizard((atual) => {
      if (!atual) return null;

      // registro do aparelho que acabou de ser enviado: passa a ser o do servidor
      const atualizado =
        calangos.find((calango) => calango._id === atual._id) ??
        (atual.pendente &&
          calangos.find((c) => c.uuidCliente === atual.pendente!.uuid));

      return atualizado ?? atual;
    });
  }, [calangos]);

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return calangos.filter(
      (c) =>
        (!grupoFiltro || grupoDe(c) === grupoFiltro) &&
        (!termo ||
          c.nome.toLowerCase().includes(termo) ||
          !!c.especie?.toLowerCase().includes(termo)),
    );
  }, [calangos, busca, grupoFiltro]);

  if (selectedLizard) {
    return (
      <LizardsDetails
        lizardId={selectedLizard}
        onBack={() => setSelectedLizard(null)}
        onViewRuns={onViewRuns}
      />
    );
  }

  return (
    <View className="flex-1 bg-[#f2efe6]">
      <View className="flex flex-row justify-between items-start pt-[2.5rem] pl-4 pr-2">
        <View>
          <Text className="text-xs font-semibold text-[#3d6d11] tracking-wide uppercase">
            Arquivo vivo
          </Text>
          <View className="flex-row items-center gap-2 mt-1">
            <Text className="text-2xl font-bold text-[#3d6d11] tracking-tight">
              Meus registros
            </Text>
          </View>
          <View className="rounded-full py-0.5">
            <Text className="text-[15px] font-medium text-[#3d6d11]">
              {filtrados.length === calangos.length
                ? `${calangos.length} registros`
                : `${filtrados.length} de ${calangos.length} registros`}
            </Text>
          </View>
          {!conectado || pendentes.length > 0 ? (
            <View className="flex-row items-center gap-1.5 mt-1">
              {!conectado ? <CloudOff size={14} color="#9a6b12" /> : null}
              <Text className="text-[13px] text-[#9a6b12]">
                {[
                  !conectado ? "Sem internet" : null,
                  pendentes.length
                    ? `${pendentes.length} aguardando envio`
                    : null,
                  comErro ? `${comErro} com erro` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </View>
          ) : null}
        </View>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant={"ghost"}>
              <Settings />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent sideOffset={2} className="w-52" align="start">
            <DropdownMenuItem>
              <Button variant={"ghost"} onPress={handleExport}>
                <Download size={24} />
                <Text>Exportar CSV</Text>
              </Button>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <Button variant={"ghost"} onPress={() => void signOut()}>
                <LogOut size={24} />
                <Text>Sair</Text>
              </Button>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </View>

      {exportError ? (
        <Text className="px-4 mt-2 text-sm text-red-600">{exportError}</Text>
      ) : null}

      <View className="px-4 mt-4">
        <View className="flex-row items-center bg-white rounded-xl px-3 py-2 gap-2">
          <Search size={18} color="#9ca3af" />
          <TextInput
            placeholder="Buscar por registro ou espécie"
            placeholderTextColor="#9ca3af"
            value={busca}
            onChangeText={setBusca}
            className="flex-1 text-sm text-foreground"
          />
        </View>
      </View>

      <View className="mt-3 px-4 flex-row flex-wrap gap-1.5">
        {[{ value: "", label: "Todos" }, ...GRUPOS].map((g) => {
          const ativo = grupoFiltro === g.value;
          return (
            <Pressable
              key={g.value || "todos"}
              onPress={() => setGrupoFiltro(g.value)}
              className={`rounded-full px-3 py-1.5 border ${
                ativo
                  ? "bg-[#365946] border-[#365946]"
                  : "bg-white border-[#e8e4d8]"
              }`}
            >
              <Text
                className={`text-[13px] font-medium ${
                  ativo ? "text-white" : "text-[#365946]"
                }`}
              >
                {g.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        className="flex-1 mt-4"
        contentContainerClassName="px-4 pb-32 gap-3"
        showsVerticalScrollIndicator={false}
      >
        <LizardsCard
          lizards={filtrados}
          onItemPress={(lizard) => setSelectedLizard(lizard)}
        />
      </ScrollView>
    </View>
  );
}
