"use client";

import { useMemo, useRef, useState } from "react";

type Domaine = "hotellerie" | "restauration" | "tourisme";
type Emotion = "calme" | "agace" | "tres_enerve";
type Objectif = "excuse_solution" | "changement" | "remboursement";

type Issue =
  | "hot_proprete"
  | "hot_bruit"
  | "hot_checkin_retard"
  | "hot_surbooking"
  | "hot_facture"
  | "rest_attente"
  | "rest_plat"
  | "rest_allergie"
  | "rest_addition"
  | "tour_retard"
  | "tour_annulation"
  | "tour_info"
  | "tour_paiement"
  | "autre";

type Role = "user" | "assistant";
type ChatMsg = { role: Role; text: string; ts: number };

type Ctx = {
  domaine?: Domaine;
  issue?: Issue;
  emotion?: Emotion;
  objectif?: Objectif;
};

function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "fr-FR";
    u.rate = 1.02;
    window.speechSynthesis.speak(u);
  } catch {}
}

function parseDomain(text: string): Domaine | null {
  const t = text.toLowerCase();
  if (
    t.includes("hotel") ||
    t.includes("hôtel") ||
    t.includes("hotellerie") ||
    t.includes("chambre")
  ) {
    return "hotellerie";
  }
  if (
    t.includes("restauration") ||
    t.includes("restaurant") ||
    t.includes("plat") ||
    t.includes("serveur")
  ) {
    return "restauration";
  }
  if (
    t.includes("tourisme") ||
    t.includes("excursion") ||
    t.includes("guide") ||
    t.includes("activité") ||
    t.includes("activite")
  ) {
    return "tourisme";
  }
  return null;
}

function parseEmotion(text: string): Emotion | null {
  const t = text.toLowerCase();
  if (
    t.includes("très") ||
    t.includes("tres") ||
    t.includes("furieux") ||
    t.includes("énerv") ||
    t.includes("enerve")
  ) {
    return "tres_enerve";
  }
  if (
    t.includes("agace") ||
    t.includes("agacé") ||
    t.includes("stress") ||
    t.includes("press")
  ) {
    return "agace";
  }
  if (t.includes("calme") || t.includes("normal")) {
    return "calme";
  }
  return null;
}

function parseObjectif(text: string): Objectif | null {
  const t = text.toLowerCase();
  if (
    t.includes("rembours") ||
    t.includes("compens") ||
    t.includes("geste")
  ) {
    return "remboursement";
  }
  if (t.includes("changer") || t.includes("changement") || t.includes("autre")) {
    return "changement";
  }
  if (
    t.includes("excuse") ||
    t.includes("solution") ||
    t.includes("résoudre") ||
    t.includes("resoudre")
  ) {
    return "excuse_solution";
  }
  return null;
}

function issueOptions(d: Domaine) {
  if (d === "hotellerie") {
    return [
      ["hot_proprete", "Propreté / ménage"],
      ["hot_bruit", "Bruit / nuisance"],
      ["hot_checkin_retard", "Attente / check-in"],
      ["hot_surbooking", "Surbooking"],
      ["hot_facture", "Facture / paiement"],
      ["autre", "Autre"],
    ] as const;
  }

  if (d === "restauration") {
    return [
      ["rest_attente", "Attente / retard"],
      ["rest_plat", "Plat non conforme"],
      ["rest_allergie", "Allergie / intolérance"],
      ["rest_addition", "Addition / prix"],
      ["autre", "Autre"],
    ] as const;
  }

  return [
    ["tour_retard", "Retard / attente"],
    ["tour_annulation", "Annulation"],
    ["tour_info", "Info / orientation"],
    ["tour_paiement", "Paiement / remboursement"],
    ["autre", "Autre"],
  ] as const;
}

