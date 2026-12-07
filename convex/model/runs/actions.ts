import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { action } from "../../_generated/server";

export function getR2Client() {
  return new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  });
}

export const generateUploadUrl = action({
  args: {
    filename: v.string(),
    contentType: v.string(),
    // vídeo de corrida, foto principal ou canto gravado
    pasta: v.optional(
      v.union(v.literal("races"), v.literal("fotos"), v.literal("cantos")),
    ),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError("Não autenticado");

    // só letras, números, ".", "_" e "-": "#", "?" e acentos quebram a URL
    const filename = args.filename
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\w.-]+/g, "-")
      .slice(-80);
    const key = `${args.pasta ?? "races"}/${Date.now()}-${filename}`;

    const command = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: key,
      ContentType: args.contentType,
    });
    const uploadUrl = await getSignedUrl(getR2Client(), command, {
      expiresIn: 3600,
    });
    return { uploadUrl, key };
  },
});
