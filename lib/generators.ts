import type {
  IdeaCategory,
  ScriptDraft,
  ThumbnailConcept,
  TitleOption
} from "@/lib/types";
import { clampVideoDuration } from "@/lib/duration";

const titleAngles = [
  "The Untold Story of",
  "How",
  "Why",
  "The Rise and Fall of",
  "What Really Happened to",
  "The Decision That Changed",
  "Inside",
  "The Hidden Cost of",
  "The Moment That Broke",
  "How Money Changed",
  "The Football Story Nobody Explains",
  "Why Fans Still Talk About",
  "The Truth Behind",
  "The Era That Defined",
  "How One Season Changed",
  "The Transfer That Changed",
  "Why This Football Giant Lost Control",
  "The Business Behind",
  "The Tactical Shift Behind",
  "The Legacy of"
];

const bodyBeatsByCategory: Record<IdeaCategory, string[]> = {
  "Club Stories": [
    "Open with the club at its peak so the audience understands what was at stake.",
    "Explain the ownership, recruitment, and identity choices that shaped the club's direction.",
    "Show the turning point where results, finances, or culture started to move against them.",
    "Connect the story to modern football and explain what the club became after the storm."
  ],
  "Player Stories": [
    "Start with the player's defining image: the goal, transfer, injury, or moment fans remember.",
    "Trace the early development and the qualities that made the player stand out.",
    "Break down the peak years with specific football reasons, not just reputation.",
    "Explain the decline, reinvention, or legacy with empathy and evidence."
  ],
  "Football Business": [
    "Set up the financial question in plain language: who paid, who benefited, and what changed.",
    "Explain the commercial mechanics behind the headline story.",
    "Show how the decisions affected players, fans, transfers, and trophies.",
    "Close with the long-term consequence for football's balance of power."
  ],
  Tactics: [
    "Open with a match or sequence that makes the tactical idea visible.",
    "Explain the system in simple terms: structure, roles, and trade-offs.",
    "Show why opponents struggled or adapted.",
    "Connect the tactic to the wider era and its influence on modern football."
  ],
  "Historical Moments": [
    "Begin at the final whistle or decisive scene, then rewind to the context.",
    "Explain the buildup: form, pressure, politics, injuries, or expectations.",
    "Walk through the key moments with rising tension.",
    "Explain why the moment still matters beyond the result."
  ],
  Transfers: [
    "Open with the announcement, rejection, or medical that made the move memorable.",
    "Explain the motivations of player, selling club, buying club, and agent.",
    "Break down the sporting and financial logic behind the deal.",
    "Judge the transfer by consequence, not just fee or hype."
  ],
  Controversies: [
    "Start with the incident and the immediate reaction.",
    "Separate verified facts from speculation.",
    "Explain the incentives, politics, and football context around the dispute.",
    "Close with what changed and what remained unresolved."
  ]
};

export function generateScriptDraft(
  topic: string,
  category: IdeaCategory,
  angle: string,
  targetDurationMinutes: number,
  researchNotes = "",
  researchSources: string[] = []
): ScriptDraft {
  const beats = bodyBeatsByCategory[category];
  const durationMinutes = clampVideoDuration(targetDurationMinutes);
  const researchBeat = buildResearchBeat(researchNotes, researchSources);
  const bodyBeats = researchBeat ? [...beats, researchBeat] : beats;

  return {
    hook: `Imagine being a football fan watching ${topic} unfold in real time. It did not feel like a simple football story. It felt like the moment the sport itself was changing.`,
    introduction: `In this video, we go beyond the scoreline to explain ${topic}. The focus is not only what happened, but why it happened, who had power, and what the story reveals about modern football. ${angle}`,
    body: bodyBeats.map((beat, index) => {
      const timestamp = Math.round(((index + 1) * durationMinutes * 60) / (bodyBeats.length + 2));
      return `${formatTimestamp(timestamp)} - ${beat}`;
    }),
    conclusion: `The story of ${topic} matters because football history is rarely just about one match, one transfer, or one person. It is about decisions, pressure, timing, and consequences that keep shaping the game long after the headlines fade.`,
    targetDurationMinutes: durationMinutes,
    createdAt: new Date().toISOString()
  };
}

