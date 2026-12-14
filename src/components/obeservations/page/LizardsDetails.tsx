import { type RegistroLista } from "@/lib/offline/fila";
import { formatDataBR, formatDataHoraBR } from "@/lib/parse";
import { tempoDesde } from "@/lib/relativeTime";
import { useQuery } from "convex/react";
import * as Linking from "expo-linking";
import {
  Activity,
  ArrowLeft,
  CloudUpload,
  MapPin,
  Mic,
  Plus,
  Thermometer,
} from "lucide-react-native";
import { useState } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { api } from "../../../../convex/_generated/api";
import { Doc, Id } from "../../../../convex/_generated/dataModel";
import {
  campoVisivel,
  grupoDe,
  labelGrupo,
  labelSexo,
  MEDIDAS_JACARE,
  rotuloMedidaJacare,
} from "../../../../convex/model/especies";
import LizardForm from "../components/LizardsForm";

const avatarColors = ["#e8a33d", "#7a8f6e", "#c47a5a", "#5a7a8f", "#8f5a7a"];

function getAvatarColor(id: string) {
  const hash = id.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return avatarColors[hash % avatarColors.length];
}

function getInitials(nome: string) {
  return nome.slice(0, 2).toUpperCase();
}

function formatSexo(sexo?: string) {
  return labelSexo(sexo) || "Não informado";
}

function formatExposicao(exposicao?: string) {
  return exposicao === "sol"
    ? "Sol direto"
    : exposicao === "sombra"
      ? "Sombra"
      : "Não informado";
}

function formatMicrohabitat(microhabitat?: string) {
  if (!microhabitat) return "Não informado";
  return microhabitat.charAt(0).toUpperCase() + microhabitat.slice(1);
}

const numero = (v?: number) => String(v).replace(".", ",");

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between gap-3 bg-white rounded-2xl p-4">
      <Text className="text-foreground font-semibold">{label}</Text>
      <Text className="text-foreground font-bold flex-shrink text-right">
        {value}
      </Text>
    </View>
  );
}

function Secao({
  titulo,
  itens,
}: {
  titulo: string;
  itens: [string, string | undefined][];
}) {
  const preenchidos = itens.filter(
    (item): item is [string, string] => !!item[1],
  );
  if (preenchidos.length === 0) return null;
  return (
    <View className="gap-2">
      <Text className="text-[#718477] text-xs font-semibold uppercase tracking-wider px-1">
        {titulo}
      </Text>
      <View className="gap-2">
        {preenchidos.map(([label, value]) => (
          <InfoCard key={label} label={label} value={value} />
        ))}
      </View>
    </View>
  );
}

interface PropsDetails {
  lizardId: RegistroLista;
  onBack: () => void;
  onViewRuns?: (observationClientId: Id<"observations">) => void;
}

