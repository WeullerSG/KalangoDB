import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import * as ImagePicker from "expo-image-picker";
import * as Linking from "expo-linking";
import { Camera, ImageIcon, Mic, Square, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { Image, Text, View } from "react-native";

export type ArquivoPendente = {
  uri: string;
  nome?: string | null;
  contentType?: string | null;
};

// ---------- foto principal

export function FotoField({
  fotoUrl,
  pendente,
  onChange,
  disabled,
}: {
  fotoUrl?: string;
  pendente: ArquivoPendente | null;
  onChange: (foto: ArquivoPendente | null) => void;
  disabled?: boolean;
}) {
  const [erro, setErro] = useState("");

  // no navegador do celular a câmera só abre direto de um toque
  const escolher = async (origem: "camera" | "galeria") => {
    setErro("");
    try {
      const opcoes: ImagePicker.ImagePickerOptions = {
        mediaTypes: ["images"],
        quality: 0.8,
      };
      const result =
        origem === "camera"
          ? await ImagePicker.launchCameraAsync(opcoes)
          : await ImagePicker.launchImageLibraryAsync(opcoes);
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        onChange({
          uri: asset.uri,
          nome: asset.fileName,
          contentType: asset.mimeType,
        });
      }
    } catch (err) {
      setErro(
        `Não foi possível abrir a ${origem === "camera" ? "câmera" : "galeria"}.`,
      );
      console.error(err);
    }
  };

  const preview = pendente?.uri ?? fotoUrl;

  return (
    <View className="gap-2">
      <Label>Foto principal</Label>
      {preview ? (
        <Image
          source={{ uri: preview }}
          className="w-full h-48 rounded-lg bg-muted"
          resizeMode="cover"
        />
      ) : null}
      {pendente ? (
        <Text className="text-sm text-gray-500">
          Nova foto selecionada: sobe ao salvar
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button
          variant="outline"
          onPress={() => escolher("camera")}
          disabled={disabled}
          className="flex-row gap-2"
        >
          <Camera size={16} />
          <Text>Tirar foto</Text>
        </Button>
        <Button
          variant="outline"
          onPress={() => escolher("galeria")}
          disabled={disabled}
          className="flex-row gap-2"
        >
          <ImageIcon size={16} />
          <Text>Galeria</Text>
        </Button>
        {pendente ? (
          <Button
            variant="ghost"
            onPress={() => onChange(null)}
            disabled={disabled}
          >
            <Text>Descartar</Text>
          </Button>
        ) : null}
      </View>
      {erro ? <Text className="text-sm text-red-600">{erro}</Text> : null}
    </View>
  );
}

// ---------- canto gravado (anfíbios)

function formatarDuracao(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function CantoField({
  cantoUrl,
  pendente,
  onChange,
  disabled,
}: {
  cantoUrl?: string;
  pendente: ArquivoPendente | null;
  onChange: (canto: ArquivoPendente | null) => void;
  disabled?: boolean;
}) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const estado = useAudioRecorderState(recorder, 250);
  const [erro, setErro] = useState("");
  const [duracao, setDuracao] = useState(0);

  const gravar = async () => {
    setErro("");
    try {
      const permissao = await AudioModule.requestRecordingPermissionsAsync();
      if (!permissao.granted) {
        setErro("Permita o uso do microfone para gravar o canto.");
        return;
      }
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (err) {
      // navegador sem HTTPS ou sem microfone cai aqui
      setErro("Não foi possível gravar neste aparelho/navegador.");
      console.error(err);
    }
  };

  const parar = async () => {
    try {
      const ms = estado.durationMillis;
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      if (recorder.uri) {
        setDuracao(ms);
        // nome e tipo saem do arquivo gravado (WebM no Chrome, MP4 no Safari)
        onChange({ uri: recorder.uri });
      }
    } catch (err) {
      setErro("A gravação falhou. Tente de novo.");
      console.error(err);
    }
  };

  return (
    <View className="gap-2">
      <Label>Canto gravado</Label>

      {cantoUrl && !pendente ? (
        <Button
          variant="outline"
          onPress={() => Linking.openURL(cantoUrl)}
          className="self-start"
        >
          <Text>Ouvir canto salvo</Text>
        </Button>
      ) : null}

      {estado.isRecording ? (
        <View className="flex-row items-center gap-3">
          <Button
            variant="destructive"
            onPress={parar}
            className="flex-row gap-2"
          >
            <Square size={16} color="white" />
            <Text className="text-white">Parar</Text>
          </Button>
          <Text className="text-sm text-red-600">
            Gravando {formatarDuracao(estado.durationMillis)}
          </Text>
        </View>
      ) : (
        <View className="flex-row flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onPress={gravar}
            disabled={disabled}
            className="flex-row gap-2"
          >
            <Mic size={16} />
            <Text>{pendente || cantoUrl ? "Gravar de novo" : "Gravar canto"}</Text>
          </Button>
          {pendente ? (
            <>
              <Text className="text-sm text-gray-500">
                Gravação de {formatarDuracao(duracao)}: sobe ao salvar
              </Text>
              <Button
                variant="ghost"
                onPress={() => onChange(null)}
                disabled={disabled}
              >
                <Trash2 size={16} />
              </Button>
            </>
          ) : null}
        </View>
      )}

      {erro ? <Text className="text-sm text-red-600">{erro}</Text> : null}
    </View>
  );
}