export function generateTitleOptions(topic: string): TitleOption[] {
  const cleanTopic = topic.trim();

  return titleAngles.map((angle, index) => {
    const title = buildTitle(angle, cleanTopic, index);
    return {
      id: `title-${Date.now()}-${index}`,
      title,
      rationale: getRationale(index),
      score: 92 - Math.floor(index * 1.2),
      selected: false
    };
  });
}

export function generateThumbnailConcepts(
  topic: string,
  category: IdeaCategory
): ThumbnailConcept[] {
  const shortTopic = compressTopic(topic);
  const categoryTone = {
    "Club Stories": "split-era club imagery with trophy shine fading into uncertainty",
    "Player Stories": "close player emotion, one peak image contrasted with one fall image",
    "Football Business": "money, contracts, ownership silhouettes, and club colors",
    Tactics: "pitch-board arrows, player zones, and one highlighted tactical mismatch",
    "Historical Moments": "final-whistle emotion with one iconic match detail",
    Transfers: "shirt reveal, suitcase, transfer fee graphic, and rival club tension",
    Controversies: "press conference tension, headline fragments, and divided fan reaction"
  } satisfies Record<IdeaCategory, string>;

  return [
    {
      id: `thumb-${Date.now()}-1`,
      concept: `Before and after frame for ${shortTopic}`,
      visualDirection: `Left side shows the height of the story, right side shows the consequence. Use ${categoryTone[category]}.`,
      emotionalAngle: "Curiosity plus consequence",
      textOptions: ["WHAT CHANGED?", "THE REAL STORY", "HOW IT HAPPENED"],
      saved: true
    },
    {
      id: `thumb-${Date.now()}-2`,
      concept: `Single decisive face or symbol with a bold negative-space headline`,
      visualDirection: `Use one dominant subject, a clean background, and a subtle football pitch texture behind the subject.`,
      emotionalAngle: "Tension and authority",
      textOptions: ["THE TURNING POINT", "NO WAY BACK", "THE COST"],
      saved: true
    },
    {
      id: `thumb-${Date.now()}-3`,
      concept: `Timeline shock frame for ${shortTopic}`,
      visualDirection: `Use three visual beats in a left-to-right sequence: rise, crisis, aftermath. Keep text under three words.`,
      emotionalAngle: "Momentum and escalation",
      textOptions: ["FROM GLORY", "TO CHAOS", "THE COLLAPSE"],
      saved: true
    }
  ];
}

function buildTitle(angle: string, topic: string, index: number) {
  if (angle === "How") {
    return `How ${topic.replace(/^How\s+/i, "").replace(/^Why\s+/i, "")}`;
  }

  if (angle === "Why") {
    return `Why ${topic.replace(/^Why\s+/i, "").replace(/^How\s+/i, "")}`;
  }

  if (index % 4 === 0) {
    return `${angle} ${topic}`;
  }

  if (index % 4 === 1) {
    return `${angle} ${topic} Forever`;
  }

  if (index % 4 === 2) {
    return `${angle} ${topic} Changed Football`;
  }

  return `${angle} ${topic} Really Means`;
}

function getRationale(index: number) {
  const rationales = [
    "Strong curiosity frame with clear football consequence.",
    "Uses a timeline promise without overstating the facts.",
    "Signals an explanatory story instead of a gossip angle.",
    "Works well for fans who know the headline but not the full context."
  ];

  return rationales[index % rationales.length];
}

function compressTopic(topic: string) {
  return topic
    .replace(/^How\s+/i, "")
    .replace(/^Why\s+/i, "")
    .replace(/^The Story of\s+/i, "")
    .replace(/^What Happened to\s+/i, "")
    .slice(0, 42);
}

function formatTimestamp(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = String(seconds % 60).padStart(2, "0");
  return `${minutes}:${remainingSeconds}`;
}

function buildResearchBeat(researchNotes: string, researchSources: string[]) {
  const notes = researchNotes.trim();
  const sources = researchSources.slice(0, 3).join("; ");

  if (!notes && !sources) {
    return "";
  }

  if (notes && sources) {
    return `Use the research file to ground the story: ${notes} Source checks to mention or verify: ${sources}.`;
  }

  if (notes) {
    return `Use the research file to ground the story: ${notes}`;
  }

  return `Use these source checks to support the claims before recording: ${sources}.`;
}
