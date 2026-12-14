import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { zodResolver } from "@hookform/resolvers/zod";
import * as Crypto from "expo-crypto";
import React, { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import * as z from "zod";

import { uploadArquivo } from "@/hooks/uploadVideo";
import {
  decimalString,
  formatDataBR,
  formatDataHoraBR,
  mascaraDataHora,
  mensagemDeErro,
  parseDataBR,
  parseDataHoraBR,
  toDisplay,
  toNumber,
  undefinedParaNull,
} from "@/lib/parse";
import {
  alterarPendente,
  filaDisponivel,
  type ArquivoGuardado,
  type RegistroLista,
} from "@/lib/offline/fila";
import { useDono } from "@/lib/offline/hooks";
import { conectado, semConexao, sincronizar } from "@/lib/offline/sincronizar";
import { useAction, useConvex, useMutation } from "convex/react";
import {
  Camera,
  MapPin,
  PawPrint,
  Ruler,
  Thermometer,
} from "lucide-react-native";
import { api } from "../../../../convex/_generated/api";
import { Doc, Id } from "../../../../convex/_generated/dataModel";
import {
  CampoMedidaJacare,
  campoVisivel,
  GRUPOS,
  grupoDe,
  MEDIDAS_JACARE,
  OPCOES,
  rotuloMedidaJacare,
  SEXOS,
  SUBSTRATOS,
} from "../../../../convex/model/especies";
import {
  capturaValida,
  LIMITES_CALANGO,
  solturaValida,
} from "../../../../convex/model/limits";
import { ArquivoPendente, CantoField, FotoField } from "./MediaFields";

type Opcao = { value: string; label: string };
const OUTRO = "outro";

// onde o calango foi pego (só lagartos); o valor salvo já é o texto que vai pro CSV
const microhabitatOptions: Opcao[] = [
  { value: "chão", label: "Chão" },
  { value: "parede", label: "Parede" },
  { value: "muro", label: "Muro" },
  { value: "árvore", label: "Árvore" },
  { value: "tronco caído", label: "Tronco caído" },
  { value: "rocha", label: "Rocha" },
  { value: "arbusto", label: "Arbusto" },
  { value: "folhiço", label: "Folhiço" },
  { value: "calçada", label: "Calçada" },
];

const substratoOptions: Opcao[] = SUBSTRATOS.map((s) => ({
  value: s,
  label: s,
}));

const comOutro = (options: Opcao[]) => [
  ...options,
  { value: OUTRO, label: "Outro" },
];

// valor salvo -> estado do formulário (select + texto livre)
function splitOutro(options: Opcao[], saved?: string) {
  if (!saved) return { select: "", outro: "" };
  if (options.some((o) => o.value === saved))
    return { select: saved, outro: "" };
  return { select: OUTRO, outro: saved };
}

// estado do formulário -> valor salvo
function joinOutro(select?: string, outro?: string) {
  if (!select) return undefined;
  if (select === OUTRO) return outro?.trim() || undefined;
  return select;
}

const opcoesDe = (lista: readonly string[]): Opcao[] =>
  lista.map((v) => ({ value: v, label: v }));

const exposicaoOptions: Opcao[] = [
  { value: "sol", label: "Sol" },
  { value: "sombra", label: "Sombra" },
];

const decimal = (campo: keyof typeof LIMITES_CALANGO) =>
  decimalString(LIMITES_CALANGO[campo]);
const texto = z.string().optional();

// medidas dos jacarés (cm), uma por item de MEDIDAS_JACARE
const medidasJacareSchema = Object.fromEntries(
  MEDIDAS_JACARE.map((m) => [m.campo, decimal(m.campo)]),
) as Record<CampoMedidaJacare, ReturnType<typeof decimal>>;

const registroSchema = z
  .object({
    grupo: z.string().min(1, "Escolha o grupo"),
    nome: z.string().trim().min(1, "O número de registro é obrigatório"),
    especie: texto,
    notedAt: z
      .string()
      .min(1, "Data é obrigatória")
      .superRefine((v, ctx) => {
        const ts = parseDataHoraBR(v);
        if (ts === undefined) {
          ctx.addIssue({
            code: "custom",
            message: "Use uma data válida no formato DD/MM/AAAA HH:MM",
          });
        } else if (!capturaValida(ts)) {
          ctx.addIssue({
            code: "custom",
            message: "A data não pode ser futura nem anterior a 1900",
          });
        }
      }),
    dataSoltura: z
      .string()
      .optional()
      .refine((v) => !v?.trim() || parseDataBR(v) !== undefined, {
        message: "Use uma data válida no formato DD/MM/AAAA",
      }),

    estadio: texto,
    sexo: texto,
    estadoGeral: texto,
    atividade: texto,
    comportamento: texto,
    presencaLua: texto,
    clima: texto,
    metodoAmostragem: texto,
    canto: texto,
    observacoes: texto,

    endereco: texto,
    cep: texto,
    lat: decimal("lat"),
    lng: decimal("lng"),
    altitude: decimal("altitude"),
    substrato: texto,
    substratoOutro: texto,
    distanciaSolo: decimal("distanciaSolo"),

    exposicaoSol: texto,
    microhabitat: texto,
    microhabitatOutro: texto,

    tb: decimal("tb"),
    tSubstrato: decimal("tSubstrato"),
    tAr: decimal("tAr"),

    ctMin: decimal("ctMin"),
    ctMax: decimal("ctMax"),
    tPref: decimal("tPref"),

    comprimentoTotal: decimal("comprimentoTotal"),
    comprimentoTibia: decimal("comprimentoTibia"),

    // jacarés
    numeroAntigo: texto,
    idEscama: texto,
    classeTamanho: texto,
    recaptura: texto,
    localCaptura: texto,
    localSoltura: texto,
    chip: texto,
    brinco: texto,
    tags: texto,
    peso: decimal("peso"),
    ...medidasJacareSchema,

    crc: decimal("crc"),
    larguraCorpo: decimal("larguraCorpo"),
    alturaCorpo: decimal("alturaCorpo"),
    comprimentoCauda: decimal("comprimentoCauda"),
    comprimentoCabeca: decimal("comprimentoCabeca"),
    alturaCabeca: decimal("alturaCabeca"),
    larguraCabeca: decimal("larguraCabeca"),
    pataDiantDir: decimal("pataDiantDir"),
    pataDiantEsq: decimal("pataDiantEsq"),
    pataTrasDir: decimal("pataTrasDir"),
    pataTrasEsq: decimal("pataTrasEsq"),
  })
  .refine((d) => d.microhabitat !== OUTRO || !!d.microhabitatOutro?.trim(), {
    message: "Descreva onde foi pego",
    path: ["microhabitatOutro"],
  })
  .refine((d) => d.substrato !== OUTRO || !!d.substratoOutro?.trim(), {
    message: "Descreva o substrato",
    path: ["substratoOutro"],
  })
  .refine(
    (d) => {
      const captura = parseDataHoraBR(d.notedAt);
      const soltura = parseDataBR(d.dataSoltura);
      if (captura === undefined || soltura === undefined) return true;
      return solturaValida(soltura, captura);
    },
    {
      message: "A soltura não pode ser antes da captura",
      path: ["dataSoltura"],
    },
  )
  .refine(
    (d) => {
      const min = toNumber(d.ctMin);
      const max = toNumber(d.ctMax);
      return min === undefined || max === undefined || min <= max;
    },
    { message: "CTMax não pode ser menor que Tc mín", path: ["ctMax"] },
  );

type RegistroFormData = z.infer<typeof registroSchema>;
type CampoForm = keyof RegistroFormData;
type Tab = "geral" | "local" | "temp" | "morfo" | "midia";

// "microhabitatOutro" segue a visibilidade de "microhabitat"
const campoBase = (campo: string) => campo.replace(/Outro$/, "");

interface AddLizards {
  // registro do servidor, ou ainda só no aparelho (notes.pendente)
  notes?: RegistroLista;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onClose?: () => void;
}

function getDefaultValues(notes?: Doc<"observations">): RegistroFormData {
  const microhabitat = splitOutro(microhabitatOptions, notes?.microhabitat);
  const substrato = splitOutro(substratoOptions, notes?.substrato);
  return {
    // registro novo começa sem grupo; os antigos eram todos de lagartos
    grupo: notes ? grupoDe(notes) : "",
    nome: notes?.nome ?? "",
    especie: notes?.especie ?? "",
    notedAt: formatDataHoraBR(notes ? notes.notedAt : Date.now()),
    dataSoltura: formatDataBR(notes?.dataSoltura),

    estadio: notes?.estadio ?? "",
    sexo: notes?.sexo ?? "",
    estadoGeral: notes?.estadoGeral ?? "",
    atividade: notes?.atividade ?? "",
    comportamento: notes?.comportamento ?? "",
    presencaLua: notes?.presencaLua ?? "",
    clima: notes?.clima ?? "",
    metodoAmostragem: notes?.metodoAmostragem ?? "",
    canto: notes?.canto ?? "",
    observacoes: notes?.observacoes ?? "",

    endereco: notes?.endereco ?? "",
    cep: notes?.cep ?? "",
    lat: toDisplay(notes?.lat),
    lng: toDisplay(notes?.lng),
    altitude: toDisplay(notes?.altitude),
    substrato: substrato.select,
    substratoOutro: substrato.outro,
    distanciaSolo: toDisplay(notes?.distanciaSolo),

    exposicaoSol: notes?.exposicaoSol ?? "",
    microhabitat: microhabitat.select,
    microhabitatOutro: microhabitat.outro,

    tb: toDisplay(notes?.tb),
    tSubstrato: toDisplay(notes?.tSubstrato),
    tAr: toDisplay(notes?.tAr),
    ctMin: toDisplay(notes?.ctMin),
    ctMax: toDisplay(notes?.ctMax),
    tPref: toDisplay(notes?.tPref),

    comprimentoTotal: toDisplay(notes?.comprimentoTotal),
    comprimentoTibia: toDisplay(notes?.comprimentoTibia),

    numeroAntigo: notes?.numeroAntigo ?? "",
    idEscama: notes?.idEscama ?? "",
    classeTamanho: notes?.classeTamanho ?? "",
    recaptura: notes?.recaptura ?? "",
    localCaptura: notes?.localCaptura ?? "",
    localSoltura: notes?.localSoltura ?? "",
    chip: notes?.chip ?? "",
    brinco: notes?.brinco ?? "",
    tags: notes?.tags ?? "",
    peso: toDisplay(notes?.peso),
    ...(Object.fromEntries(
      MEDIDAS_JACARE.map((m) => [m.campo, toDisplay(notes?.[m.campo])]),
    ) as Record<CampoMedidaJacare, string>),

    crc: toDisplay(notes?.crc),
    larguraCorpo: toDisplay(notes?.larguraCorpo),
    alturaCorpo: toDisplay(notes?.alturaCorpo),
    comprimentoCauda: toDisplay(notes?.comprimentoCauda),
    comprimentoCabeca: toDisplay(notes?.comprimentoCabeca),
    alturaCabeca: toDisplay(notes?.alturaCabeca),
    larguraCabeca: toDisplay(notes?.larguraCabeca),
    pataDiantDir: toDisplay(notes?.pataDiantDir),
    pataDiantEsq: toDisplay(notes?.pataDiantEsq),
    pataTrasDir: toDisplay(notes?.pataTrasDir),
    pataTrasEsq: toDisplay(notes?.pataTrasEsq),
  };
}

const TAB_FIELDS: Record<Exclude<Tab, "midia">, readonly CampoForm[]> = {
  geral: [
    "grupo",
    "nome",
    "especie",
    "notedAt",
    "dataSoltura",
    "estadio",
    "sexo",
    "estadoGeral",
    "atividade",
    "comportamento",
    "presencaLua",
    "clima",
    "metodoAmostragem",
    "exposicaoSol",
    "microhabitat",
    "microhabitatOutro",
    "canto",
    "numeroAntigo",
    "idEscama",
    "classeTamanho",
    "recaptura",
    "chip",
    "brinco",
    "tags",
    "observacoes",
  ],
  local: [
    "endereco",
    "cep",
    "lat",
    "lng",
    "altitude",
    "substrato",
    "substratoOutro",
    "distanciaSolo",
    "localCaptura",
    "localSoltura",
  ],
  temp: ["tAr", "tSubstrato", "tb", "ctMin", "ctMax", "tPref"],
  morfo: [
    "comprimentoTotal",
    "comprimentoCauda",
    "comprimentoTibia",
    "comprimentoCabeca",
    "larguraCabeca",
    "peso",
    ...MEDIDAS_JACARE.map((m) => m.campo),
    "crc",
    "larguraCorpo",
    "alturaCorpo",
    "alturaCabeca",
    "pataDiantDir",
    "pataDiantEsq",
    "pataTrasDir",
    "pataTrasEsq",
  ],
};

const TODOS_OS_CAMPOS = Object.values(TAB_FIELDS).flat();

export default function LizardForm({
  notes,
  open: externalOpen,
  onOpenChange: externalOnOpenChange,
  onClose,
}: AddLizards) {
  const [tab, setTab] = useState<Tab>("geral");
  // altura fixa: a janela não muda de tamanho ao trocar de aba,
  // e no celular o formulário usa quase a tela toda
  const { height: alturaTela, width: larguraTela } = useWindowDimensions();
  const alturaDialogo = Math.min(alturaTela * 0.9, 760);
  // largura fixa também: sem isso a janela encolhe em abas com pouco conteúdo
  const larguraDialogo = Math.min(larguraTela - 24, 520);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [internalOpen, setInternalOpen] = useState(false);

  // foto e canto escolhidos, enviados depois de salvar o registro
  const [fotoPendente, setFotoPendente] = useState<ArquivoPendente | null>(
    null,
  );
  const [cantoPendente, setCantoPendente] = useState<ArquivoPendente | null>(
    null,
  );
  // registro já criado cujo upload falhou: tentar de novo não cria outro
  const [createdId, setCreatedId] = useState<Id<"observations"> | null>(null);

  const isControlled = externalOpen !== undefined;
  const open = isControlled ? externalOpen : internalOpen;
  const setOpen = isControlled
    ? (value: boolean) => externalOnOpenChange?.(value)
    : setInternalOpen;

  const createObservation = useMutation(api.observations.create);
  const updateObservation = useMutation(api.observations.update);
  const attachMedia = useMutation(api.observations.attachMediaToObservation);
  const generateUploadUrl = useAction(api.runs.generateUploadUrl);
  const convex = useConvex();
  const dono = useDono();

  const form = useForm<RegistroFormData>({
    resolver: zodResolver(registroSchema),
    defaultValues: getDefaultValues(notes),
  });

  const [dados, setDados] = useState<{
    endereco?: string;
    altitude?: number | null;
    lat?: number;
    precisao?: number; // metros (raio de erro informado pelo GPS)
  }>({});
  const [isLocating, setIsLocating] = useState(false);
  const [locError, setLocError] = useState("");

  // ao abrir, parte sempre dos dados atuais (notes?._id: não apaga o que está
  // sendo digitado quando a lista atualiza com o formulário aberto)
  useEffect(() => {
    if (!open) return;
    form.reset(getDefaultValues(notes));
    setTab("geral");
    setError("");
    setDados({});
    setLocError("");
    setFotoPendente(null);
    setCantoPendente(null);
    setCreatedId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, notes?._id]);

  const grupo = form.watch("grupo");
  const microhabitatSelecionado = form.watch("microhabitat");
  const substratoSelecionado = form.watch("substrato");
  const visivel = (campo: string) => campoVisivel(campoBase(campo), grupo);
  const ehJacare = grupo === "jacares";

  // trocar de grupo limpa o que não vale para o novo grupo,
  // para não salvar nem validar campo escondido
  const trocarGrupo = (novo: string) => {
    form.setValue("grupo", novo, { shouldValidate: true });
    for (const campo of TODOS_OS_CAMPOS) {
      if (!campoVisivel(campoBase(campo), novo)) {
        form.setValue(campo, "");
        form.clearErrors(campo);
      }
    }
    if (!campoVisivel("cantoGravado", novo)) setCantoPendente(null);
  };

  const countErrors = (fields: readonly string[]) =>
    fields.filter((f) => (form.formState.errors as Record<string, unknown>)[f])
      .length;

  const handleClose = () => {
    setOpen(false);
    onClose?.();
  };

  const handleSubmit = async (values: RegistroFormData) => {
    setIsSubmitting(true);
    setError("");

    // campo que não vale para o grupo não é salvo (e é apagado ao editar)
    const se = <T,>(campo: string, valor: T) =>
      visivel(campo) ? valor : undefined;
    const textoLimpo = (v?: string) => v?.trim() || undefined;

    try {
      const dadosRegistro = {
        grupo: values.grupo,
        nome: values.nome,
        especie: textoLimpo(values.especie),
        notedAt: parseDataHoraBR(values.notedAt)!,
        dataSoltura: se("dataSoltura", parseDataBR(values.dataSoltura)),

        estadio: values.estadio || undefined,
        sexo: values.sexo || undefined,
        estadoGeral: values.estadoGeral || undefined,
        atividade: values.atividade || undefined,
        comportamento: values.comportamento || undefined,
        presencaLua: values.presencaLua || undefined,
        clima: values.clima || undefined,
        metodoAmostragem: values.metodoAmostragem || undefined,
        canto: se("canto", textoLimpo(values.canto)),
        observacoes: textoLimpo(values.observacoes),

        endereco: textoLimpo(values.endereco),
        cep: textoLimpo(values.cep),
        lat: toNumber(values.lat),
        lng: toNumber(values.lng),
        altitude: toNumber(values.altitude),
        substrato: joinOutro(values.substrato, values.substratoOutro),
        distanciaSolo: toNumber(values.distanciaSolo),

        exposicaoSol: se("exposicaoSol", values.exposicaoSol || undefined),
        microhabitat: se(
          "microhabitat",
          joinOutro(values.microhabitat, values.microhabitatOutro),
        ),

        tAr: toNumber(values.tAr),
        tSubstrato: toNumber(values.tSubstrato),
        tb: se("tb", toNumber(values.tb)),
        ctMin: se("ctMin", toNumber(values.ctMin)),
        ctMax: se("ctMax", toNumber(values.ctMax)),
        tPref: se("tPref", toNumber(values.tPref)),

        comprimentoTotal: se(
          "comprimentoTotal",
          toNumber(values.comprimentoTotal),
        ),
        comprimentoCauda: se(
          "comprimentoCauda",
          toNumber(values.comprimentoCauda),
        ),
        comprimentoTibia: se(
          "comprimentoTibia",
          toNumber(values.comprimentoTibia),
        ),
        comprimentoCabeca: se(
          "comprimentoCabeca",
          toNumber(values.comprimentoCabeca),
        ),
        larguraCabeca: se("larguraCabeca", toNumber(values.larguraCabeca)),

        // jacarés
        numeroAntigo: se("numeroAntigo", textoLimpo(values.numeroAntigo)),
        idEscama: se("idEscama", textoLimpo(values.idEscama)),
        classeTamanho: se("classeTamanho", textoLimpo(values.classeTamanho)),
        recaptura: se("recaptura", values.recaptura || undefined),
        localCaptura: se("localCaptura", textoLimpo(values.localCaptura)),
        localSoltura: se("localSoltura", textoLimpo(values.localSoltura)),
        chip: se("chip", textoLimpo(values.chip)),
        brinco: se("brinco", textoLimpo(values.brinco)),
        tags: se("tags", textoLimpo(values.tags)),
        peso: se("peso", toNumber(values.peso)),
        ...(Object.fromEntries(
          MEDIDAS_JACARE.map((m) => [
            m.campo,
            se(m.campo, toNumber(values[m.campo])),
          ]),
        ) as Record<CampoMedidaJacare, number | undefined>),

        crc: se("crc", toNumber(values.crc)),
        larguraCorpo: se("larguraCorpo", toNumber(values.larguraCorpo)),
        alturaCorpo: se("alturaCorpo", toNumber(values.alturaCorpo)),
        alturaCabeca: se("alturaCabeca", toNumber(values.alturaCabeca)),
        pataDiantDir: se("pataDiantDir", toNumber(values.pataDiantDir)),
        pataDiantEsq: se("pataDiantEsq", toNumber(values.pataDiantEsq)),
        pataTrasDir: se("pataTrasDir", toNumber(values.pataTrasDir)),
        pataTrasEsq: se("pataTrasEsq", toNumber(values.pataTrasEsq)),
      };

      const pendente = notes?.pendente;
      // registro já enviado editado sem internet: a alteração vai para a fila
      const edicaoOffline =
        !!notes &&
        !pendente &&
        filaDisponivel() &&
        !!dono &&
        semConexao(convex);
      // novo registro (no navegador), um que ainda está no aparelho, ou
      // edição sem internet: vai para a fila e é enviado quando houver conexão
      if ((!notes && filaDisponivel() && dono) || pendente || edicaoOffline) {
        const guardar = async (
          arquivo: ArquivoPendente | null,
        ): Promise<ArquivoGuardado | undefined> =>
          arquivo
            ? {
                id: Crypto.randomUUID(),
                blob: await (await fetch(arquivo.uri)).blob(),
                nome: arquivo.nome,
                contentType: arquivo.contentType,
              }
            : undefined;
        const foto = await guardar(fotoPendente);
        const canto = visivel("cantoGravado")
          ? await guardar(cantoPendente)
          : undefined;
        const uuid =
          pendente?.uuid ??
          (edicaoOffline ? `edicao:${notes!._id}` : Crypto.randomUUID());
        const salvo = await alterarPendente(uuid, (atual) => {
          if (pendente && !atual) return null;
          const base =
            atual ??
            (edicaoOffline
              ? {
                  uuid,
                  dono: dono!,
                  criadoEm: Date.now(),
                  versao: 0,
                  idServidor: notes!._id,
                  versaoEnviada: 0,
                  edicao: true,
                }
              : { uuid, dono: dono!, criadoEm: Date.now(), versao: 0 });
          return {
            ...base,
            dados: dadosRegistro,
            versao: base.versao + 1,
            foto: foto ?? atual?.foto,
            canto: visivel("cantoGravado")
              ? (canto ?? atual?.canto)
              : undefined,
          };
        });
        if (!salvo) {
          throw new Error(
            "Este registro acabou de ser enviado. Abra-o de novo na lista para editar.",
          );
        }
        if (dono && conectado(convex)) {
          sincronizar(convex, dono).catch(console.error);
        }
        handleClose();
        return;
      }

      let id = notes?._id ?? createdId;
      if (id) {
        await updateObservation({ id, ...undefinedParaNull(dadosRegistro) });
      } else {
        id = await createObservation({
          clientId: Crypto.randomUUID(),
          ...dadosRegistro,
        });
        setCreatedId(id);
      }

      const uploads: [ArquivoPendente | null, "foto" | "canto"][] = [
        [fotoPendente, "foto"],
        [visivel("cantoGravado") ? cantoPendente : null, "canto"],
      ];
      for (const [arquivo, tipo] of uploads) {
        if (!arquivo) continue;
        try {
          const key = await uploadArquivo(
            arquivo,
            tipo === "foto" ? "fotos" : "cantos",
            generateUploadUrl,
          );
          await attachMedia({ id, tipo, key });
          if (tipo === "foto") setFotoPendente(null);
          else setCantoPendente(null);
        } catch (err) {
          setTab("midia");
          throw new Error(
            `O registro foi salvo, mas ${tipo === "foto" ? "a foto" : "o canto"} não foi enviado (${mensagemDeErro(err)}). Tente de novo.`,
          );
        }
      }

      handleClose();
    } catch (err) {
      setError(mensagemDeErro(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  async function handlePegarLocalizacaoWeb() {
    setIsLocating(true);
    setLocError("");

    try {
      if (!navigator.geolocation) {
        throw new Error("Geolocalização não suportada pelo navegador.");
      }

      const position = await new Promise<GeolocationPosition>(
        (resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            // sem internet o GPS acha os satélites sozinho: a 1ª leitura
            // pode passar de 10 s, principalmente na mata
            timeout: 30000,
            // leitura dos últimos 2 min serve (capturas seguidas no mesmo ponto)
            maximumAge: 120000,
          });
        },
      ).catch((err: GeolocationPositionError) => {
        const mensagens: Record<number, string> = {
          1: "permissão de localização negada; libere nas configurações do navegador",
          2: "GPS sem sinal; tente em um lugar mais aberto",
          3: "o GPS demorou mais de 30 s; tente de novo em um lugar mais aberto",
        };
        throw new Error(mensagens[err?.code] ?? err?.message ?? "erro no GPS");
      });

      const lat = position.coords.latitude;
      const lng = position.coords.longitude;
      // nem todo aparelho informa altitude (computador quase nunca)
      const altitude =
        position.coords.altitude === null
          ? null
          : Math.round(position.coords.altitude);

      // reverse geocoding gratuito (Nominatim) pra puxar endereço/cep a partir do lat/lng
      let endereco: string | undefined;
      let cep: string | undefined;
      try {
        // sem internet (ou sinal fraco) não segura o GPS: fica só lat/lng
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
          typeof AbortSignal.timeout === "function"
            ? { signal: AbortSignal.timeout(6000) }
            : undefined,
        );
        const geo = await res.json();
        endereco = geo?.display_name;
        cep = geo?.address?.postcode;
      } catch (geoErr) {
        console.warn("Reverse geocoding falhou:", geoErr);
      }

      setDados({
        lat,
        endereco,
        altitude,
        precisao: Math.round(position.coords.accuracy),
      });
      form.setValue("lat", toDisplay(lat));
      form.setValue("lng", toDisplay(lng));
      if (altitude !== null) form.setValue("altitude", toDisplay(altitude));
      if (endereco) form.setValue("endereco", endereco);
      if (cep) form.setValue("cep", cep);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erro desconhecido";
      setLocError(
        `Não foi possível obter a localização (${message}). Preencha manualmente.`,
      );
      console.error(err);
    } finally {
      setIsLocating(false);
    }
  }

  const handleSubmitWithTabSwitch = form.handleSubmit(
    handleSubmit,
    (errors) => {
      const comErro = (
        Object.keys(TAB_FIELDS) as (keyof typeof TAB_FIELDS)[]
      ).find((t) => TAB_FIELDS[t].some((f) => errors[f]));
      if (comErro) setTab(comErro);
    },
  );

  const tabs: {
    id: Tab;
    label: string;
    icon: React.ReactNode;
    errors: number;
  }[] = [
    {
      id: "geral",
      label: "Geral",
      icon: <PawPrint size={16} />,
      errors: countErrors(TAB_FIELDS.geral),
    },
    {
      id: "local",
      label: "Local",
      icon: <MapPin size={16} />,
      errors: countErrors(TAB_FIELDS.local),
    },
    {
      id: "temp",
      label: "Temp.",
      icon: <Thermometer size={16} />,
      errors: countErrors(TAB_FIELDS.temp),
    },
    {
      id: "morfo",
      label: "Medidas",
      icon: <Ruler size={16} />,
      errors: countErrors(TAB_FIELDS.morfo),
    },
    {
      id: "midia",
      label: "Mídia",
      icon: <Camera size={16} />,
      errors: 0,
    },
  ];

  const erroDe = (name: CampoForm) =>
    (form.formState.errors as Record<string, { message?: string }>)[name]
      ?.message;

  const MensagemErro = ({ name }: { name: CampoForm }) =>
    erroDe(name) ? (
      <Text className="text-sm text-red-600">{erroDe(name)}</Text>
    ) : null;

  const renderDecimalField = (name: CampoForm, label: string, unit?: string) =>
    visivel(name) ? (
      <View className="w-[47%]" key={name}>
        <Controller
          control={form.control}
          name={name}
          render={({ field }) => (
            <View className="gap-1">
              <Label nativeID={name} className="min-h-10 leading-tight">
                {label} {unit ? `(${unit})` : ""}
              </Label>
              <Input
                aria-labelledby={name}
                // teclado decimal do iPhone não tem "-", necessário em coordenadas e altitude
                inputMode={
                  name === "lat" || name === "lng" || name === "altitude"
                    ? "text"
                    : "decimal"
                }
                placeholder="0,0"
                value={field.value ?? ""}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                editable={!isSubmitting}
              />
              <MensagemErro name={name} />
            </View>
          )}
        />
      </View>
    ) : null;

  const renderTextField = (
    name: CampoForm,
    label: string,
    placeholder?: string,
    multiline?: boolean,
  ) =>
    visivel(name) ? (
      <Controller
        key={name}
        control={form.control}
        name={name}
        render={({ field }) => (
          <View className="space-y-1">
            <Label nativeID={name}>{label}</Label>
            <Input
              aria-labelledby={name}
              placeholder={placeholder}
              multiline={multiline}
              numberOfLines={multiline ? 3 : undefined}
              className={multiline ? "h-20 py-2" : undefined}
              value={field.value ?? ""}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              editable={!isSubmitting}
            />
            <MensagemErro name={name} />
          </View>
        )}
      />
    ) : null;

  const renderSelectField = (
    name: CampoForm,
    label: string,
    options: Opcao[],
    placeholder = "Selecione",
    onChange?: (valor: string) => void,
  ) =>
    visivel(name) ? (
      <Controller
        key={name}
        control={form.control}
        name={name}
        render={({ field }) => (
          <View className="space-y-1">
            <Label>{label}</Label>
            <Select
              value={options.find((o) => o.value === field.value)}
              onValueChange={(option) =>
                onChange
                  ? onChange(option?.value ?? "")
                  : field.onChange(option?.value ?? "")
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder={placeholder} />
              </SelectTrigger>
              <SelectContent>
                {options.map((o) => (
                  <SelectItem key={o.value} label={o.label} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <MensagemErro name={name} />
          </View>
        )}
      />
    ) : null;

  const renderDataField = (
    name: "notedAt" | "dataSoltura",
    label: string,
    placeholder: string,
    maxLength: number,
  ) =>
    visivel(name) ? (
      <Controller
        control={form.control}
        name={name}
        render={({ field }) => (
          <View className="space-y-1">
            <Label nativeID={name}>{label}</Label>
            <Input
              aria-labelledby={name}
              placeholder={placeholder}
              inputMode="numeric"
              maxLength={maxLength}
              value={field.value ?? ""}
              onChangeText={(t) => field.onChange(mascaraDataHora(t))}
              onBlur={field.onBlur}
              editable={!isSubmitting}
            />
            <MensagemErro name={name} />
          </View>
        )}
      />
    ) : null;

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!isSubmitting) setOpen(value);
      }}
    >
      <DialogContent
        className="sm:max-w-[520px] gap-3 p-4 sm:p-6"
        style={{ height: alturaDialogo, width: larguraDialogo }}
      >
        <DialogHeader>
          <DialogTitle>
            {notes ? "Editar registro" : "Novo registro"}
          </DialogTitle>
          {/* no celular, o espaço vai para o formulário */}
          <DialogDescription className="hidden sm:flex">
            {notes
              ? "Atualize os dados dessa observação"
              : "Cadastre uma nova observação de campo"}
          </DialogDescription>
        </DialogHeader>

        {/* 5 abas numa linha só: ícone em cima, nome curto embaixo */}
        <View className="flex-row rounded-lg bg-muted p-1">
          {tabs.map((t) => (
            <Pressable
              key={t.id}
              onPress={() => setTab(t.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === t.id }}
              className={`relative flex-1 items-center gap-1 rounded-md py-2 ${
                tab === t.id ? "bg-background shadow-sm" : ""
              }`}
            >
              {t.icon}
              <Text
                numberOfLines={1}
                className={`text-[11px] ${
                  tab === t.id
                    ? "text-foreground font-semibold"
                    : "text-muted-foreground"
                }`}
              >
                {t.label}
              </Text>
              {t.errors > 0 && (
                <View className="absolute top-0.5 right-1 bg-red-600 rounded-full h-4 w-4 items-center justify-center">
                  <Text className="text-white text-[9px] font-bold">
                    {t.errors}
                  </Text>
                </View>
              )}
            </Pressable>
          ))}
        </View>

        <ScrollView
          className="flex-1 -mx-1 px-1"
          contentContainerClassName="py-2 gap-4"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {error ? (
            <View className="bg-red-50 p-2 rounded">
              <Text className="text-sm text-red-600">{error}</Text>
            </View>
          ) : null}

          {tab === "geral" && (
            <View className="gap-4">
              {renderSelectField(
                "grupo",
                "Grupo",
                [...GRUPOS],
                "Escolha o grupo",
                trocarGrupo,
              )}
              {renderTextField(
                "nome",
                ehJacare ? "Numeração nova" : "Número de registro / coleta",
                ehJacare ? "Ex.: RJ925" : "Ex.: 0123 ou Priscilla",
              )}
              {renderTextField(
                "especie",
                "Espécie",
                "Ex.: Tropidurus torquatus",
              )}
              {renderDataField(
                "notedAt",
                "Data e hora",
                "DD/MM/AAAA HH:MM",
                16,
              )}

              <View className="flex flex-row gap-3">
                <View className="flex-1">
                  {renderSelectField(
                    "estadio",
                    "Estádio",
                    opcoesDe(OPCOES.estadio),
                  )}
                </View>
                <View className="flex-1">
                  {renderSelectField("sexo", "Sexo", [...SEXOS])}
                </View>
              </View>

              {renderSelectField(
                "estadoGeral",
                "Estado geral",
                opcoesDe(OPCOES.estadoGeral),
              )}
              {renderSelectField(
                "atividade",
                "Atividade",
                opcoesDe(OPCOES.atividade),
              )}
              {renderSelectField(
                "comportamento",
                "Comportamento na manipulação",
                opcoesDe(OPCOES.comportamento),
              )}

              <View className="flex flex-row gap-3">
                <View className="flex-1">
                  {renderSelectField(
                    "presencaLua",
                    "Presença da lua",
                    opcoesDe(OPCOES.presencaLua),
                  )}
                </View>
                <View className="flex-1">
                  {renderSelectField("clima", "Clima", opcoesDe(OPCOES.clima))}
                </View>
              </View>

              {renderSelectField(
                "metodoAmostragem",
                "Método de amostragem",
                opcoesDe(OPCOES.metodoAmostragem),
              )}

              {renderTextField("canto", "Canto", "Descreva o canto")}

              {/* campos que já existiam para os calangos */}
              {renderDataField(
                "dataSoltura",
                "Data de soltura",
                "DD/MM/AAAA",
                10,
              )}
              {renderSelectField(
                "exposicaoSol",
                "Exposição ao sol",
                exposicaoOptions,
              )}
              {renderSelectField(
                "microhabitat",
                "Onde foi pego (microhabitat)",
                comOutro(microhabitatOptions),
                "Chão, parede, árvore...",
              )}
              {microhabitatSelecionado === OUTRO &&
                renderTextField(
                  "microhabitatOutro",
                  "Qual local?",
                  "Ex.: poste, cerca, telhado",
                )}

              {/* jacarés: identificação do animal */}
              {renderTextField(
                "numeroAntigo",
                "Número (planilha)",
                "Ex.: CAPT006",
              )}
              {renderTextField(
                "idEscama",
                "Marcação por escamas (ID)",
                "Ex.: D24dS256",
              )}
              {renderTextField(
                "classeTamanho",
                "Classe de tamanho",
                "I, II, III ou IV",
              )}
              {renderSelectField("recaptura", "Recaptura", [
                { value: "Sim", label: "Sim" },
                { value: "Não", label: "Não" },
              ])}
              <View className="flex flex-row gap-3">
                <View className="flex-1">
                  {renderTextField("chip", "Chip")}
                </View>
                <View className="flex-1">
                  {renderTextField("brinco", "Brinco")}
                </View>
              </View>
              {renderTextField("tags", "Tags")}

              {renderTextField(
                "observacoes",
                "Observações",
                "Anotações livres",
                true,
              )}
            </View>
          )}

          {tab === "local" && (
            <View className="gap-4">
              <Button
                variant="outline"
                onPress={handlePegarLocalizacaoWeb}
                disabled={isLocating}
                className="flex flex-row items-center gap-2 self-start"
              >
                <MapPin size={16} />
                <Text>
                  {isLocating
                    ? "Localizando (até 30 s)..."
                    : "Usar minha localização atual"}
                </Text>
              </Button>

              {dados.lat !== undefined && !isLocating && !locError && (
                <View className="bg-green-50 px-3 py-2 rounded-md">
                  <Text className="text-sm text-green-700">
                    📍 Localização capturada
                    {dados.endereco ? `: ${dados.endereco}` : ""}
                  </Text>
                  {dados.precisao !== undefined ? (
                    <Text
                      className={`text-sm ${
                        dados.precisao > 50
                          ? "text-amber-600"
                          : "text-green-700"
                      }`}
                    >
                      Precisão: ± {dados.precisao} m
                      {dados.precisao > 50
                        ? " (sinal fraco: se puder, tente de novo em um lugar mais aberto)"
                        : ""}
                    </Text>
                  ) : null}
                  {dados.altitude === null ? (
                    <Text className="text-sm text-amber-600">
                      Este aparelho não informou a altitude. Preencha
                      manualmente.
                    </Text>
                  ) : null}
                </View>
              )}

              {locError ? (
                <Text className="text-sm text-amber-600">{locError}</Text>
              ) : null}

              {renderTextField(
                "endereco",
                "Localidade",
                "Avenida Amazonas, 1720, Umuarama, Uberlândia MG",
              )}
              {renderTextField("cep", "CEP", "38405-302")}

              <View className="flex flex-row flex-wrap gap-3">
                {renderDecimalField("lat", "Latitude")}
                {renderDecimalField("lng", "Longitude")}
                {renderDecimalField("altitude", "Altitude", "m")}
                {renderDecimalField("distanciaSolo", "Distância do solo", "cm")}
              </View>

              {renderTextField(
                "localCaptura",
                "Local de captura (site)",
                "Ex.: LGJPA",
              )}
              {renderTextField(
                "localSoltura",
                "Local de soltura",
                "Ex.: LGJPA",
              )}

              {renderSelectField(
                "substrato",
                "Substrato",
                comOutro(substratoOptions),
              )}
              {substratoSelecionado === OUTRO &&
                renderTextField("substratoOutro", "Qual substrato?")}
            </View>
          )}

          {tab === "temp" && (
            <View className="flex flex-row flex-wrap gap-3">
              {renderDecimalField("tAr", "T ar a 1 m", "°C")}
              {renderDecimalField("tSubstrato", "T substrato", "°C")}
              {renderDecimalField("tb", "Tb (basal)", "°C")}
              {renderDecimalField("ctMin", "Tc mín", "°C")}
              {renderDecimalField("ctMax", "CTMax", "°C")}
              {renderDecimalField("tPref", "T preferencial", "°C")}
            </View>
          )}

          {tab === "morfo" && (
            <View className="flex flex-row flex-wrap gap-3">
              {ehJacare ? (
                <>
                  {/* jacarés: medidas da planilha do Instituto Jacaré, em cm */}
                  {MEDIDAS_JACARE.map((m) =>
                    renderDecimalField(m.campo, rotuloMedidaJacare(m), "cm"),
                  )}
                  {renderDecimalField("peso", "Peso", "kg")}
                </>
              ) : (
                <>
                  {renderDecimalField(
                    "comprimentoTotal",
                    "Comprimento total",
                    "mm",
                  )}
                  {renderDecimalField(
                    "comprimentoCauda",
                    "Comprimento cauda",
                    "mm",
                  )}
                  {renderDecimalField(
                    "comprimentoTibia",
                    "Comprimento tíbia",
                    "mm",
                  )}
                  {renderDecimalField(
                    "comprimentoCabeca",
                    "Comprimento cabeça",
                    "mm",
                  )}
                  {renderDecimalField("larguraCabeca", "Largura cabeça", "mm")}
                  {renderDecimalField("crc", "CRC", "mm")}
                  {renderDecimalField("larguraCorpo", "Largura do corpo", "mm")}
                  {renderDecimalField("alturaCorpo", "Altura do corpo", "mm")}
                  {renderDecimalField("alturaCabeca", "Altura cabeça", "mm")}
                  {renderDecimalField(
                    "pataDiantDir",
                    "Pata diant. direita",
                    "mm",
                  )}
                  {renderDecimalField(
                    "pataDiantEsq",
                    "Pata diant. esquerda",
                    "mm",
                  )}
                  {renderDecimalField(
                    "pataTrasDir",
                    "Pata tras. direita",
                    "mm",
                  )}
                  {renderDecimalField(
                    "pataTrasEsq",
                    "Pata tras. esquerda",
                    "mm",
                  )}
                </>
              )}
            </View>
          )}

          {tab === "midia" && (
            <View className="gap-6">
              <FotoField
                fotoUrl={notes?.fotoUrl}
                pendente={fotoPendente}
                onChange={setFotoPendente}
                disabled={isSubmitting}
              />
              {visivel("cantoGravado") ? (
                <CantoField
                  cantoUrl={notes?.cantoUrl}
                  pendente={cantoPendente}
                  onChange={setCantoPendente}
                  disabled={isSubmitting}
                />
              ) : null}
            </View>
          )}
        </ScrollView>

        <DialogFooter className="flex-row gap-2">
          <Button
            variant="outline"
            onPress={handleClose}
            disabled={isSubmitting}
            className="flex-1 sm:flex-none"
          >
            <Text>Cancelar</Text>
          </Button>
          <Button
            disabled={isSubmitting}
            onPress={handleSubmitWithTabSwitch}
            className="flex-1 sm:flex-none bg-[#9acd32]"
            variant={"secondary"}
          >
            <Text>
              {isSubmitting
                ? "Salvando..."
                : notes
                  ? "Atualizar registro"
                  : "Criar registro"}
            </Text>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