function inferDomainFromSituation(s: string): Domaine | null {
  const t = (s || "").toLowerCase();
  const score = { hotellerie: 0, restauration: 0, tourisme: 0 };

  const add = (d: Domaine, n: number) => {
    score[d] += n;
  };

  if (
    /(chambre|réception|reception|check-?in|check-?out|ménage|menage|hotel|hôtel|lit|clim)/.test(
      t
    )
  ) {
    add("hotellerie", 2);
  }

  if (
    /(plat|serveur|cuisine|commande|addition|restaurant|menu|allerg|intolér|intoler)/.test(
      t
    )
  ) {
    add("restauration", 2);
  }

  if (
    /(excursion|activité|activite|guide|visite|billet|transport|transfert|agence|réservation|reservation)/.test(
      t
    )
  ) {
    add("tourisme", 2);
  }

  const entries = Object.entries(score) as [Domaine, number][];
  entries.sort((a, b) => b[1] - a[1]);

  if (entries[0][1] === 0) return null;
  if (entries[0][1] === entries[1][1]) return null;

  return entries[0][0];
}

function inferIssueFromSituation(s: string, d: Domaine): Issue | null {
  const t = (s || "").toLowerCase();

  if (d === "hotellerie") {
    if (
      /(surbooking|complet|plus de chambre|surréservation|surreservation)/.test(
        t
      )
    ) {
      return "hot_surbooking";
    }
    if (/(sale|propret|ménage|menage|odeur|tache|punaises)/.test(t)) {
      return "hot_proprete";
    }
    if (/(bruit|bruyant|voisin|musique)/.test(t)) {
      return "hot_bruit";
    }
    if (/(attente|retard|check-?in|réception|reception)/.test(t)) {
      return "hot_checkin_retard";
    }
    if (/(facture|paiement|caution|erreur de prix)/.test(t)) {
      return "hot_facture";
    }
  }

  if (d === "restauration") {
    if (/(allerg|intolér|intoler|gluten|arachide|noix)/.test(t)) {
      return "rest_allergie";
    }
    if (/(attente|retard|trop long|pas servi)/.test(t)) {
      return "rest_attente";
    }
    if (/(pas bon|froid|mal cuit|trop cuit|erreur|pas ce que j)/.test(t)) {
      return "rest_plat";
    }
    if (/(addition|note|facture|prix)/.test(t)) {
      return "rest_addition";
    }
  }

  if (d === "tourisme") {
    if (/(annul|annulation|supprimé|supprime)/.test(t)) {
      return "tour_annulation";
    }
    if (/(retard|attente|late|pas arrivé|pas arrive|bus|chauffeur)/.test(t)) {
      return "tour_retard";
    }
    if (/(info|informations|où|comment|horaire|lieu|point de rendez)/.test(t)) {
      return "tour_info";
    }
    if (/(paiement|rembours|facture)/.test(t)) {
      return "tour_paiement";
    }
  }

  return null;
}

function parseIssue(text: string, d: Domaine): Issue | null {
  const t = text.toLowerCase();

  for (const [k, label] of issueOptions(d)) {
    if (t.includes(k) || t.includes(label.toLowerCase())) {
      return k as Issue;
    }
  }

  if (d === "hotellerie") {
    if (t.includes("propret") || t.includes("menage")) return "hot_proprete";
    if (t.includes("bruit")) return "hot_bruit";
    if (t.includes("check") || t.includes("attente")) return "hot_checkin_retard";
    if (t.includes("surbooking") || t.includes("complet")) return "hot_surbooking";
    if (t.includes("facture") || t.includes("paiement")) return "hot_facture";
  }

  if (d === "restauration") {
    if (t.includes("attente") || t.includes("retard")) return "rest_attente";
    if (
      t.includes("plat") ||
      t.includes("froid") ||
      t.includes("mal cuit")
    ) {
      return "rest_plat";
    }
    if (t.includes("allerg")) return "rest_allergie";
    if (t.includes("addition") || t.includes("prix")) return "rest_addition";
  }

  if (d === "tourisme") {
    if (t.includes("retard") || t.includes("attente")) return "tour_retard";
    if (t.includes("annul")) return "tour_annulation";
    if (t.includes("info") || t.includes("où") || t.includes("horaire")) {
      return "tour_info";
    }
    if (t.includes("paiement") || t.includes("rembours")) {
      return "tour_paiement";
    }
  }

  return null;
}

