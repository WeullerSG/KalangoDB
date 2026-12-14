import { formatDataBR } from "@/lib/parse";
import { ChevronRight, CloudUpload, TriangleAlert } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { type RegistroLista } from "@/lib/offline/fila";
import {
  grupoDe,
  labelGrupo,
  labelSexo,
} from "../../../../convex/model/especies";

const avatarColors = ["#e8a33d", "#7a8f6e", "#c47a5a", "#5a7a8f", "#8f5a7a"];

function getAvatarColor(id: string) {
  const hash = id.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return avatarColors[hash % avatarColors.length];
}

function getInitials(nome: string) {
  return nome.slice(0, 2).toUpperCase();
}

interface ItemProps {
  lizard: RegistroLista;
  onPress?: () => void;
}

function LizardListItem({ lizard, onPress }: ItemProps) {
  const subtitle = [
    labelGrupo(grupoDe(lizard)),
    lizard.especie,
    labelSexo(lizard.sexo),
  ]
    .filter(Boolean)
    .join(" · ");

  const infoLine = [
    lizard.tAr !== undefined ? `${lizard.tAr}°C ar` : null,
    formatDataBR(lizard.notedAt),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center bg-white rounded-2xl p-3 gap-3"
    >
      <View
        className="w-12 h-12 rounded-full items-center justify-center"
        style={{ backgroundColor: getAvatarColor(lizard._id) }}
      >
        <Text className="text-white font-bold text-sm">
          {getInitials(lizard.nome)}
        </Text>
      </View>

      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <Text className="text-base font-bold text-foreground">
            {lizard.nome}
          </Text>
        </View>
        {subtitle ? (
          <Text className="text-sm text-[#8a9a6e]">{subtitle}</Text>
        ) : null}
        {infoLine ? (
          <Text className="text-xs text-muted-foreground mt-0.5">
            {infoLine}
          </Text>
        ) : null}
        {lizard.pendente ? (
          <View className="flex-row items-center gap-1 mt-0.5">
            {lizard.pendente.erro ? (
              <TriangleAlert size={12} color="#b91c1c" />
            ) : (
              <CloudUpload size={12} color="#9a6b12" />
            )}
            <Text
              className={`text-xs flex-1 ${
                lizard.pendente.erro ? "text-red-700" : "text-[#9a6b12]"
              }`}
              numberOfLines={2}
            >
              {lizard.pendente.erro
                ? `Não enviado: ${lizard.pendente.erro}`
                : lizard.pendente.edicao
                  ? "Alteração aguardando envio"
                  : "Aguardando envio"}
            </Text>
          </View>
        ) : null}
      </View>

      <ChevronRight size={20} color="#9ca3af" />
    </Pressable>
  );
}

interface CardProps {
  lizards: RegistroLista[];
  onItemPress?: (lizard: RegistroLista) => void;
}

export default function LizardsCard({ lizards, onItemPress }: CardProps) {
  return (
    <View className="gap-3">
      {lizards.map((lizard) => (
        <LizardListItem
          key={lizard._id}
          lizard={lizard}
          onPress={() => {
            onItemPress?.(lizard);
          }}
        />
      ))}
    </View>
  );
}