export default function LizardsDetails({
  lizardId,
  onBack,
  onViewRuns,
}: PropsDetails) {
  const [formOpen, setFormOpen] = useState(false);

  const handleVerCorridas = () => {
    onViewRuns?.(lizardId._id);
  };

  const abrirNoGoogleMaps = () => {
    const { lat, lng, endereco, cep } = lizardId;
    const busca =
      lat !== undefined && lng !== undefined
        ? `${lat},${lng}`
        : [endereco, cep].filter(Boolean).join(" ");
    Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent(busca)}`);
  };

  const grupo = grupoDe(lizardId);
  const ehLagarto = campoVisivel("corridas", grupo);
  const ehJacare = grupo === "jacares";
  const unidade = (u: string) => (v?: number) =>
    v === undefined ? undefined : `${numero(v)} ${u}`;
  const mm = unidade("mm");
  const cm = unidade("cm");
  const kg = unidade("kg");
  const temTemperatura =
    lizardId.tAr !== undefined ||
    lizardId.tb !== undefined ||
    lizardId.tSubstrato !== undefined;

  const pendente = lizardId.pendente;
  // registro ainda só no aparelho: não tem corridas nem id no servidor
  const soNoAparelho = lizardId._id.startsWith("pendente:");
  const runs =
    useQuery(
      api.runs.list,
      soNoAparelho ? "skip" : { observationClientId: lizardId._id },
    ) || [];
  const ehLagartoNoServidor = ehLagarto && !soNoAparelho;

  return (
    <View className="flex-1 bg-[#f2efe6]">
      {/* Header */}
      <View className="flex flex-row justify-between items-start pt-[2.5rem] px-4 gap-3">
        <Pressable
          onPress={onBack}
          className="p-2 rounded-2xl border-2 border-[#3d6d11]"
        >
          <ArrowLeft size={24} color="#3d6d11" />
        </Pressable>

        <Text className="text-2xl font-bold text-[#3d6d11] tracking-tight">
          Ficha de campo
        </Text>

        <Pressable
          className="p-2 rounded-full active:bg-[#e8e4d8]"
          onPress={() => setFormOpen(true)}
        >
          <Plus size={24} color="#000" />
        </Pressable>
      </View>
      <LizardForm open={formOpen} onOpenChange={setFormOpen} notes={lizardId} />

      <ScrollView
        className="flex-1 mt-6"
        contentContainerClassName="px-4 pb-20 gap-4"
        showsVerticalScrollIndicator={false}
      >
        {pendente ? (
          <View
            className={`flex-row items-start gap-2 rounded-2xl p-3 ${
              pendente.erro ? "bg-red-50" : "bg-[#fbf3df]"
            }`}
          >
            <CloudUpload
              size={18}
              color={pendente.erro ? "#b91c1c" : "#9a6b12"}
            />
            <Text
              className={`flex-1 text-sm ${
                pendente.erro ? "text-red-700" : "text-[#7a5410]"
              }`}
            >
              {pendente.erro
                ? `Ainda não foi enviado: ${pendente.erro}. Corrija pelo botão + ou aguarde uma nova tentativa.`
                : pendente.edicao
                  ? "Alterações salvas neste aparelho. Serão enviadas automaticamente quando houver internet."
                  : "Salvo neste aparelho. Será enviado automaticamente quando houver internet."}
            </Text>
          </View>
        ) : null}

        {lizardId.fotoUrl ? (
          <Image
            source={{ uri: lizardId.fotoUrl }}
            className="w-full h-56 rounded-3xl bg-muted"
            resizeMode="cover"
          />
        ) : null}

        {/* Card Principal */}
        <View className="bg-[#365946] rounded-3xl p-4 gap-4">
          {/* Avatar + Infos */}
          <View className="flex-row items-start gap-3">
            <View
              className="w-16 h-16 rounded-2xl items-center justify-center"
              style={{ backgroundColor: getAvatarColor(lizardId._id) }}
            >
              <Text className="text-white font-bold text-lg">
                {getInitials(lizardId.nome)}
              </Text>
            </View>

            <View className="flex-1">
              <Text className="text-white text-xl font-bold">
                {lizardId.nome}
              </Text>
              <Text className="text-[#b8d4a8] text-sm font-medium">
                {[labelGrupo(grupo), lizardId.especie]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
              <Text className="text-[#a0c496] text-xs">
                {formatDataHoraBR(lizardId.notedAt)} ·{" "}
                {tempoDesde(lizardId.notedAt)}
              </Text>
            </View>
            {ehLagartoNoServidor ? (
              <Text className="text-[#a0c496] text-sm">
                Corridas registradas: {runs.length}
              </Text>
            ) : null}
          </View>

          <View className="flex-row gap-4">
            <View className="flex-1">
              <Text className="text-[#a0c496] text-xs font-semibold uppercase tracking-wider mb-1">
                Sexo
              </Text>
              <Text className="text-white text-sm font-medium">
                {formatSexo(lizardId.sexo)}
              </Text>
            </View>
            <View className="flex-1">
              <Text className="text-[#a0c496] text-xs font-semibold uppercase tracking-wider mb-1">
                Estádio
              </Text>
              <Text className="text-white text-sm font-medium">
                {lizardId.estadio ?? "Não informado"}
              </Text>
            </View>
          </View>

          {ehLagarto ? (
            <>
              <View className="flex-row gap-4">
                <View className="flex-1">
                  <Text className="text-[#a0c496] text-xs font-semibold uppercase tracking-wider mb-1">
                    Exposição solar
                  </Text>
                  <Text className="text-white text-sm font-medium">
                    {formatExposicao(lizardId.exposicaoSol)}
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="text-[#a0c496] text-xs font-semibold uppercase tracking-wider mb-1">
                    Onde foi pego
                  </Text>
                  <Text className="text-white text-sm font-medium">
                    {formatMicrohabitat(lizardId.microhabitat)}
                  </Text>
                </View>
              </View>
              <View>
                <Text className="text-[#a0c496] text-xs font-semibold uppercase tracking-wider mb-1">
                  Data de soltura
                </Text>
                <Text className="text-white text-sm font-medium">
                  {formatDataBR(lizardId.dataSoltura) || "Não informado"}
                </Text>
              </View>
            </>
          ) : null}

          {/* Localização */}
          {(lizardId.endereco || lizardId.lat !== undefined) && (
            <Pressable
              className="flex-row items-start gap-2 p-2 rounded-lg active:bg-green-900/10"
              onPress={abrirNoGoogleMaps}
            >
              <MapPin size={16} color="#a0c496" style={{ marginTop: 4 }} />
              <Text className="text-[#a0c496] text-sm flex-1">
                {lizardId.endereco ?? `${lizardId.lat}, ${lizardId.lng}`}
                {lizardId.cep && ` - ${lizardId.cep}`}
                {lizardId.altitude !== undefined &&
                  ` · ${numero(lizardId.altitude)} m`}
              </Text>
            </Pressable>
          )}

          {lizardId.cantoUrl ? (
            <Pressable
              onPress={() => Linking.openURL(lizardId.cantoUrl!)}
              className="flex-row items-center justify-center gap-2 bg-[#e8e4d8] rounded-2xl py-3 active:opacity-80"
            >
              <Mic size={18} color="#365946" />
              <Text className="text-[#365946] font-semibold text-sm">
                Ouvir canto
              </Text>
            </Pressable>
          ) : null}

          {/* Botão: ver corridas (só lagartos já enviados) */}
          {ehLagartoNoServidor ? (
            <Pressable
              onPress={handleVerCorridas}
              className="flex-row items-center justify-center gap-2 bg-[#e8e4d8] rounded-2xl py-3 mt-1 active:opacity-80"
            >
              <Activity size={18} color="#365946" />
              <Text className="text-[#365946] font-semibold text-sm">
                Ver corridas
              </Text>
            </Pressable>
          ) : null}
        </View>

        <Secao
          titulo="Registro"
          itens={[
            [ehJacare ? "Numeração nova" : "Número de registro", lizardId.nome],
            ["Grupo", labelGrupo(grupo)],
            ["Espécie", lizardId.especie],
            ["Data e hora da captura", formatDataHoraBR(lizardId.notedAt)],
            ["Tempo desde a captura", tempoDesde(lizardId.notedAt)],
          ]}
        />

        <Secao
          titulo="Localização"
          itens={[
            ["Localidade", lizardId.endereco],
            ["CEP", lizardId.cep],
            [
              "Latitude",
              lizardId.lat === undefined ? undefined : numero(lizardId.lat),
            ],
            [
              "Longitude",
              lizardId.lng === undefined ? undefined : numero(lizardId.lng),
            ],
            [
              "Altitude",
              lizardId.altitude === undefined
                ? undefined
                : `${numero(lizardId.altitude)} m`,
            ],
          ]}
        />

        <Secao
          titulo="Dados de campo"
          itens={[
            ["Estado geral", lizardId.estadoGeral],
            ["Atividade", lizardId.atividade],
            ["Comportamento na manipulação", lizardId.comportamento],
            ["Substrato", lizardId.substrato],
            [
              "Distância do solo",
              lizardId.distanciaSolo === undefined
                ? undefined
                : `${numero(lizardId.distanciaSolo)} cm`,
            ],
            ["Presença da lua", lizardId.presencaLua],
            ["Clima", lizardId.clima],
            ["Método de amostragem", lizardId.metodoAmostragem],
            ["Canto", lizardId.canto],
            ["Local de captura", lizardId.localCaptura],
            ["Local de soltura", lizardId.localSoltura],
          ]}
        />

        <Secao
          titulo="Identificação"
          itens={[
            ["Número (planilha)", lizardId.numeroAntigo],
            ["Recaptura", lizardId.recaptura],
            ["Marcação por escamas", lizardId.idEscama],
            ["Classe de tamanho", lizardId.classeTamanho],
            ["Chip", lizardId.chip],
            ["Brinco", lizardId.brinco],
            ["Tags", lizardId.tags],
          ]}
        />

        {lizardId.observacoes ? (
          <View className="gap-2">
            <Text className="text-[#718477] text-xs font-semibold uppercase tracking-wider px-1">
              Observações
            </Text>
            <Text className="bg-white rounded-2xl p-4 text-foreground">
              {lizardId.observacoes}
            </Text>
          </View>
        ) : null}

        {/* Temperaturas Registradas */}
        {temTemperatura && (
          <View className="gap-2">
            <Text className="text-[#718477] text-xs font-semibold uppercase tracking-wider px-1">
              Temperaturas do momento
            </Text>
            <View className="flex-row gap-3">
              {lizardId.tAr !== undefined && (
                <View className="flex-1 bg-white rounded-2xl p-4 gap-2">
                  <View className="flex-row items-center gap-2">
                    <Thermometer size={18} color="#e8a33d" />
                    <Text className="text-[#8a9a6e] text-xs font-semibold">
                      Ar
                    </Text>
                  </View>
                  <Text className="text-2xl font-bold text-foreground">
                    {lizardId.tAr}°C
                  </Text>
                </View>
              )}

              {lizardId.tb !== undefined && (
                <View className="flex-1 bg-white rounded-2xl p-4 gap-2">
                  <View className="flex-row items-center gap-2">
                    <Thermometer size={18} color="#c47a5a" />
                    <Text className="text-[#8a9a6e] text-xs font-semibold">
                      Basal
                    </Text>
                  </View>
                  <Text className="text-2xl font-bold text-foreground">
                    {lizardId.tb}°C
                  </Text>
                </View>
              )}

              {lizardId.tSubstrato !== undefined && (
                <View className="flex-1 bg-white rounded-2xl p-4 gap-2">
                  <View className="flex-row items-center gap-2">
                    <Thermometer size={18} color="#7a8f6e" />
                    <Text className="text-[#8a9a6e] text-xs font-semibold">
                      Substrato
                    </Text>
                  </View>
                  <Text className="text-2xl font-bold text-foreground">
                    {lizardId.tSubstrato}°C
                  </Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Limites Térmicos */}
        {(lizardId.ctMin !== undefined ||
          lizardId.ctMax !== undefined ||
          lizardId.tPref !== undefined) && (
          <View className="gap-2">
            <Text className="text-[#718477] text-xs font-semibold uppercase tracking-wider px-1">
              Limites térmicos
            </Text>
            <View className="flex-row gap-3">
              {lizardId.ctMin !== undefined && (
                <View className="flex-1 bg-white rounded-2xl p-3">
                  <Text className="text-[#8a9a6e] text-xs font-semibold mb-1">
                    CT Min
                  </Text>
                  <Text className="text-xl font-bold text-foreground">
                    {lizardId.ctMin}°C
                  </Text>
                </View>
              )}

              {lizardId.tPref !== undefined && (
                <View className="flex-1 bg-white rounded-2xl p-3">
                  <Text className="text-[#8a9a6e] text-xs font-semibold mb-1">
                    T Pref
                  </Text>
                  <Text className="text-xl font-bold text-foreground">
                    {lizardId.tPref}°C
                  </Text>
                </View>
              )}

              {lizardId.ctMax !== undefined && (
                <View className="flex-1 bg-white rounded-2xl p-3">
                  <Text className="text-[#8a9a6e] text-xs font-semibold mb-1">
                    CT Max
                  </Text>
                  <Text className="text-xl font-bold text-foreground">
                    {lizardId.ctMax}°C
                  </Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Morfometria */}
        <View className="pb-5">
          <Secao
            titulo="Morfometria"
            itens={
              ehJacare
                ? [
                    ...MEDIDAS_JACARE.map((m): [string, string | undefined] => [
                      rotuloMedidaJacare(m),
                      cm(lizardId[m.campo]),
                    ]),
                    ["Peso", kg(lizardId.peso)],
                  ]
                : [
                    ["Comprimento total", mm(lizardId.comprimentoTotal)],
                    ["Comprimento rostro-cloacal", mm(lizardId.crc)],
                    ["Comprimento cauda", mm(lizardId.comprimentoCauda)],
                    ["Comprimento da tíbia", mm(lizardId.comprimentoTibia)],
                    ["Comprimento da cabeça", mm(lizardId.comprimentoCabeca)],
                    ["Altura da cabeça", mm(lizardId.alturaCabeca)],
                    ["Largura da cabeça", mm(lizardId.larguraCabeca)],
                    ["Largura do corpo", mm(lizardId.larguraCorpo)],
                    ["Altura do corpo", mm(lizardId.alturaCorpo)],
                    ["Pata diant. direita", mm(lizardId.pataDiantDir)],
                    ["Pata diant. esquerda", mm(lizardId.pataDiantEsq)],
                    ["Pata tras. direita", mm(lizardId.pataTrasDir)],
                    ["Pata tras. esquerda", mm(lizardId.pataTrasEsq)],
                  ]
            }
          />
        </View>
      </ScrollView>
    </View>
  );
}