function nextQuestion(
  ctx: Ctx,
  situation: string
): {
  key: "domaine" | "issue" | "emotion" | "objectif";
  question: string;
} | null {
  if (!ctx.domaine) {
    const guess = inferDomainFromSituation(situation);
    if (guess) {
      return {
        key: "domaine",
        question: `Je pense que c’est plutôt **${guess}**. Tu confirmes ? (dis : hôtellerie / restauration / tourisme)`,
      };
    }

    return {
      key: "domaine",
      question:
        "On est dans quel domaine ? **hôtellerie**, **restauration** ou **tourisme** ?",
    };
  }

  if (!ctx.issue) {
    const opts = issueOptions(ctx.domaine)
      .map(([, label]) => `• ${label}`)
      .join("\n");

    const guessed = inferIssueFromSituation(situation, ctx.domaine);

    if (guessed) {
      return {
        key: "issue",
        question: `Je détecte : **${guessed}**. Tu confirmes ? (sinon choisis)\n${opts}`,
      };
    }

    return {
      key: "issue",
      question: `Quel type de problème ?\n${opts}`,
    };
  }

  if (!ctx.emotion) {
    return {
      key: "emotion",
      question: "Le client est plutôt **calme**, **agacé**, ou **très énervé** ?",
    };
  }

  if (!ctx.objectif) {
    return {
      key: "objectif",
      question:
        "Objectif : **excuse + solution**, **changement**, ou **remboursement** ?",
    };
  }

  return null;
}

