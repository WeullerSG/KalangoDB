import { useAction, useMutation } from "convex/react";
import * as ImagePicker from "expo-image-picker";
import { Id } from "../../convex/_generated/dataModel";

export type PastaUpload = "races" | "fotos" | "cantos";

// extensão a partir do tipo real do arquivo (o gravador do navegador muda o formato)
function extensao(contentType: string, padrao: string) {
  const tipo = contentType.split(";")[0].trim();
  const conhecidas: Record<string, string> = {
    "audio/webm": "webm",
    "audio/mp4": "m4a",
    "audio/mpeg": "mp3",
    "audio/ogg": "ogg",
    "audio/wav": "wav",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/heic": "heic",
    "video/mp4": "mp4",
    "video/quicktime": "mov",
  };
  return conhecidas[tipo] ?? padrao;
}

// Sobe um arquivo local (uri) pro R2 e devolve a key salva no Convex.
export async function uploadArquivo(
  arquivo: { uri: string; nome?: string | null; contentType?: string | null },
  pasta: PastaUpload,
  generateUploadUrl: ReturnType<typeof useAction>,
) {
  const fileResponse = await fetch(arquivo.uri);
  const blob = await fileResponse.blob();
  return uploadBlob(blob, arquivo, pasta, generateUploadUrl);
}

type GerarUrl = (args: {
  filename: string;
  contentType: string;
  pasta: PastaUpload;
}) => Promise<{ uploadUrl: string; key: string }>;

// Sobe um arquivo já lido (ex.: guardado na fila offline) pro R2.
export async function uploadBlob(
  blob: Blob,
  arquivo: { nome?: string | null; contentType?: string | null },
  pasta: PastaUpload,
  generateUploadUrl: GerarUrl,
) {
  const contentType =
    arquivo.contentType || blob.type || "application/octet-stream";
  const filename =
    arquivo.nome || `${pasta}-${Date.now()}.${extensao(contentType, "bin")}`;

  const { uploadUrl, key } = await generateUploadUrl({
    filename,
    contentType,
    pasta,
  });

  const uploadResponse = await fetch(uploadUrl, {
    method: "PUT",
    body: blob,
    headers: { "Content-Type": contentType },
  });
  if (!uploadResponse.ok) throw new Error("Falha no upload pro R2");

  return key as string;
}

export async function uploadVideoToRun(
  asset: ImagePicker.ImagePickerAsset,
  runId: Id<"runs">,
  generateUploadUrl: ReturnType<typeof useAction>,
  attachVideoToRun: ReturnType<typeof useMutation>,
) {
  const key = await uploadArquivo(
    {
      uri: asset.uri,
      nome: asset.fileName ?? `video-${Date.now()}.mp4`,
      contentType: asset.mimeType ?? "video/mp4",
    },
    "races",
    generateUploadUrl,
  );
  await attachVideoToRun({ id: runId, videoKey: key });
}
