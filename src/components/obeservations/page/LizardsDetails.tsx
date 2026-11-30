import { relativeTime } from "@/lib/relativeTime";
import { useQuery } from "convex/react";
import * as Linking from "expo-linking";
import {
  Activity,
  ArrowLeft,
  MapPin,
  Plus,
  Thermometer,
} from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { api } from "../../../../convex/_generated/api";
import { Doc, Id } from "../../../../convex/_generated/dataModel";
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
  return sexo === "femea"
    ? "Fêmea"
    : sexo === "macho"
      ? "Macho"
      : "Não informado";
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

interface PropsDetails {
  lizardId: Doc<"observations">;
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
    Linking.openURL(
      `https://maps.google.com/?q=${encodeURIComponent(busca)}`,
    );
  };

  const runs =
    useQuery(api.runs.list, { observationClientId: lizardId._id }) || [];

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
                {formatSexo(lizardId.sexo)}
              </Text>
              <Text className="text-[#a0c496] text-xs">
                {relativeTime(lizardId.notedAt)}
              </Text>
            </View>
            <Text className="text-[#a0c496] text-sm">
              Corridas registradas: {runs.length}
            </Text>
          </View>

          {/* Condições + Sexo */}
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
                Sexo
              </Text>
              <Text className="text-white text-sm font-medium">
                {formatSexo(lizardId.sexo)}
              </Text>
            </View>
          </View>

          <View className="flex-row gap-4">
            <View className="flex-1">
              <Text className="text-[#a0c496] text-xs font-semibold uppercase tracking-wider mb-1">
                Onde foi pego
              </Text>
              <Text className="text-white text-sm font-medium">
                {formatMicrohabitat(lizardId.microhabitat)}
              </Text>
            </View>
            <View className="flex-1">
              <Text className="text-[#a0c496] text-xs font-semibold uppercase tracking-wider mb-1">
                Data de soltura
              </Text>
              <Text className="text-white text-sm font-medium">
                {lizardId.dataSoltura
                  ? new Date(lizardId.dataSoltura).toLocaleDateString("pt-BR")
                  : "Não informado"}
              </Text>
            </View>
          </View>

          {/* Localização */}
          {lizardId.endereco && (
            <Pressable
              className="flex-row items-start gap-2 p-2 rounded-lg active:bg-green-900/10"
              onPress={abrirNoGoogleMaps}
            >
              <MapPin size={16} color="#a0c496" style={{ marginTop: 4 }} />
              <Text className="text-[#a0c496] text-sm flex-1">
                {lizardId.endereco}
                {lizardId.cep && ` - ${lizardId.cep}`}
              </Text>
            </Pressable>
          )}

          {/* Botão: ver corridas desse calango */}
          <Pressable
            onPress={handleVerCorridas}
            className="flex-row items-center justify-center gap-2 bg-[#e8e4d8] rounded-2xl py-3 mt-1 active:opacity-80"
          >
            <Activity size={18} color="#365946" />
            <Text className="text-[#365946] font-semibold text-sm">
              Ver corridas
            </Text>
          </Pressable>
        </View>

        {/* Temperaturas Registradas */}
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
        {[
          lizardId.crc,
          lizardId.comprimentoCauda,
          lizardId.comprimentoCabeca,
          lizardId.alturaCabeca,
          lizardId.larguraCabeca,
          lizardId.larguraCorpo,
          lizardId.alturaCorpo,
          lizardId.pataDiantDir,
          lizardId.pataDiantEsq,
          lizardId.pataTrasDir,
          lizardId.pataTrasEsq,
        ].some((medida) => medida !== undefined) && (
          <View className="gap-2 pb-5">
            <Text className="text-[#718477] text-xs font-semibold uppercase tracking-wider px-1">
              Morfometria
            </Text>
            <View className="gap-2">
              {lizardId.comprimentoCabeca !== undefined && (
                <View className="flex-row justify-between bg-white rounded-2xl p-4">
                  <Text className="text-foreground font-semibold">
                    Comprimento da cabeça
                  </Text>
                  <Text className="text-foreground font-bold">
                    {lizardId.comprimentoCabeca} mm
                  </Text>
                </View>
              )}
              {lizardId.alturaCabeca !== undefined && (
                <View className="flex-row justify-between bg-white rounded-2xl p-4">
                  <Text className="text-foreground font-semibold">
                    Altura da cabeça
                  </Text>
                  <Text className="text-foreground font-bold">
                    {lizardId.alturaCabeca} mm
                  </Text>
                </View>
              )}
              {lizardId.larguraCabeca !== undefined && (
                <View className="flex-row justify-between bg-white rounded-2xl p-4">
                  <Text className="text-foreground font-semibold">
                    Largura da cabeça
                  </Text>
                  <Text className="text-foreground font-bold">
                    {lizardId.larguraCabeca} mm
                  </Text>
                </View>
              )}

              {lizardId.larguraCorpo !== undefined && (
                <View className="flex-row justify-between bg-white rounded-2xl p-4">
                  <Text className="text-foreground font-semibold">
                    Largura do corpo
                  </Text>
                  <Text className="text-foreground font-bold">
                    {lizardId.larguraCorpo} mm
                  </Text>
                </View>
              )}
              {lizardId.alturaCorpo !== undefined && (
                <View className="flex-row justify-between bg-white rounded-2xl p-4">
                  <Text className="text-foreground font-semibold">
                    Altura do corpo
                  </Text>
                  <Text className="text-foreground font-bold">
                    {lizardId.alturaCorpo} mm
                  </Text>
                </View>
              )}

              {lizardId.pataDiantDir !== undefined && (
                <View className="flex-row justify-between bg-white rounded-2xl p-4">
                  <Text className="text-foreground font-semibold">
                    Pata diant. direita
                  </Text>
                  <Text className="text-foreground font-bold">
                    {lizardId.pataDiantDir} mm
                  </Text>
                </View>
              )}
              {lizardId.pataDiantEsq !== undefined && (
                <View className="flex-row justify-between bg-white rounded-2xl p-4">
                  <Text className="text-foreground font-semibold">
                    Pata diant. esquerda
                  </Text>
                  <Text className="text-foreground font-bold">
                    {lizardId.pataDiantEsq} mm
                  </Text>
                </View>
              )}
              {lizardId.pataTrasDir !== undefined && (
                <View className="flex-row justify-between bg-white rounded-2xl p-4">
                  <Text className="text-foreground font-semibold">
                    Pata tras. direita
                  </Text>
                  <Text className="text-foreground font-bold">
                    {lizardId.pataTrasDir} mm
                  </Text>
                </View>
              )}
              {lizardId.pataTrasEsq !== undefined && (
                <View className="flex-row justify-between bg-white rounded-2xl p-4">
                  <Text className="text-foreground font-semibold">
                    Pata tras. esquerda
                  </Text>
                  <Text className="text-foreground font-bold">
                    {lizardId.pataTrasEsq} mm
                  </Text>
                </View>
              )}
              {lizardId.crc !== undefined && (
                <View className="flex-row justify-between bg-white rounded-2xl p-4">
                  <Text className="text-foreground font-semibold">
                    Comprimento rostro-cloacal
                  </Text>
                  <Text className="text-foreground font-bold">
                    {lizardId.crc} mm
                  </Text>
                </View>
              )}

              {lizardId.comprimentoCauda !== undefined && (
                <View className="flex-row justify-between bg-white rounded-2xl p-4">
                  <Text className="text-foreground font-semibold">
                    Comprimento cauda
                  </Text>
                  <Text className="text-foreground font-bold">
                    {lizardId.comprimentoCauda} mm
                  </Text>
                </View>
              )}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}
