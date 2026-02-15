import type { TopicPack } from "../types/content";

// =========================
// MATHS - FRACTIONS OF AN AMOUNT (4 levels)
// =========================
import mathsFractionsBeginner from "../content/maths_fractions_of_amount.json";
import mathsFractionsIntermediate from "../content/maths_fractions_of_amount_intermediate.json";
import mathsFractionsAdvanced from "../content/maths_fractions_of_amount_advanced.json";
import mathsFractionsLegendary from "../content/maths_fractions_of_amount_legendary.json";

// =========================
// MATHS - RATIO BASICS (4 levels)
// =========================
import mathsRatioBeginner from "../content/maths_ratio_basics.json";
import mathsRatioIntermediate from "../content/maths_ratio_basics_intermediate.json";
import mathsRatioAdvanced from "../content/maths_ratio_basics_advanced.json";
import mathsRatioLegendary from "../content/maths_ratio_basics_legendary.json";

// =========================
// MATHS - TWO-STEP WORD PROBLEMS (4 levels)
// =========================
import mathsWordBeginner from "../content/maths_two_step_word_problems.json";
import mathsWordIntermediate from "../content/maths_two_step_word_problems_intermediate.json";
import mathsWordAdvanced from "../content/maths_two_step_word_problems_advanced.json";
import mathsWordLegendary from "../content/maths_two_step_word_problems_legendary.json";

// =========================
// VR - SYNONYMS (4 levels)
// =========================
import vrSynonymsBeginner from "../content/vr_synonyms.json";
import vrSynonymsIntermediate from "../content/vr_synonyms_intermediate.json";
import vrSynonymsAdvanced from "../content/vr_synonyms_advanced.json";
import vrSynonymsLegendary from "../content/vr_synonyms_legendary.json";

// =========================
// VR - CLOZE (4 levels)
// =========================
import vrClozeBeginner from "../content/vr_cloze.json";
import vrClozeIntermediate from "../content/vr_cloze_intermediate.json";
import vrClozeAdvanced from "../content/vr_cloze_advanced.json";
import vrClozeLegendary from "../content/vr_cloze_legendary.json";

// =========================
// NVR - SEQUENCES (4 levels)
// =========================
import nvrSequencesBeginner from "../content/nvr_sequences.json";
import nvrSequencesIntermediate from "../content/nvr_sequences_intermediate.json";
import nvrSequencesAdvanced from "../content/nvr_sequences_advanced.json";
import nvrSequencesLegendary from "../content/nvr_sequences_legendary.json";

// =========================
// NVR - ROTATIONS & REFLECTIONS (4 levels)
// =========================
import nvrRotRefBeginner from "../content/nvr_rotations_reflections.json";
import nvrRotRefIntermediate from "../content/nvr_rotations_reflections_intermediate.json";
import nvrRotRefAdvanced from "../content/nvr_rotations_reflections_advanced.json";
import nvrRotRefLegendary from "../content/nvr_rotations_reflections_legendary.json";

// =========================
// ALL PACKS
// =========================
const ALL: TopicPack[] = [
  // Maths - Fractions of an Amount
  mathsFractionsBeginner as TopicPack,
  mathsFractionsIntermediate as TopicPack,
  mathsFractionsAdvanced as TopicPack,
  mathsFractionsLegendary as TopicPack,

  // Maths - Ratio Basics
  mathsRatioBeginner as TopicPack,
  mathsRatioIntermediate as TopicPack,
  mathsRatioAdvanced as TopicPack,
  mathsRatioLegendary as TopicPack,

  // Maths - Two-step Word Problems
  mathsWordBeginner as TopicPack,
  mathsWordIntermediate as TopicPack,
  mathsWordAdvanced as TopicPack,
  mathsWordLegendary as TopicPack,

  // VR - Synonyms
  vrSynonymsBeginner as TopicPack,
  vrSynonymsIntermediate as TopicPack,
  vrSynonymsAdvanced as TopicPack,
  vrSynonymsLegendary as TopicPack,

  // VR - Cloze
  vrClozeBeginner as TopicPack,
  vrClozeIntermediate as TopicPack,
  vrClozeAdvanced as TopicPack,
  vrClozeLegendary as TopicPack,

  // NVR - Sequences
  nvrSequencesBeginner as TopicPack,
  nvrSequencesIntermediate as TopicPack,
  nvrSequencesAdvanced as TopicPack,
  nvrSequencesLegendary as TopicPack,

  // NVR - Rotations & Reflections
  nvrRotRefBeginner as TopicPack,
  nvrRotRefIntermediate as TopicPack,
  nvrRotRefAdvanced as TopicPack,
  nvrRotRefLegendary as TopicPack
];

// =========================
// HELPERS
// =========================
export function listTopics() {
  const map = new Map<string, { subject: string; topicId: string; topicTitle: string }>();

  for (const p of ALL) {
    const key = `${p.subject}:${p.topicId}`;
    if (!map.has(key)) {
      map.set(key, { subject: p.subject, topicId: p.topicId, topicTitle: p.topicTitle });
    }
  }

  return Array.from(map.values());
}

export function getPack(subject: string, topicId: string, level: string): TopicPack | null {
  return ALL.find((p) => p.subject === subject && p.topicId === topicId && p.level === level) ?? null;
}