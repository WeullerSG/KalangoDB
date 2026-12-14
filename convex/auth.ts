import Google from "@auth/core/providers/google";
import { Password } from "@convex-dev/auth/providers/Password";
import { convexAuth } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import { Doc, Id } from "./_generated/dataModel";
import { MutationCtx } from "./_generated/server";

// Perfil do Google com o aviso de que ele confirmou o e-mail (email_verified).
// Só com essa confirmação o login com Google pode entrar numa conta que já
// existe com o mesmo e-mail.
const GoogleComEmailVerificado = Google({
  profile(perfil) {
    const dados = {
      id: perfil.sub as string,
      name: perfil.name as string | undefined,
      email: perfil.email as string | undefined,
      image: perfil.picture as string | undefined,
      emailVerified: perfil.email_verified === true,
    };
    return dados;
  },
});

// usuários com este e-mail, sem diferenciar maiúsculas (o cadastro com senha
// guarda o e-mail do jeito que foi digitado)
async function usuariosComEmail(ctx: MutationCtx, email: string) {
  const variantes = [...new Set([email, email.trim().toLowerCase()])];
  const encontrados = new Map<Id<"users">, Doc<"users">>();
  for (const variante of variantes) {
    const usuarios = await ctx.db
      .query("users")
      .withIndex("email", (q) => q.eq("email", variante))
      .collect();
    for (const u of usuarios) encontrados.set(u._id, u);
  }
  // o índice não ignora maiúsculas ("Fulano@Gmail.com" digitado no celular):
  // sem achar pelo índice, compara com todos (só no 1º login de cada conta)
  if (encontrados.size === 0) {
    const alvo = email.trim().toLowerCase();
    for (const u of await ctx.db.query("users").collect()) {
      if (u.email?.trim().toLowerCase() === alvo) encontrados.set(u._id, u);
    }
  }
  // a conta mais antiga primeiro
  return [...encontrados.values()].sort(
    (a, b) => a._creationTime - b._creationTime,
  );
}

const texto = (valor: unknown) =>
  typeof valor === "string" && valor.trim() ? valor.trim() : undefined;

type ArgsUsuario = {
  existingUserId: string | null;
  type: string;
  profile: Record<string, unknown>;
};

// Decide em qual usuário a pessoa entra (exportado para teste).
export async function criarOuVincularUsuario(
  ctx: MutationCtx,
  args: ArgsUsuario,
): Promise<Id<"users">> {
  const email = texto(args.profile.email);
  const name = texto(args.profile.name);
  const image = texto(args.profile.image);
  // e-mail confirmado pelo Google (o cadastro com senha não confirma)
  const verificado =
    args.type === "oauth" && args.profile.emailVerified === true;

  // completa nome e foto sem apagar o que já existe
  const completarPerfil = async (usuario: Doc<"users">) => {
    await ctx.db.patch(usuario._id, {
      ...(verificado && !usuario.emailVerificationTime
        ? { emailVerificationTime: Date.now() }
        : {}),
      ...(!usuario.name && name ? { name } : {}),
      ...(!usuario.image && image ? { image } : {}),
    });
  };

  // login com uma conta já vinculada (Google ou senha)
  if (args.existingUserId) {
    const usuario = await ctx.db.get(args.existingUserId as Id<"users">);
    if (usuario) await completarPerfil(usuario);
    return args.existingUserId as Id<"users">;
  }

  const existentes = email ? await usuariosComEmail(ctx, email) : [];
  if (existentes.length > 0) {
    if (verificado) {
      // primeiro login com Google de quem já tinha conta com senha:
      // o Google confirmou o e-mail, então entra na mesma conta
      await completarPerfil(existentes[0]);
      return existentes[0]._id;
    }
    // Cadastro com senha não confirma o e-mail: vincular deixaria qualquer
    // pessoa entrar na conta de outra só digitando o e-mail dela.
    throw new ConvexError(
      "Já existe uma conta com este e-mail. Entre com o Google ou com a sua senha.",
    );
  }

  return await ctx.db.insert("users", {
    email,
    name,
    image,
    ...(verificado ? { emailVerificationTime: Date.now() } : {}),
  });
}

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [Password, GoogleComEmailVerificado],
  callbacks: {
    createOrUpdateUser: (ctx, args) =>
      criarOuVincularUsuario(ctx as unknown as MutationCtx, args),
  },
});