function buildOutput(situation: string, ctx: Ctx) {
  const domaine = ctx.domaine ?? "hotellerie";
  const ctxLabel =
    domaine === "hotellerie"
      ? "Hôtellerie"
      : domaine === "restauration"
        ? "Restauration"
        : "Tourisme";

  const raw = (situation || "").trim();
  const emotion = ctx.emotion ?? "calme";
  const objectif = ctx.objectif ?? "excuse_solution";

  const tone =
    emotion === "tres_enerve"
      ? "Je comprends votre mécontentement."
      : emotion === "agace"
        ? "Je comprends, merci de me l’avoir signalé."
        : "Je comprends, merci.";

  const empathie = `Je suis désolé(e). ${tone}`;
  const action = "Je m’en occupe tout de suite.";

  const objectifPhrase =
    objectif === "remboursement"
      ? "Sur le remboursement/compensation, je vérifie ce que notre politique autorise et je reviens vers vous tout de suite."
      : objectif === "changement"
        ? "Je vous propose une alternative immédiate."
        : "Je vous propose une solution simple tout de suite.";

  const reformulation =
    raw.length > 0
      ? `**${ctxLabel}** — Situation : ${raw}\nContexte : ${ctx.issue ?? "à préciser"} • ${emotion} • ${objectif}`
      : `**${ctxLabel}** — Transcription vide. Réexplique en 1 phrase.`;

  let script = `${empathie} ${action} ${objectifPhrase} Dites-moi ce qui vous gêne le plus, et on règle ça maintenant.`;
  let questions: string[] = [
    "Qu’est-ce qui est le plus important pour vous maintenant ?",
    "Quelle solution vous conviendrait le mieux ?",
  ];

  switch (ctx.issue) {
    case "hot_proprete":
      script = `${empathie} ${action} ${objectifPhrase} Je peux vous proposer un changement de chambre immédiat ou un passage ménage en priorité. Qu’est-ce que vous préférez ?`;
      questions = [
        "Vous préférez changer de chambre maintenant ?",
        "Le souci concerne quelle zone (sdb, lit, sol) ?",
      ];
      break;

    case "hot_bruit":
      script = `${empathie} ${action} ${objectifPhrase} Je peux vous proposer une chambre plus calme si disponible, ou intervenir pour réduire la nuisance. Quelle option préférez-vous ?`;
      questions = [
        "À quel moment le bruit est le plus gênant ?",
        "Vous préférez un changement de chambre si possible ?",
      ];
      break;

    case "hot_checkin_retard":
      script = `${empathie} ${action} Je vérifie votre dossier et je vous donne une solution claire. ${objectifPhrase} Pouvez-vous me confirmer votre nom ou réservation ?`;
      questions = [
        "Nom / numéro de réservation ?",
        "Vous avez une contrainte horaire immédiate ?",
      ];
      break;

    case "hot_surbooking":
      script = `${empathie} ${action} Actuellement la chambre prévue n’est plus disponible. ${objectifPhrase} Je peux proposer une chambre équivalente/supérieure ici, ou un hôtel partenaire. Qu’est-ce que vous préférez ?`;
      questions = [
        "Nom / numéro de réservation ?",
        "Rester ici ou hôtel partenaire ?",
        "Contraintes (étage, lit, accessibilité) ?",
      ];
      break;

    case "hot_facture":
      script = `${empathie} ${action} Je vérifie la facture avec vous et je corrige si besoin. ${objectifPhrase} On regarde ensemble la ligne concernée ?`;
      questions = [
        "Quelle ligne/quel montant pose problème ?",
        "Avez-vous une preuve (email, reçu) ?",
      ];
      break;

    case "rest_attente":
      script = `${empathie} ${action} Je vérifie où en est votre commande et je vous donne un délai précis. Si vous le souhaitez, je peux proposer une alternative plus rapide.`;
      questions = [
        "Depuis combien de temps attendez-vous ?",
        "Vous préférez attendre ou changer pour une option rapide ?",
      ];
      break;

    case "rest_plat":
      script = `${empathie} ${action} ${objectifPhrase} Je peux refaire le plat immédiatement ou le remplacer. Qu’est-ce que vous préférez ?`;
      questions = [
        "Qu’est-ce qui ne va pas (cuisson, température, erreur) ?",
        "Refaire ou remplacer ?",
      ];
      break;

    case "rest_allergie":
      script = `Merci de me l’avoir signalé. ${action} Pour votre sécurité, je vérifie immédiatement les ingrédients et je préviens la cuisine. Je vous propose une alternative adaptée et on confirme ensemble avant de servir.`;
      questions = [
        "Quelle allergie/intolérance exactement ?",
        "Ingrédient à éviter absolument ?",
      ];
      break;

    case "rest_addition":
      script = `${empathie} ${action} Je vérifie l’addition avec vous et je corrige si besoin. Pouvez-vous me montrer la ligne concernée ?`;
      questions = [
        "Quelle ligne pose problème ?",
        "C’était quel plat/boisson ?",
        "On rectifie maintenant ?",
      ];
      break;

    case "tour_retard":
      script = `${empathie} ${action} Je vérifie immédiatement le statut (transport/guide/activité) et je vous confirme les prochaines étapes. Si besoin, je propose une alternative pour ne pas perdre la journée.`;
      questions = [
        "Numéro de réservation ?",
        "Où êtes-vous actuellement ?",
        "Contrainte horaire importante ?",
      ];
      break;

    case "tour_annulation":
      script = `${empathie} ${action} ${objectifPhrase} Je propose tout de suite une alternative disponible et je vous explique les options.`;
      questions = [
        "Numéro de réservation ?",
        "Vous préférez reprogrammer ou une alternative ?",
        "Date/heure souhaitée ?",
      ];
      break;

    case "tour_info":
      script = `${empathie} ${action} Je vous donne l’information exacte et je vous guide étape par étape.`;
      questions = [
        "Où êtes-vous ?",
        "De quel service s’agit-il ?",
        "Quelle heure / quel lieu ?",
      ];
      break;

    case "tour_paiement":
      script = `${empathie} ${action} Je vérifie le paiement et la politique de remboursement, puis je vous confirme une réponse claire.`;
      questions = [
        "Numéro de réservation ?",
        "Mode de paiement ?",
        "Montant / date ?",
      ];
      break;
  }

  if (emotion === "tres_enerve") {
    script = `Je comprends votre mécontentement. ${script}`;
  }

  return { reformulation, script, questions };
}

export default function Home() {
  const [autoVoice, setAutoVoice] = useState(true);
  const [recording, setRecording] = useState(false);
  const [loadingTranscription, setLoadingTranscription] = useState(false);

  const [situation, setSituation] = useState("");
  const [liveTranscript, setLiveTranscript] = useState("");
  const [ctx, setCtx] = useState<Ctx>({});

  const [chat, setChat] = useState<ChatMsg[]>([
    {
      role: "assistant",
      text: "🎙️ Décris la situation en vocal. Je vais transcrire ton audio puis te poser des questions jusqu’au script final.",
      ts: Date.now(),
    },
  ]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const out = useMemo(() => buildOutput(situation, ctx), [situation, ctx]);

  function addMsg(role: Role, text: string) {
    setChat((prev) => [...prev, { role, text, ts: Date.now() }]);
    if (role === "assistant" && autoVoice) {
      speak(text);
    }
  }

  async function transcribeAudio(blob: Blob): Promise<string> {
    const formData = new FormData();
    formData.append("file", new File([blob], "recording.webm", { type: blob.type || "audio/webm" }));

    const res = await fetch("/api/transcribe", {
      method: "POST",
      body: formData,
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data?.error || "Erreur de transcription.");
    }

    return data?.text || "";
  }

  function processUserText(userText: string) {
    const cleanText = (userText || "").trim();

    if (!cleanText) {
      addMsg("assistant", "Je n’ai rien entendu. Réessaie en parlant un peu plus fort 🙂");
      return;
    }

    addMsg("user", cleanText);

    if (!situation) {
      setSituation(cleanText);
      const q = nextQuestion(ctx, cleanText);
      if (q) addMsg("assistant", q.question);
      return;
    }

    if (!ctx.domaine) {
      const d = parseDomain(cleanText);

      if (!d) {
        addMsg("assistant", "Je n’ai pas compris le domaine. Dis : hôtellerie / restauration / tourisme.");
        return;
      }

      const newCtx = { ...ctx, domaine: d };
      const guessed = inferIssueFromSituation(situation, d);

      if (guessed) {
        setCtx({ ...newCtx, issue: guessed });
        addMsg("assistant", `OK. Je détecte : ${guessed}. Le client est calme/agacé/très énervé ?`);
      } else {
        setCtx(newCtx);
        const q = nextQuestion(newCtx, situation);
        if (q) addMsg("assistant", q.question);
      }

      return;
    }

    if (!ctx.issue) {
      const issue = parseIssue(cleanText, ctx.domaine);

      if (!issue) {
        addMsg("assistant", "Choisis un type de problème (ex : attente / plat / allergie / propreté / retard…).");
        return;
      }

      const newCtx = { ...ctx, issue };
      setCtx(newCtx);
      const q = nextQuestion(newCtx, situation);
      if (q) addMsg("assistant", q.question);
      return;
    }

    if (!ctx.emotion) {
      const em = parseEmotion(cleanText);

      if (!em) {
        addMsg("assistant", "Dis juste : calme / agacé / très énervé.");
        return;
      }

      const newCtx = { ...ctx, emotion: em };
      setCtx(newCtx);
      const q = nextQuestion(newCtx, situation);
      if (q) addMsg("assistant", q.question);
      return;
    }

    if (!ctx.objectif) {
      const obj = parseObjectif(cleanText);

      if (!obj) {
        addMsg("assistant", "Dis : excuse + solution / changement / remboursement.");
        return;
      }

      const newCtx = { ...ctx, objectif: obj };
      setCtx(newCtx);

      const final = buildOutput(situation, newCtx);
      addMsg("assistant", "✅ Merci. Voici la reformulation + le script final :");
      addMsg("assistant", final.reformulation);
      addMsg("assistant", final.script);
      return;
    }

    const final = buildOutput(situation, ctx);
    addMsg("assistant", final.reformulation);
    addMsg("assistant", final.script);
  }

  async function startRecording() {
    try {
      if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        addMsg("assistant", "Le micro n’est pas supporté sur ce navigateur.");
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
      setLiveTranscript("🎙️ Enregistrement en cours...");
    } catch {
      addMsg("assistant", "Impossible d’accéder au micro.");
    }
  }

  async function stopRecordingAndProcess() {
    const recorder = mediaRecorderRef.current;

    if (!recorder) return;

    setRecording(false);
    setLoadingTranscription(true);
    setLiveTranscript("Transcription en cours...");

    await new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
      try {
        recorder.stop();
      } catch {
        resolve();
      }
    });

    try {
      const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
      const text = await transcribeAudio(blob);

      setLiveTranscript(text || "Aucune transcription.");
      processUserText(text);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Erreur pendant la transcription.";
      addMsg("assistant", message);
      setLiveTranscript("");
    } finally {
      setLoadingTranscription(false);
      mediaRecorderRef.current = null;
      audioChunksRef.current = [];

      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
      }
    }
  }

  function resetAll() {
    setSituation("");
    setCtx({});
    setLiveTranscript("");
    setRecording(false);
    setLoadingTranscription(false);

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    mediaRecorderRef.current = null;
    audioChunksRef.current = [];

    setChat([
      {
        role: "assistant",
        text: "🎙️ Nouveau cas : décris la situation en vocal.",
        ts: Date.now(),
      },
    ]);
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-slate-950">
      <div className="pointer-events-none absolute inset-0 bg-[url('/bg.png')] bg-repeat opacity-25" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/30 via-slate-950/70 to-slate-950" />

      <div className="relative mx-auto max-w-5xl px-4 py-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white md:text-4xl">
              Assistant de communication
            </h1>
            <p className="mt-2 text-sm text-white/70">
              Projet de fin d&apos;étude - Master
            </p>
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 text-sm text-white/70">
              <input
                type="checkbox"
                checked={autoVoice}
                onChange={(e) => setAutoVoice(e.target.checked)}
              />
              Réponses en voix
            </label>

            <button
              onClick={resetAll}
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-white/80 hover:bg-white/10"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <section className="space-y-4 lg:col-span-2">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                {!recording ? (
                  <button
                    onClick={startRecording}
                    disabled={loadingTranscription}
                    className="rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-3 text-sm font-semibold text-slate-950 disabled:opacity-50"
                  >
                    🎙️ Parler
                  </button>
                ) : (
                  <button
                    onClick={stopRecordingAndProcess}
                    className="rounded-2xl bg-gradient-to-r from-rose-400 to-red-500 px-5 py-3 text-sm font-semibold text-slate-950"
                  >
                    ⏹️ Stop & Envoyer
                  </button>
                )}

                <button
                  onClick={() => speak(out.script)}
                  className="rounded-2xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-white/90 hover:bg-white/10"
                >
                  🔊 Lire le script actuel
                </button>
              </div>

              <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-white/60">
                  Transcription
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm text-white/85">
                  {loadingTranscription
                    ? "Transcription en cours..."
                    : liveTranscript || (recording ? "🎙️ Enregistrement..." : "Clique sur “Parler” puis parle.")}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-white/60">
                  Reformulation
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm text-white/85">
                  {out.reformulation}
                </p>
              </div>

              <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-white/60">
                  Script à dire
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm text-white/90">
                  {out.script}
                </p>

                <div className="mt-3 text-sm text-white/75">
                  <div className="font-semibold text-white/80">Questions à poser :</div>
                  <ul className="mt-1 space-y-1">
                    {out.questions.map((q, i) => (
                      <li key={i}>• {q}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </section>

          <aside className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                Conversation (transcrite)
              </h2>
            </div>

            <div className="mt-3 h-[640px] overflow-auto rounded-2xl border border-white/10 bg-black/20 p-3">
              <div className="space-y-3">
                {chat.map((m, i) => (
                  <div
                    key={i}
                    className={`rounded-2xl border px-3 py-2 text-sm ${
                      m.role === "user"
                        ? "ml-8 border-emerald-400/20 bg-emerald-400/15 text-white/90"
                        : "mr-8 border-white/10 bg-white/5 text-white/80"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="whitespace-pre-wrap">{m.text}</div>

                      {m.role === "assistant" && (
                        <button
                          onClick={() => speak(m.text)}
                          className="shrink-0 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-xs text-white/70 hover:bg-white/10"
                          title="Lire"
                        >
                          🔊
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}