"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import {
  Search,
  UserCheck,
  Copy,
  Check,
  CheckCircle2,
  Trash2,
  MapPin,
  Calendar,
  Briefcase,
  Users,
  User,
  FilePlus2,
  Loader2,
  FileText,
  AlertTriangle,
  X,
  SlidersHorizontal,
  ChevronDown,
  Layers,
  Sparkles,
  Mic,
  MicOff,
  Star,
  HeartHandshake,
  Printer,
  StickyNote,
  CheckSquare,
  Square,
  Lock,
} from "lucide-react";
import { ProcessingStatus } from "@/types/voter";
import { VoterWithSource } from "@/app/page";
import { AreaWorkspace } from "@/lib/voterStorage";
import MiniPrintModal from "@/components/MiniPrintModal";

interface VoterSearchDashboardProps {
  voters: VoterWithSource[];
  loadedFiles: string[];
  status: ProcessingStatus;
  activeFileLabel: string;
  areas?: AreaWorkspace[];
  activeAreaId?: string;
  isViewer?: boolean;
  viewerPreviewLimit?: number;
  canInteractCards?: boolean;
  canUploadAndCreateArea?: boolean;
  canRenameArea?: boolean;
  canDelete?: boolean;
  onSelectArea?: (id: string) => void;
  onAddArea?: () => void;
  onRenameArea?: (id: string, newName: string) => void;
  onDeleteArea?: (id: string) => void;
  onAddMoreFiles: (files: File[]) => void;
  onRemoveFile: (fileName: string) => void;
  onRemoveVoter: (uid: string) => void;
  onToggleStar: (uid: string) => void;
  onToggleSerialGiven: (uid: string) => void;
  onClear: () => void;
}

type RelationType =
  | "আপন ভাই / বোন"
  | "সম্ভাব্য বোন / ভাই"
  | "সম্ভাব্য ভাই / বোন"
  | "মা"
  | "বাবা"
  | "স্বামী / স্ত্রী"
  | "সন্তান";

interface FamilyMemberRelation {
  voter: VoterWithSource;
  relation: RelationType;
}

const ITEMS_PER_PAGE = 20;
const DEFAULT_VIEWER_LIMIT = 5;
const SEARCH_DEBOUNCE_MS = 180;
const CARD_NOTES_STORAGE_KEY = "voter_extract_card_notes_v1";

function toAsciiDigits(input: string): string {
  const bnDigits: Record<string, string> = {
    "০": "0",
    "১": "1",
    "২": "2",
    "৩": "3",
    "৪": "4",
    "৫": "5",
    "৬": "6",
    "৭": "7",
    "৮": "8",
    "৯": "9",
  };
  return input.replace(/[০-৯]/g, (d) => bnDigits[d] || d);
}

function normalizeBanglaText(input: string): string {
  if (!input || input === "-" || input === "অস্পষ্ট") return "";
  let s = input.toLowerCase().trim();

  s = s
    .replace(/মোছাঃ|মোছা\.|মোছাম্মৎ|মোসাম্মৎ/g, "মোছা")
    .replace(/মোহাম্মদ|মোহাম্মাদ|মোহাঃ|মোঃ|মো\./g, "মো")
    .replace(/আব্দুল|আবদুল|আঃ/g, "আবদুল")
    .replace(/আব্দুর|আবদুর/g, "আবদুর")
    .replace(/আব্দুস|আবদুস/g, "আবদুস")
    .replace(/আলহাজ্ব|আলহাজ|হাজী|মৃত/g, "");

  s = s.replace(/[।,.\-:ঃ()\[\]{}"'ঁ=]/g, " ");

  s = s
    .replace(/ী/g, "ি")
    .replace(/ঈ/g, "ই")
    .replace(/ূ/g, "ু")
    .replace(/ঊ/g, "উ")
    .replace(/[শষ]/g, "স")
    .replace(/য/g, "জ")
    .replace(/ণ/g, "ন")
    .replace(/[ড়ঢ়]/g, "র")
    .replace(/ং/g, "ঙ")
    .replace(/ৎ/g, "ত")
    .replace(/ক্ষ/g, "খ")
    .replace(/জ্ঞ/g, "গ")
    .replace(/্য/g, "")
    .replace(/্ব/g, "")
    .replace(/্/g, "");

  s = toAsciiDigits(s);

  return s.replace(/\s+/g, " ").trim();
}

function getCorePersonName(name: string): string {
  const norm = normalizeBanglaText(name);
  if (!norm) return "";
  return norm
    .replace(/^(মোছা|মো|মিস|মিসেস|শ্রী|শ্রীমতি)\s+/g, "")
    .replace(
      /\s+(বিবি|বেগম|খাতুন|আক্তার|আকতার|নেছা|বেওয়া|প্রাং|সরকার|ফকির|আকন্দ|মন্ডল|মোল্লা|সেখ|শেখ|মিয়া|সাকিদার|জায়দার|দপ্তরী|খা|খাঁ|শাহ|সা|মজদু)$/g,
      ""
    )
    .trim();
}

function extractBirthYear(dob: string): number | null {
  if (!dob) return null;
  const eng = toAsciiDigits(dob);
  const match = eng.match(/(19\d{2}|20\d{2})/);
  return match ? parseInt(match[1], 10) : null;
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const matrix: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array(b.length + 1).fill(0)
  );

  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }
  return matrix[a.length][b.length];
}

function isSamePersonName(coreA: string, coreB: string): boolean {
  if (!coreA || !coreB || coreA.length < 3 || coreB.length < 3) return false;
  if (coreA === coreB) return true;

  const noSpaceA = coreA.replace(/\s+/g, "");
  const noSpaceB = coreB.replace(/\s+/g, "");
  if (noSpaceA === noSpaceB) return true;

  if (Math.abs(noSpaceA.length - noSpaceB.length) <= 1 && noSpaceA.length >= 5) {
    return levenshteinDistance(noSpaceA, noSpaceB) <= 1;
  }

  return false;
}

function computeFamilyForTarget(
  target: VoterWithSource,
  targetUid: string,
  allPrepared: {
    uid: string;
    voter: VoterWithSource;
    coreName: string;
    coreFather: string;
    coreMother: string;
    birthYear: number | null;
  }[]
): FamilyMemberRelation[] {
  const aCoreName = getCorePersonName(target.name);
  const aCoreFather = getCorePersonName(target.fatherName);
  const aCoreMother = getCorePersonName(target.motherName);
  const aBirthYear = extractBirthYear(target.dob);

  const relations: FamilyMemberRelation[] = [];
  const addedUids = new Set<string>();

  const pushRel = (member: VoterWithSource, mUid: string, relation: RelationType) => {
    if (mUid === targetUid || addedUids.has(mUid)) return;
    addedUids.add(mUid);
    relations.push({ voter: member, relation });
  };

  for (let j = 0; j < allPrepared.length; j++) {
    const b = allPrepared[j];
    if (b.uid === targetUid) continue;

    const fatherMatch = isSamePersonName(aCoreFather, b.coreFather);
    const motherMatch = isSamePersonName(aCoreMother, b.coreMother);
    const yearDiff =
      aBirthYear !== null && b.birthYear !== null
        ? Math.abs(aBirthYear - b.birthYear)
        : null;

    if (fatherMatch && motherMatch) {
      pushRel(b.voter, b.uid, "আপন ভাই / বোন");
      continue;
    }

    if (motherMatch && aCoreMother.length >= 3 && (yearDiff === null || yearDiff <= 25)) {
      pushRel(b.voter, b.uid, "সম্ভাব্য বোন / ভাই");
      continue;
    }

    if (fatherMatch && aCoreFather.length >= 3 && (yearDiff === null || yearDiff <= 20)) {
      pushRel(b.voter, b.uid, "সম্ভাব্য ভাই / বোন");
      continue;
    }

    if (
      isSamePersonName(aCoreMother, b.coreName) &&
      (aBirthYear === null || b.birthYear === null || aBirthYear - b.birthYear >= 2)
    ) {
      pushRel(b.voter, b.uid, "মা");
      continue;
    }

    if (isSamePersonName(aCoreFather, b.coreName)) {
      if (aBirthYear !== null && b.birthYear !== null && aBirthYear - b.birthYear >= 3) {
        pushRel(b.voter, b.uid, "বাবা");
      } else {
        pushRel(b.voter, b.uid, "স্বামী / স্ত্রী");
      }
      continue;
    }

    if (
      (isSamePersonName(aCoreName, b.coreFather) ||
        isSamePersonName(aCoreName, b.coreMother)) &&
      (aBirthYear === null || b.birthYear === null || b.birthYear - aBirthYear >= 2)
    ) {
      pushRel(b.voter, b.uid, "সন্তান");
      continue;
    }

    if (
      isSamePersonName(aCoreName, b.coreFather) &&
      yearDiff !== null &&
      yearDiff < 3
    ) {
      pushRel(b.voter, b.uid, "স্বামী / স্ত্রী");
      continue;
    }
  }

  return relations;
}

function matchSerialNumber(serial: string, rawQuery: string): { score: number; isFuzzy: boolean } {
  const cleanSerial = toAsciiDigits(String(serial || "")).replace(/^#/, "").trim();
  const cleanQuery = toAsciiDigits(rawQuery).replace(/^#/, "").trim();
  if (!cleanSerial || !cleanQuery) return { score: 0, isFuzzy: false };

  if (cleanSerial === cleanQuery) return { score: 100, isFuzzy: false };
  if (cleanSerial.startsWith(cleanQuery)) return { score: 92, isFuzzy: false };
  if (cleanSerial.includes(cleanQuery)) return { score: 85, isFuzzy: true };

  const numSerial = parseInt(cleanSerial, 10);
  const numQuery = parseInt(cleanQuery, 10);
  if (!Number.isNaN(numSerial) && !Number.isNaN(numQuery) && numSerial === numQuery) {
    return { score: 98, isFuzzy: false };
  }

  return { score: 0, isFuzzy: false };
}

function getFuzzyMatchScore(
  rawTarget: string,
  rawQuery: string,
  normQuery: string
): { score: number; isFuzzy: boolean } {
  if (!rawTarget || !rawQuery) return { score: 0, isFuzzy: false };

  const targetLower = rawTarget.toLowerCase();
  const queryLower = rawQuery.toLowerCase();

  if (targetLower.includes(queryLower)) {
    const startsWith = targetLower.startsWith(queryLower);
    return { score: startsWith ? 100 : 90, isFuzzy: false };
  }

  const normTarget = normalizeBanglaText(rawTarget);
  if (normQuery && normTarget.includes(normQuery)) {
    return { score: 80, isFuzzy: true };
  }

  const queryWords = normQuery.split(" ").filter((w) => w.length >= 2);
  const targetWords = normTarget.split(" ").filter((w) => w.length >= 2);

  if (queryWords.length === 0 || targetWords.length === 0) {
    return { score: 0, isFuzzy: false };
  }

  let totalWordScore = 0;
  let matchedWordsCount = 0;

  for (const qw of queryWords) {
    let bestForThisWord = 0;

    for (const tw of targetWords) {
      if (tw.includes(qw) || qw.includes(tw)) {
        bestForThisWord = Math.max(bestForThisWord, 75);
        continue;
      }

      const maxAllowedErrors = qw.length <= 3 ? 1 : qw.length <= 6 ? 2 : 3;
      const dist = levenshteinDistance(qw, tw);

      if (dist <= maxAllowedErrors) {
        const similarity = 1 - dist / Math.max(qw.length, tw.length);
        const wordScore = Math.round(similarity * 70);
        bestForThisWord = Math.max(bestForThisWord, wordScore);
      } else if (tw.length > qw.length) {
        const prefix = tw.slice(0, qw.length);
        const prefixDist = levenshteinDistance(qw, prefix);
        if (prefixDist <= Math.max(1, maxAllowedErrors - 1)) {
          bestForThisWord = Math.max(bestForThisWord, 55);
        }
      }
    }

    if (bestForThisWord > 0) {
      matchedWordsCount++;
      totalWordScore += bestForThisWord;
    }
  }

  if (matchedWordsCount > 0 && matchedWordsCount >= Math.ceil(queryWords.length * 0.5)) {
    const avgScore = Math.round(totalWordScore / queryWords.length);
    return { score: avgScore, isFuzzy: true };
  }

  return { score: 0, isFuzzy: false };
}

export default function VoterSearchDashboard({
  voters,
  loadedFiles,
  status,
  activeFileLabel,
  areas,
  activeAreaId,
  isViewer = false,
  viewerPreviewLimit = DEFAULT_VIEWER_LIMIT,
  canInteractCards = true,
  canUploadAndCreateArea,
  canRenameArea,
  canDelete,
  onSelectArea,
  onAddArea,
  onRenameArea,
  onDeleteArea,
  onAddMoreFiles,
  onRemoveFile,
  onRemoveVoter,
  onToggleStar,
  onToggleSerialGiven,
  onClear,
}: VoterSearchDashboardProps) {
  const allowUploadAndArea = canUploadAndCreateArea ?? !isViewer;
  const allowRenameArea = canRenameArea ?? !isViewer;
  const allowDelete = canDelete ?? !isViewer;

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [searchBy, setSearchBy] = useState<
    | "all"
    | "serial"
    | "name"
    | "father"
    | "voterNo"
    | "address"
    | "serialGiven"
    | "starred"
    | "uncertain"
  >("name");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(ITEMS_PER_PAGE);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const [cardNotes, setCardNotes] = useState<Record<string, string>>({});
  const [editingNoteUid, setEditingNoteUid] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState<string>("");

  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);

  const [selectedFamilyRootUid, setSelectedFamilyRootUid] = useState<string | null>(null);
  const [printVoter, setPrintVoter] = useState<VoterWithSource | null>(null);
  const [printBatchVoters, setPrintBatchVoters] = useState<VoterWithSource[] | null>(null);

  const addMoreInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(CARD_NOTES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          setCardNotes(parsed);
        }
      }
    } catch {}
  }, []);

  const saveCardNote = (uid: string, text: string) => {
    const trimmed = text.trim();
    setCardNotes((prev) => {
      const next = { ...prev };
      if (trimmed) {
        next[uid] = trimmed;
      } else {
        delete next[uid];
      }
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(CARD_NOTES_STORAGE_KEY, JSON.stringify(next));
        } catch {}
      }
      return next;
    });
    setEditingNoteUid(null);
    setNoteDraft("");
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const activeAreaName = useMemo(() => {
    if (!areas || areas.length === 0) return undefined;
    return areas.find((a) => a.id === activeAreaId)?.name || areas[0]?.name;
  }, [areas, activeAreaId]);

  useEffect(() => {
    setVisibleCount(isViewer ? viewerPreviewLimit : ITEMS_PER_PAGE);
  }, [debouncedQuery, searchBy, activeAreaId, isViewer, viewerPreviewLimit]);

  useEffect(() => {
    if (isViewer && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsListening(false);
    }
  }, [isViewer]);

  useEffect(() => {
    setSelectedUids([]);
    setPrintBatchVoters(null);
  }, [activeAreaId]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, []);

  const preparedVoters = useMemo(() => {
    return voters.map((v, idx) => ({
      uid: v._uid || `${v.voterNo}-${v.serial}-${idx}`,
      voter: v,
      coreName: getCorePersonName(v.name),
      coreFather: getCorePersonName(v.fatherName),
      coreMother: getCorePersonName(v.motherName),
      birthYear: extractBirthYear(v.dob),
    }));
  }, [voters]);

  const selectedFamilyRoot = useMemo(() => {
    if (!selectedFamilyRootUid) return null;
    const found = preparedVoters.find((item) => item.uid === selectedFamilyRootUid);
    return found ? { voter: found.voter, uid: found.uid } : null;
  }, [selectedFamilyRootUid, preparedVoters]);

  const handleVoiceSearch = () => {
    if (isViewer || typeof window === "undefined") return;

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsListening(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceNotice("আপনার ব্রাউজারে ভয়েস সার্চ সাপোর্ট করছে না (Chrome ব্যবহার করুন)।");
      setTimeout(() => setVoiceNotice(null), 3500);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = "bn-BD";
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceNotice("শুনছি... এখন বাংলায় নাম বলুন");
      };

      recognition.onresult = (event: any) => {
        let transcript = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript.trim()) {
          setSearchQuery(transcript.trim());
        }
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        if (event.error === "not-allowed") {
          setVoiceNotice("মাইক্রোফোন অনুমতি (Permission) চালু করুন।");
        } else {
          setVoiceNotice("কথা স্পষ্ট শোনা যায়নি, আবার চেষ্টা করুন।");
        }
        setTimeout(() => setVoiceNotice(null), 3000);
      };

      recognition.onend = () => {
        setIsListening(false);
        setVoiceNotice(null);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceNotice("ভয়েস সার্চ চালু করা যায়নি।");
      setTimeout(() => setVoiceNotice(null), 3000);
    }
  };

  const isBusy =
    status.stage === "reading" || status.stage === "ocr" || status.stage === "parsing";
  const rawQuery = isViewer ? "" : debouncedQuery.trim();
  const activeSearchBy = isViewer ? "name" : searchBy;
  const normQuery = useMemo(() => normalizeBanglaText(rawQuery), [rawQuery]);

  const { uncertainCount, starredCount, serialGivenCount } = useMemo(() => {
    let uncertain = 0;
    let starred = 0;
    let serialGiven = 0;
    for (let i = 0; i < voters.length; i++) {
      const v = voters[i];
      if (v.isUncertain) uncertain++;
      if (v.isStarred) starred++;
      if (v.isSerialGiven) serialGiven++;
    }
    return {
      uncertainCount: uncertain,
      starredCount: starred,
      serialGivenCount: serialGiven,
    };
  }, [voters]);

  const matchedResults = useMemo(() => {
    const results: { voter: VoterWithSource; score: number; isFuzzy: boolean }[] = [];

    for (let i = 0; i < voters.length; i++) {
      const v = voters[i];
      if (activeSearchBy === "serialGiven") {
        if (!v.isSerialGiven) continue;
        if (!rawQuery) {
          results.push({ voter: v, score: 100, isFuzzy: false });
          continue;
        }
      }

      if (activeSearchBy === "starred") {
        if (!v.isStarred) continue;
        if (!rawQuery) {
          results.push({ voter: v, score: 100, isFuzzy: false });
          continue;
        }
      }

      if (activeSearchBy === "uncertain") {
        if (!v.isUncertain) continue;
        if (!rawQuery) {
          results.push({ voter: v, score: 100, isFuzzy: false });
          continue;
        }
      }

      if (!rawQuery) {
        results.push({ voter: v, score: 100, isFuzzy: false });
        continue;
      }

      let bestMatch = { score: 0, isFuzzy: false };

      if (activeSearchBy === "serial") {
        bestMatch = matchSerialNumber(v.serial, rawQuery);
      } else if (activeSearchBy === "name") {
        bestMatch = getFuzzyMatchScore(v.name, rawQuery, normQuery);
      } else if (activeSearchBy === "father") {
        bestMatch = getFuzzyMatchScore(v.fatherName, rawQuery, normQuery);
      } else if (activeSearchBy === "voterNo") {
        bestMatch = getFuzzyMatchScore(v.voterNo, rawQuery, normQuery);
      } else if (activeSearchBy === "address") {
        bestMatch = getFuzzyMatchScore(v.address, rawQuery, normQuery);
      } else {
        const serialMatch = matchSerialNumber(v.serial, rawQuery);
        const candidates = [
          serialMatch,
          getFuzzyMatchScore(v.name, rawQuery, normQuery),
          getFuzzyMatchScore(v.fatherName, rawQuery, normQuery),
          getFuzzyMatchScore(v.motherName, rawQuery, normQuery),
          getFuzzyMatchScore(v.voterNo, rawQuery, normQuery),
          getFuzzyMatchScore(v.address, rawQuery, normQuery),
          ...(v.rawBlock ? [getFuzzyMatchScore(v.rawBlock, rawQuery, normQuery)] : []),
        ];
        for (const c of candidates) {
          if (c.score > bestMatch.score) {
            bestMatch = c;
          }
        }
      }

      if (bestMatch.score > 0) {
        results.push({
          voter: v,
          score: bestMatch.score,
          isFuzzy: bestMatch.isFuzzy,
        });
      }
    }

    if (rawQuery) {
      results.sort((a, b) => b.score - a.score);
    }

    return results;
  }, [voters, activeSearchBy, rawQuery, normQuery]);

  const effectiveResults = isViewer
    ? matchedResults.slice(0, viewerPreviewLimit)
    : matchedResults;

  const visibleResults = effectiveResults.slice(0, visibleCount);
  const remainingCount = isViewer
    ? Math.max(0, matchedResults.length - visibleResults.length)
    : matchedResults.length - visibleResults.length;
  const fuzzyMatchesCount = effectiveResults.filter((r) => r.isFuzzy).length;

  const visibleFamilyMap = useMemo(() => {
    const map = new Map<string, FamilyMemberRelation[]>();
    if (preparedVoters.length === 0) return map;

    for (let i = 0; i < visibleResults.length; i++) {
      const v = visibleResults[i].voter;
      const uid = v._uid || `${v.voterNo}-${v.serial}-${i}`;
      const rels = computeFamilyForTarget(v, uid, preparedVoters);
      if (rels.length > 0) {
        map.set(uid, rels);
      }
    }
    return map;
  }, [visibleResults, preparedVoters]);

  const formatVoterText = (voter: VoterWithSource, uid: string) => {
    const note = cardNotes[uid];
    return [
      `ক্রমিক: ${voter.serial}`,
      `নাম: ${voter.name}`,
      `ভোটার নং: ${voter.voterNo}`,
      `পিতা/স্বামী: ${voter.fatherName}`,
      `মাতা: ${voter.motherName}`,
      `পেশা: ${voter.occupation}`,
      `জন্ম তারিখ: ${voter.dob}`,
      `ঠিকানা: ${voter.address}`,
      ...(note ? [`নোট: ${note}`] : []),
    ].join("\n");
  };

  const handleCopy = (voter: VoterWithSource, uid: string) => {
    navigator.clipboard.writeText(formatVoterText(voter, uid));
    setCopiedId(uid);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const toggleSelectUid = (uid: string) => {
    setSelectedUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const toggleSelectVisible = () => {
    const visibleUids = visibleResults.map(
      (r, idx) => r.voter._uid || `${r.voter.voterNo}-${r.voter.serial}-${idx}`
    );
    const allSelected =
      visibleUids.length > 0 && visibleUids.every((id) => selectedUids.includes(id));

    if (allSelected) {
      setSelectedUids((prev) => prev.filter((id) => !visibleUids.includes(id)));
    } else {
      setSelectedUids((prev) => Array.from(new Set([...prev, ...visibleUids])));
    }
  };

  const selectedVotersWithUid = useMemo(() => {
    const set = new Set(selectedUids);
    return preparedVoters.filter((p) => set.has(p.uid));
  }, [preparedVoters, selectedUids]);

  const showBulkNotice = (msg: string) => {
    setBulkFeedback(msg);
    setTimeout(() => setBulkFeedback(null), 2500);
  };

  const handleBulkSerialGiven = () => {
    if (!canInteractCards) return;
    selectedVotersWithUid.forEach((item) => {
      if (!item.voter.isSerialGiven) {
        onToggleSerialGiven(item.uid);
      }
    });
    showBulkNotice(`${selectedVotersWithUid.length} জনকে সিরিয়াল দেওয়া হয়েছে মার্ক করা হলো।`);
  };

  const handleBulkStar = () => {
    if (!canInteractCards) return;
    selectedVotersWithUid.forEach((item) => {
      if (!item.voter.isStarred) {
        onToggleStar(item.uid);
      }
    });
    showBulkNotice(`${selectedVotersWithUid.length} জনকে গুরুত্বপূর্ণ (★) করা হলো।`);
  };

  const handleBulkCopy = () => {
    if (selectedVotersWithUid.length === 0) return;
    const combined = selectedVotersWithUid
      .map((item) => formatVoterText(item.voter, item.uid))
      .join("\n------------------\n");
    navigator.clipboard.writeText(combined);
    showBulkNotice(`${selectedVotersWithUid.length} জনের তথ্য কপি হয়েছে।`);
  };

  const activeFamilyRelations = useMemo(() => {
    if (!selectedFamilyRoot) return [];
    return computeFamilyForTarget(
      selectedFamilyRoot.voter,
      selectedFamilyRoot.uid,
      preparedVoters
    );
  }, [selectedFamilyRoot, preparedVoters]);

  const allVisibleSelected =
    visibleResults.length > 0 &&
    visibleResults.every((r, idx) =>
      selectedUids.includes(r.voter._uid || `${r.voter.voterNo}-${r.voter.serial}-${idx}`)
    );

  return (
    <div className="pt-3 sm:pt-5 w-full max-w-none px-1.5 sm:px-3 lg:px-4 overflow-x-clip">
      {isViewer && (
        <div className="mb-3 flex justify-center">
          <div className="w-full max-w-4xl rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs sm:text-sm font-bold text-amber-950 flex items-center justify-center gap-2 text-center shadow-xs">
            <Lock className="h-4 w-4 text-amber-700 shrink-0" />
            <span>
              Viewer মোড: সার্চ লক করা আছে, প্রতি এলাকায় সর্বোচ্চ {viewerPreviewLimit}টি রেজাল্ট দেখা যাচ্ছে এবং “আরও দেখুন / সবগুলো দেখুন” লক করা আছে।
            </span>
          </div>
        </div>
      )}

      {/* গাঢ় এমারেল্ড সবুজ কন্ট্রোল ও সার্চ প্যানেল */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-900 p-4 sm:p-6 text-white shadow-[0_18px_40px_-12px_rgba(6,78,59,0.45)] border border-emerald-700/60">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-emerald-400/15 blur-2xl" />
        <div className="pointer-events-none absolute -left-16 -bottom-16 h-44 w-44 rounded-full bg-teal-300/15 blur-2xl" />

        {/* এলাকা / লিস্ট সুইচার বার */}
        {areas && areas.length > 0 && onSelectArea && onAddArea && (
          <div className="relative mb-4 pb-3 border-b border-emerald-700/60">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-bold text-emerald-200">
                এলাকা / লিস্টসমূহ (শুধু নির্বাচিত এলাকা থেকেই সার্চ হবে):
              </span>
              {allowUploadAndArea && (
                <button
                  type="button"
                  onClick={onAddArea}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-teal-500/25 hover:bg-teal-500/40 border border-teal-300/40 text-teal-100 text-[11px] font-bold transition cursor-pointer"
                >
                  <span>+ নতুন এলাকা</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {areas.map((area) => {
                const isSelected = area.id === activeAreaId;
                return (
                  <div
                    key={area.id}
                    className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
                      isSelected
                        ? "bg-white text-emerald-950 border-white shadow-sm"
                        : "bg-emerald-950/50 text-emerald-100 border-emerald-700/60 hover:bg-emerald-800/70"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectArea(area.id)}
                      className="inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{area.name}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded-md text-[10px] ${
                          isSelected
                            ? "bg-emerald-100 text-emerald-900"
                            : "bg-emerald-800 text-emerald-200"
                        }`}
                      >
                        {area.voters.length}
                      </span>
                    </button>

                    {onRenameArea && allowRenameArea && (
                      <button
                        type="button"
                        onClick={() => {
                          const updated = window.prompt("নতুন এলাকার নাম লিখুন:", area.name);
                          if (updated) onRenameArea(area.id, updated);
                        }}
                        title="এলাকার নাম বদলান"
                        className="text-[10px] opacity-70 hover:opacity-100 px-1 cursor-pointer"
                      >
                        ✎
                      </button>
                    )}

                    {areas.length > 1 && onDeleteArea && allowDelete && (
                      <button
                        type="button"
                        onClick={() => onDeleteArea(area.id)}
                        title="এই এলাকা মুছুন"
                        className="text-rose-400 hover:text-rose-600 ml-0.5 cursor-pointer"
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* টপ বার: স্ট্যাটাস এবং অ্যাকশন বাটন */}
        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3.5 border-b border-emerald-700/60">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="px-3 py-1 rounded-xl bg-white/15 backdrop-blur-md border border-white/20 text-white text-xs font-bold">
              মোট ভোটার: {voters.length} জন
            </span>
            <span className="px-3 py-1 rounded-xl bg-emerald-400/25 border border-emerald-300/50 text-emerald-100 text-xs font-extrabold">
              ✓ সিরিয়াল দেওয়া হয়েছে: {serialGivenCount} জন
            </span>
            <span className="px-3 py-1 rounded-xl bg-emerald-950/50 border border-emerald-600/40 text-emerald-200 text-xs font-semibold">
              যুক্ত ফাইল: {loadedFiles.length} টি
            </span>
            {starredCount > 0 && (
              <span className="px-3 py-1 rounded-xl bg-amber-400/25 border border-amber-300/50 text-amber-200 text-xs font-bold">
                ★ গুরুত্বপূর্ণ: {starredCount} জন
              </span>
            )}
            {uncertainCount > 0 && (
              <span className="px-3 py-1 rounded-xl bg-orange-500/25 border border-orange-300/40 text-orange-200 text-xs font-semibold">
                ⚠️ অস্পষ্ট: {uncertainCount} টি
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <input
              ref={addMoreInputRef}
              type="file"
              multiple
              accept="application/pdf,image/*,.xlsx,.xls,.csv,.docx"
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                if (files.length > 0) onAddMoreFiles(files);
                e.target.value = "";
              }}
            />

            {allowUploadAndArea && (
              <button
                disabled={isBusy}
                onClick={() => addMoreInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-xl text-xs font-bold text-emerald-950 bg-amber-300 hover:bg-amber-200 shadow-sm disabled:opacity-50 transition cursor-pointer"
              >
                {isBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FilePlus2 className="h-3.5 w-3.5" />
                )}
                <span>আরও ফাইল যোগ</span>
              </button>
            )}

            {allowDelete && (
              <button
                disabled={isBusy}
                onClick={onClear}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-xl text-xs font-semibold text-rose-100 bg-rose-500/25 hover:bg-rose-500/40 border border-rose-300/30 disabled:opacity-50 transition cursor-pointer"
                title="এই এলাকার সব ফাইল ও ভোটার মুছুন"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>সব মুছুন</span>
              </button>
            )}
          </div>
        </div>

        {/* লোড হওয়া ফাইলসমূহ */}
        {loadedFiles.length > 0 && (
          <div className="relative mb-3.5">
            <p className="text-[11px] text-emerald-200/80 mb-1.5">
              যুক্ত ফাইলসমূহ (নির্দিষ্ট কোনো ফাইল বাদ দিতে পাশে × চাপুন):
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {loadedFiles.map((fname, i) => {
                const countInFile = voters.filter((v) => v.sourceFile === fname).length;
                return (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-xl bg-emerald-950/60 border border-emerald-600/45 text-[11px] font-medium text-emerald-50 max-w-full"
                  >
                    <FileText className="h-3 w-3 text-amber-300 shrink-0" />
                    <span className="truncate max-w-[160px] sm:max-w-[220px]">{fname}</span>
                    <span className="text-[10px] text-emerald-300/90">({countInFile})</span>
                    {allowDelete && (
                      <button
                        disabled={isBusy}
                        onClick={() => onRemoveFile(fname)}
                        title={`"${fname}" ফাইলটি মুছুন`}
                        className="ml-0.5 p-0.5 rounded-lg bg-rose-500/25 hover:bg-rose-500 text-rose-200 hover:text-white transition cursor-pointer disabled:opacity-40"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {isBusy && (
          <div className="relative mb-3.5 p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 flex items-center justify-between gap-3 text-xs text-emerald-100">
            <div className="flex items-center gap-2 truncate">
              <Loader2 className="h-4 w-4 text-amber-300 animate-spin shrink-0" />
              <span className="font-bold truncate">{activeFileLabel}:</span>
              <span className="truncate">{status.message}</span>
            </div>
            {status.totalPages > 0 && (
              <span className="font-mono font-bold text-amber-300 shrink-0">
                {Math.round((status.currentPage / status.totalPages) * 100)}%
              </span>
            )}
          </div>
        )}

        {/* ভাসমান সাদা সার্চ ইনপুট বক্স */}
        <div className="relative">
          <Search className="h-4.5 w-4.5 sm:h-5 sm:w-5 text-emerald-700 absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={isViewer ? "" : searchQuery}
            disabled={isViewer}
            readOnly={isViewer}
            onChange={(e) => {
              if (!isViewer) setSearchQuery(e.target.value);
            }}
            placeholder={
              isViewer
                ? `Viewer রোলে সার্চ লক করা আছে (শুধুমাত্র ${viewerPreviewLimit}টি প্রিভিউ)...`
                : isListening
                ? "শুনছি... বাংলায় নাম বলুন..."
                : searchBy === "serial"
                ? "সিরিয়াল নম্বর লিখুন (যেমন: ০০১ বা 125)..."
                : "নাম বা সিরিয়াল লিখুন অথবা ডানপাশের মাইকে চাপ দিয়ে মুখে বলুন..."
            }
            className={`w-full pl-10 sm:pl-12 pr-20 py-3.5 sm:py-4 rounded-2xl border-2 text-sm sm:text-base font-medium shadow-lg focus:outline-none transition ${
              isViewer
                ? "bg-slate-100 text-slate-500 border-slate-300 cursor-not-allowed"
                : isListening
                ? "bg-white text-slate-900 placeholder-slate-400 border-rose-400 ring-4 ring-rose-500/25"
                : "bg-white text-slate-900 placeholder-slate-400 border-emerald-400/50 focus:border-amber-300 focus:ring-4 focus:ring-amber-300/20"
            }`}
          />

          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {searchQuery && !isViewer && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setDebouncedQuery("");
                }}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                title="লেখা মুছুন"
              >
                <X className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              disabled={isViewer}
              onClick={() => {
                if (!isViewer) handleVoiceSearch();
              }}
              title={
                isViewer
                  ? "Viewer রোলে ভয়েস সার্চ লক করা আছে"
                  : isListening
                  ? "ভয়েস সার্চ বন্ধ করুন"
                  : "মুখে বাংলায় নাম বলে খুঁজুন"
              }
              className={`p-2 rounded-xl transition-all flex items-center justify-center ${
                isViewer
                  ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                  : isListening
                  ? "bg-rose-600 text-white animate-pulse shadow-md shadow-rose-500/30 cursor-pointer"
                  : "bg-emerald-100 text-emerald-800 hover:bg-emerald-600 hover:text-white cursor-pointer"
              }`}
            >
              {isViewer ? (
                <Lock className="h-4 w-4" />
              ) : isListening ? (
                <MicOff className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {voiceNotice && !isViewer && (
          <div className="mt-2 px-3 py-1.5 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-xs font-medium text-amber-200 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-rose-400 animate-ping" />
            <span>{voiceNotice}</span>
          </div>
        )}

        {/* ফিল্টার ট্যাব এবং রেজাল্ট কাউন্টার */}
        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mt-4">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <span className="hidden sm:inline-flex items-center gap-1 text-xs text-emerald-200 mr-1">
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </span>
            {[
              { id: "name", label: "ভোটারের নাম" },
              { id: "serial", label: "সিরিয়াল নং" },
              { id: "father", label: "পিতা / স্বামী" },
              { id: "voterNo", label: "ভোটার নম্বর" },
              { id: "address", label: "ঠিকানা" },
              { id: "all", label: "সব তথ্য" },
              {
                id: "serialGiven",
                label: `✓ দেওয়া হয়েছে (${serialGivenCount})`,
              },
              {
                id: "starred",
                label: `★ গুরুত্বপূর্ণ (${starredCount})`,
              },
              ...(uncertainCount > 0
                ? [{ id: "uncertain", label: `⚠️ অস্পষ্ট (${uncertainCount})` }]
                : []),
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                disabled={isViewer}
                onClick={() => {
                  if (!isViewer) setSearchBy(tab.id as any);
                }}
                className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  isViewer
                    ? "bg-emerald-950/35 text-emerald-200/60 border border-emerald-700/40 cursor-not-allowed opacity-70"
                    : searchBy === tab.id
                    ? tab.id === "serialGiven"
                      ? "bg-emerald-300 text-emerald-950 font-extrabold shadow-sm cursor-pointer"
                      : tab.id === "starred"
                      ? "bg-amber-300 text-emerald-950 font-extrabold shadow-sm cursor-pointer"
                      : tab.id === "uncertain"
                      ? "bg-orange-400 text-slate-950 font-bold shadow-sm cursor-pointer"
                      : "bg-white text-emerald-900 font-bold shadow-sm cursor-pointer"
                    : "bg-emerald-950/45 text-emerald-100 border border-emerald-700/50 hover:bg-emerald-700/60 cursor-pointer"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-semibold">
            {visibleResults.length > 0 && (
              <button
                type="button"
                onClick={toggleSelectVisible}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold transition cursor-pointer"
              >
                {allVisibleSelected ? (
                  <CheckSquare className="h-3.5 w-3.5 text-amber-300" />
                ) : (
                  <Square className="h-3.5 w-3.5 text-emerald-200" />
                )}
                <span>{allVisibleSelected ? "সব আনসিলেক্ট" : "দৃশ্যমান সিলেক্ট"}</span>
              </button>
            )}

            <UserCheck className="h-4 w-4 text-amber-300 shrink-0" />
            {rawQuery ? (
              <span className="text-emerald-100">
                পাওয়া গেছে:{" "}
                <span className="text-amber-300 font-extrabold underline decoration-amber-300">
                  {matchedResults.length} জন
                </span>
                {fuzzyMatchesCount > 0 && (
                  <span className="ml-1.5 text-[11px] font-normal text-amber-200/90">
                    (কাছাকাছি মিলসহ)
                  </span>
                )}
              </span>
            ) : (
              <span className="text-emerald-200">
                দেখানো হচ্ছে:{" "}
                <span className="text-white font-bold">
                  {visibleResults.length} / {matchedResults.length} জন
                </span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* মাল্টিপল সিলেক্ট অ্যাকশন বার */}
      {selectedUids.length > 0 && (
        <div className="sticky top-2 z-40 mt-4 rounded-2xl bg-emerald-950 text-white px-4 py-3 shadow-xl border border-emerald-600/60 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs sm:text-sm font-extrabold text-amber-300">
            ✓ {selectedUids.length} জন সিলেক্ট করা হয়েছে
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {canInteractCards && (
              <>
                <button
                  type="button"
                  onClick={handleBulkSerialGiven}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold transition cursor-pointer"
                >
                  ✓ সিরিয়াল মার্ক
                </button>
                <button
                  type="button"
                  onClick={handleBulkStar}
                  className="px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold transition cursor-pointer"
                >
                  ★ স্টার
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleBulkCopy}
              className="px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold transition cursor-pointer"
            >
              কপি
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                window.getSelection()?.removeAllRanges();
                setPrintVoter(null);
                setPrintBatchVoters(selectedVotersWithUid.map((item) => item.voter));
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-xs font-bold transition cursor-pointer select-none"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>প্রিন্ট</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedUids([])}
              className="px-2.5 py-1.5 rounded-xl bg-rose-500/30 hover:bg-rose-500/50 text-rose-100 text-xs font-bold transition cursor-pointer"
            >
              বাতিল
            </button>
          </div>
        </div>
      )}

      {bulkFeedback && (
        <div className="mt-3 rounded-xl bg-emerald-50 border border-emerald-300 px-4 py-2 text-xs font-bold text-emerald-900 text-center">
          {bulkFeedback}
        </div>
      )}

      {/* ভোটার কার্ড গ্রিড */}
      {visibleResults.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-emerald-300 bg-white/90 p-10 text-center shadow-sm">
          <p className="text-base sm:text-lg font-bold text-slate-800 mb-1">
            {voters.length === 0
              ? "এই এলাকায় এখনো কোনো ফাইল বা ভোটার যুক্ত করা হয়নি"
              : activeSearchBy === "serialGiven" && !rawQuery
              ? "এখনো কাউকে সিরিয়াল দেওয়া হয়েছে হিসেবে মার্ক করা হয়নি"
              : activeSearchBy === "starred" && !rawQuery
              ? "এখনো কাউকে গুরুত্বপূর্ণ (★) তালিকায় যোগ করা হয়নি"
              : `“${searchQuery}” নামে কোনো ভোটার পাওয়া যায়নি`}
          </p>
          <p className="text-xs sm:text-sm text-slate-600">
            {voters.length === 0
              ? "উপরের “আরও ফাইল যোগ” বাটনে ক্লিক করে এই এলাকার PDF, Excel বা Word ফাইল আপলোড করুন"
              : activeSearchBy === "serialGiven" && !rawQuery
              ? "কারো সিরিয়াল দেওয়া হয়ে গেলে কার্ডের উপরের “✓ সিরিয়াল দেওয়া হয়েছে” বাটনে চাপ দিন"
              : activeSearchBy === "starred" && !rawQuery
              ? "যেকোনো ভোটার কার্ডের উপরের ডান পাশের স্টার (★) বাটনে চাপ দিলে এখানে জমা হবে"
              : "বানান পরিবর্তন করে অথবা “সব তথ্য” ট্যাবে ক্লিক করে আবার চেষ্টা করুন"}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 sm:gap-4 mt-4 sm:mt-5">
            {visibleResults.map(({ voter, isFuzzy }, idx) => {
              const uid = voter._uid || `${voter.voterNo}-${voter.serial}-${idx}`;
              const isCopied = copiedId === uid;
              const isSelected = selectedUids.includes(uid);
              const familyRelations = visibleFamilyMap.get(uid) || [];
              const savedNote = cardNotes[uid];

              return (
                <div
                  key={uid}
                  className={`group relative overflow-hidden rounded-2xl border border-l-4 bg-white shadow-[0_6px_24px_-8px_rgba(6,78,59,0.14)] transition-colors duration-200 ${
                    isSelected
                      ? "ring-2 ring-emerald-600 border-emerald-600 border-l-emerald-700"
                      : voter.isSerialGiven
                      ? "border-emerald-400 border-l-emerald-600 bg-emerald-50/20"
                      : voter.isStarred
                      ? "border-amber-300 border-l-amber-500 ring-1 ring-amber-300/60"
                      : voter.isUncertain
                      ? "border-orange-300 border-l-orange-500 hover:border-orange-400"
                      : "border-emerald-200/90 border-l-emerald-600 hover:border-emerald-500"
                  }`}
                >
                  {/* কার্ডের উপরের রঙিন হেডার ব্যান্ড */}
                  <div
                    className={`relative px-3.5 sm:px-4 pt-3.5 pb-3 border-b ${
                      voter.isSerialGiven
                        ? "bg-gradient-to-r from-emerald-100/90 via-teal-50/80 to-emerald-50/60 border-emerald-200"
                        : voter.isStarred
                        ? "bg-gradient-to-r from-amber-50/95 via-yellow-50/70 to-emerald-50/30 border-amber-200/80"
                        : voter.isUncertain
                        ? "bg-orange-50/90 border-orange-200/80"
                        : "bg-gradient-to-r from-emerald-50/95 via-teal-50/70 to-emerald-50/40 border-emerald-100"
                    }`}
                  >
                    {voter.isUncertain && (
                      <div className="mb-2.5 px-2.5 py-1 rounded-lg bg-orange-100/80 border border-orange-300 flex items-center justify-between gap-2 text-[11px] text-orange-900">
                        <div className="flex items-center gap-1.5 font-bold">
                          <AlertTriangle className="h-3.5 w-3.5 text-orange-600 shrink-0" />
                          <span>বোঝা যায়নি • ভুল হতে পারে</span>
                        </div>
                        <span>({voter.uncertainReason})</span>
                      </div>
                    )}

                    {/* ১ম সারি: সিলেক্ট + সিরিয়াল + অ্যাকশন বাটন */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleSelectUid(uid)}
                          className={`p-1 rounded-lg border transition cursor-pointer shrink-0 ${
                            isSelected
                              ? "bg-emerald-700 border-emerald-700 text-white"
                              : "bg-white border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                          }`}
                          title="সিলেক্ট করুন"
                        >
                          {isSelected ? (
                            <CheckSquare className="h-3.5 w-3.5" />
                          ) : (
                            <Square className="h-3.5 w-3.5" />
                          )}
                        </button>

                        <span
                          className={`inline-flex shrink-0 items-center justify-center rounded-xl px-2.5 py-1 text-xs font-extrabold tracking-wider shadow-xs ${
                            voter.isStarred
                              ? "bg-amber-500 text-white"
                              : voter.isUncertain
                              ? "bg-orange-500 text-white"
                              : "bg-emerald-700 text-white"
                          }`}
                        >
                          #{voter.serial}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            if (editingNoteUid === uid) {
                              setEditingNoteUid(null);
                            } else {
                              setEditingNoteUid(uid);
                              setNoteDraft(savedNote || "");
                            }
                          }}
                          className={`inline-flex items-center justify-center rounded-xl border p-1.5 shadow-2xs transition cursor-pointer ${
                            savedNote
                              ? "border-amber-400 bg-amber-100 text-amber-900"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                          title="কার্ড নোট যোগ/এডিট করুন"
                        >
                          <StickyNote className="h-3.5 w-3.5" />
                        </button>

                        {canInteractCards && (
                          <button
                            type="button"
                            onClick={() => onToggleStar(uid)}
                            className={`inline-flex items-center justify-center rounded-xl border p-1.5 shadow-2xs transition-colors duration-150 active:scale-95 cursor-pointer ${
                              voter.isStarred
                                ? "border-amber-400 bg-amber-400 text-white"
                                : "border-amber-200 bg-white text-amber-500 hover:border-amber-400 hover:bg-amber-50"
                            }`}
                            title={
                              voter.isStarred
                                ? "গুরুত্বপূর্ণ তালিকা থেকে সরান"
                                : "গুরুত্বপূর্ণ তালিকায় সেভ করুন"
                            }
                          >
                            <Star
                              className={`h-3.5 w-3.5 ${
                                voter.isStarred ? "fill-white text-white" : ""
                              }`}
                            />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setPrintBatchVoters(null);
                            setPrintVoter(voter);
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-teal-200 bg-white px-2 py-1.5 text-xs font-bold text-teal-800 hover:border-teal-400 hover:bg-teal-600 hover:text-white shadow-2xs transition-colors duration-150 active:scale-95 cursor-pointer"
                          title="Custom ও Share Mini Print"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>প্রিন্ট</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopy(voter, uid)}
                          className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1.5 text-xs font-bold transition-colors duration-150 active:scale-95 cursor-pointer ${
                            isCopied
                              ? "border-emerald-700 bg-emerald-700 text-white"
                              : "border-emerald-200 bg-white text-emerald-800 hover:border-emerald-400 hover:bg-emerald-600 hover:text-white shadow-2xs"
                          }`}
                          title="তথ্য কপি করুন"
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>কপি</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>কপি</span>
                            </>
                          )}
                        </button>

                        {allowDelete && (
                          <button
                            type="button"
                            onClick={() => onRemoveVoter(uid)}
                            className="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-white p-1.5 text-rose-600 hover:border-rose-500 hover:bg-rose-600 hover:text-white shadow-2xs transition-colors duration-150 active:scale-95 cursor-pointer"
                            title="এই কার্ডটি মুছুন"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* ২য় সারি: পুরো নাম আলাদা লাইনে */}
                    <div className="mt-2.5">
                      <h3
                        className={`text-base font-extrabold tracking-tight leading-snug text-slate-900 break-words transition-colors ${
                          voter.isUncertain
                            ? "group-hover:text-orange-800"
                            : "group-hover:text-emerald-800"
                        }`}
                      >
                        {voter.name}
                      </h3>

                      {rawQuery && isFuzzy && (
                        <div className="mt-1">
                          <span className="inline-flex items-center gap-1 rounded-md border border-teal-300 bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                            <Sparkles className="h-2.5 w-2.5 text-teal-600" />
                            কাছাকাছি মিল
                          </span>
                        </div>
                      )}
                    </div>

                    {/* সিরিয়াল দেওয়া হয়েছে টগল বাটন */}
                    {canInteractCards && (
                      <div className="mt-2.5 pt-2 border-t border-emerald-200/60 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => onToggleSerialGiven(uid)}
                          className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors duration-150 active:scale-98 cursor-pointer ${
                            voter.isSerialGiven
                              ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                              : "border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-50"
                          }`}
                        >
                          <CheckCircle2
                            className={`h-3.5 w-3.5 ${
                              voter.isSerialGiven ? "text-white" : "text-emerald-600"
                            }`}
                          />
                          <span>
                            {voter.isSerialGiven
                              ? "✓ সিরিয়াল দেওয়া হয়েছে"
                              : "সিরিয়াল দেওয়া হয়েছে মার্ক করুন"}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* কার্ডের বডি অংশ */}
                  <div className="relative p-3.5 sm:p-4 space-y-2">
                    <div className="grid grid-cols-1 2xl:grid-cols-2 gap-2">
                      <div className="rounded-xl border border-slate-200/90 bg-[#f7faf8] px-3 py-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                          <User className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                          <span>পিতা / স্বামী</span>
                        </div>
                        <p className="mt-0.5 text-xs sm:text-sm font-bold text-slate-800 break-words">
                          {voter.fatherName}
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200/90 bg-[#f7faf8] px-3 py-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                          <Users className="h-3.5 w-3.5 text-teal-700 shrink-0" />
                          <span>মাতার নাম</span>
                        </div>
                        <p className="mt-0.5 text-xs sm:text-sm font-bold text-slate-800 break-words">
                          {voter.motherName}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Briefcase className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                        <span className="text-slate-500 shrink-0">পেশা:</span>
                        <span className="font-bold text-slate-800 truncate">
                          {voter.occupation}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Calendar className="h-3.5 w-3.5 text-teal-700 shrink-0" />
                        <span className="text-slate-500">জন্ম:</span>
                        <span className="font-bold text-slate-800">{voter.dob}</span>
                      </div>
                    </div>

                    <div
                      className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                        voter.isUncertain
                          ? "border-orange-200 bg-orange-50/70"
                          : "border-emerald-200/80 bg-emerald-50/70"
                      }`}
                    >
                      <MapPin
                        className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${
                          voter.isUncertain ? "text-orange-600" : "text-emerald-700"
                        }`}
                      />
                      <p className="text-slate-800 font-medium leading-relaxed break-words">
                        <span className="text-slate-500 font-normal">ঠিকানা: </span>
                        {voter.address}
                      </p>
                    </div>

                    {editingNoteUid === uid ? (
                      <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-2.5 space-y-2">
                        <input
                          type="text"
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="এই ভোটারের জন্য ছোট নোট লিখুন..."
                          className="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:outline-none focus:border-emerald-600"
                        />
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingNoteUid(null)}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-slate-600 hover:bg-slate-200/70 cursor-pointer"
                          >
                            বাতিল
                          </button>
                          <button
                            type="button"
                            onClick={() => saveCardNote(uid, noteDraft)}
                            className="px-3 py-1 rounded-lg text-[11px] font-extrabold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                          >
                            নোট সেভ
                          </button>
                        </div>
                      </div>
                    ) : (
                      savedNote && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteUid(uid);
                            setNoteDraft(savedNote);
                          }}
                          className="w-full text-left rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-1.5 text-xs font-semibold text-amber-950 flex items-center gap-1.5 cursor-pointer"
                        >
                          <StickyNote className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                          <span className="truncate">{savedNote}</span>
                        </button>
                      )
                    )}

                    {familyRelations.length > 0 && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setSelectedFamilyRootUid(uid)}
                          className="w-full flex items-center justify-between gap-2 rounded-xl border border-teal-300/80 bg-gradient-to-r from-teal-50 to-emerald-50 hover:from-teal-100 hover:to-emerald-100 px-3 py-2 text-xs font-bold text-teal-900 transition cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            <HeartHandshake className="h-4 w-4 text-teal-700 shrink-0" />
                            <span className="truncate">
                              পরিবারের সদস্য ({familyRelations.length} জন):{" "}
                              <span className="font-medium text-teal-700">
                                {familyRelations
                                  .slice(0, 2)
                                  .map((r) => `${r.voter.name} (${r.relation})`)
                                  .join(", ")}
                                {familyRelations.length > 2 ? "..." : ""}
                              </span>
                            </span>
                          </div>
                          <span className="shrink-0 rounded-lg bg-teal-700 text-white px-2 py-0.5 text-[10px]">
                            ফ্যামিলি ট্রি
                          </span>
                        </button>
                      </div>
                    )}

                    {voter.isUncertain && voter.rawBlock && (
                      <div className="pt-2 border-t border-orange-200">
                        <p className="text-[11px] font-semibold text-orange-800 mb-1">
                          ফাইল থেকে পড়া কাঁচা লেখা:
                        </p>
                        <p className="text-xs text-slate-700 bg-orange-50/40 p-2 rounded-lg border border-orange-200 whitespace-pre-wrap">
                          {voter.rawBlock}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* আরও দেখুন / সবগুলো দেখুন বাটন (Viewer রোলে লক) */}
          {(remainingCount > 0 || isViewer) && (
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              {isViewer ? (
                <>
                  <button
                    type="button"
                    disabled
                    title="Viewer রোলে আরও দেখুন লক করা আছে"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-slate-200 text-slate-500 border border-slate-300 text-sm font-bold cursor-not-allowed opacity-80"
                  >
                    <Lock className="h-4 w-4" />
                    <span>আরও দেখুন (লক • ৫/{matchedResults.length})</span>
                  </button>

                  <button
                    type="button"
                    disabled
                    title="Viewer রোলে সবগুলো দেখুন লক করা আছে"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-slate-100 text-slate-500 border border-slate-300 text-sm font-bold cursor-not-allowed opacity-80"
                  >
                    <Lock className="h-4 w-4" />
                    <span>সবগুলো দেখুন (লক)</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + ITEMS_PER_PAGE)}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold shadow-md shadow-emerald-700/20 active:scale-98 transition cursor-pointer"
                  >
                    <ChevronDown className="h-4 w-4" />
                    <span>
                      আরও {Math.min(remainingCount, ITEMS_PER_PAGE)}টি কার্ড দেখুন (বাকি{" "}
                      {remainingCount} জন)
                    </span>
                  </button>

                  {remainingCount > ITEMS_PER_PAGE && (
                    <button
                      type="button"
                      onClick={() => setVisibleCount(matchedResults.length)}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 text-sm font-bold shadow-xs active:scale-98 transition cursor-pointer"
                    >
                      <Layers className="h-4 w-4 text-emerald-600" />
                      <span>সবগুলো দেখুন ({matchedResults.length} জন)</span>
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </>
      )}

      {(printVoter || (printBatchVoters && printBatchVoters.length > 0)) && (
        <MiniPrintModal
          voter={printVoter || printBatchVoters![0]}
          voters={printBatchVoters || undefined}
          notesByUid={cardNotes}
          areaName={activeAreaName}
          onClose={() => {
            setPrintVoter(null);
            setPrintBatchVoters(null);
          }}
        />
      )}

      {/* ভিজ্যুয়াল ফ্যামিলি ট্রি (বংশলতিকা) পপ-আপ মোডাল */}
      {selectedFamilyRoot && (
        <div
          onClick={() => setSelectedFamilyRootUid(null)}
          className="fixed inset-0 z-50 bg-slate-900/65 flex items-center justify-center p-2 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-none max-h-[92vh] overflow-hidden rounded-3xl bg-white border border-emerald-200 shadow-2xl flex flex-col"
          >
            <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-800 px-5 py-4 text-white flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 mb-1">
                  <HeartHandshake className="h-4 w-4" />
                  <span>ভিজ্যুয়াল ফ্যামিলি ট্রি (বংশতালিকা)</span>
                </div>
                <h3 className="text-base sm:text-lg font-extrabold leading-snug">
                  {selectedFamilyRoot.voter.name} এর পরিবার
                </h3>
                <p className="text-xs text-emerald-100/90 mt-0.5">
                  ঠিকানা: {selectedFamilyRoot.voter.address}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedFamilyRootUid(null)}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white transition cursor-pointer shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-3 sm:p-5 overflow-y-auto bg-gradient-to-b from-[#eef8f3] to-[#f8fcfa] space-y-2">
              {(() => {
                const parents = activeFamilyRelations.filter(
                  (r) => r.relation === "বাবা" || r.relation === "মা"
                );
                const sameGen = activeFamilyRelations.filter(
                  (r) =>
                    r.relation === "আপন ভাই / বোন" ||
                    r.relation === "সম্ভাব্য বোন / ভাই" ||
                    r.relation === "সম্ভাব্য ভাই / বোন" ||
                    r.relation === "স্বামী / স্ত্রী"
                );
                const children = activeFamilyRelations.filter(
                  (r) => r.relation === "সন্তান"
                );

                const renderNodeCard = (
                  v: VoterWithSource,
                  nodeUid: string,
                  roleLabel: RelationType | "নির্বাচিত ভোটার",
                  theme: "parent" | "root" | "ownSibling" | "possibleSibling" | "child",
                  keyStr: string
                ) => {
                  const isNodeCopied = copiedId === keyStr;
                  const styles = {
                    parent:
                      "border-indigo-300 bg-indigo-50/70 ring-1 ring-indigo-200/60",
                    root:
                      "border-2 border-emerald-700 bg-emerald-50/80 ring-2 ring-emerald-600/30 shadow-md",
                    ownSibling:
                      "border-2 border-blue-600 bg-blue-50/35 ring-2 ring-blue-500/20 shadow-xs",
                    possibleSibling:
                      "border-teal-300 bg-teal-50/40 border-dashed hover:border-teal-500",
                    child:
                      "border-amber-300 bg-amber-50/60 hover:border-amber-400",
                  }[theme];

                  const badgeStyles = {
                    parent: "bg-indigo-700 text-white",
                    root: "bg-emerald-700 text-white",
                    ownSibling: "bg-blue-700 text-white",
                    possibleSibling: "bg-teal-700 text-white",
                    child: "bg-amber-600 text-white",
                  }[theme];

                  return (
                    <div
                      key={keyStr}
                      className={`rounded-2xl border bg-white p-3.5 sm:p-4 transition ${styles}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-slate-800 text-white text-[10px] font-bold">
                            #{v.serial}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${badgeStyles}`}
                          >
                            {roleLabel}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {canInteractCards && (
                            <button
                              type="button"
                              onClick={() => onToggleStar(nodeUid)}
                              className={`inline-flex items-center justify-center rounded-lg border p-1.5 transition cursor-pointer ${
                                v.isStarred
                                  ? "border-amber-400 bg-amber-400 text-white"
                                  : "border-amber-200 bg-white text-amber-500 hover:border-amber-400 hover:bg-amber-50"
                              }`}
                              title={
                                v.isStarred
                                  ? "গুরুত্বপূর্ণ তালিকা থেকে সরান"
                                  : "গুরুত্বপূর্ণ তালিকায় সেভ করুন"
                              }
                            >
                              <Star
                                className={`h-3 w-3 ${
                                  v.isStarred ? "fill-white text-white" : ""
                                }`}
                              />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setPrintBatchVoters(null);
                              setPrintVoter(v);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2 py-1.5 text-[11px] font-bold text-teal-800 hover:border-teal-400 hover:bg-teal-600 hover:text-white transition cursor-pointer"
                            title="Custom ও Share Mini Print"
                          >
                            <Printer className="h-3 w-3" />
                            <span>প্রিন্ট</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleCopy(v, keyStr)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                              isNodeCopied
                                ? "border-emerald-700 bg-emerald-700 text-white"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-emerald-600 hover:text-white"
                            }`}
                          >
                            {isNodeCopied ? (
                              <Check className="h-3 w-3" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>কপি</span>
                          </button>
                        </div>
                      </div>

                      <h4 className="mt-2 text-sm sm:text-base font-extrabold text-slate-900 break-words">
                        {v.name}
                      </h4>

                      {canInteractCards && (
                        <div className="mt-2.5">
                          <button
                            type="button"
                            onClick={() => onToggleSerialGiven(nodeUid)}
                            className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                              v.isSerialGiven
                                ? "border-emerald-600 bg-emerald-600 text-white shadow-2xs"
                                : "border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-50"
                            }`}
                          >
                            <CheckCircle2
                              className={`h-3.5 w-3.5 ${
                                v.isSerialGiven ? "text-white" : "text-emerald-600"
                              }`}
                            />
                            <span>
                              {v.isSerialGiven
                                ? "✓ সিরিয়াল দেওয়া হয়েছে"
                                : "সিরিয়াল দেওয়া হয়েছে মার্ক করুন"}
                            </span>
                          </button>
                        </div>
                      )}

                      <div className="mt-2.5 grid grid-cols-1 2xl:grid-cols-2 gap-1.5">
                        <div className="rounded-xl border border-slate-200/90 bg-[#f7faf8] px-2.5 py-1.5">
                          <span className="block text-[10px] font-semibold text-slate-500">
                            পিতা / স্বামী
                          </span>
                          <span className="text-xs font-bold text-slate-800 break-words">
                            {v.fatherName || "-"}
                          </span>
                        </div>

                        <div className="rounded-xl border border-slate-200/90 bg-[#f7faf8] px-2.5 py-1.5">
                          <span className="block text-[10px] font-semibold text-slate-500">
                            মাতার নাম
                          </span>
                          <span className="text-xs font-bold text-slate-800 break-words">
                            {v.motherName || "-"}
                          </span>
                        </div>
                      </div>

                      <div className="mt-2 pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-700">
                        <span>
                          <span className="text-slate-500">পেশা:</span>{" "}
                          <strong className="font-bold">{v.occupation || "-"}</strong>
                        </span>
                        <span>
                          <span className="text-slate-500">জন্ম:</span>{" "}
                          <strong className="font-bold">{v.dob || "-"}</strong>
                        </span>
                      </div>

                      {v.address && (
                        <div className="mt-2 rounded-xl border border-emerald-200/70 bg-emerald-50/60 px-2.5 py-1.5 text-[11px] text-slate-800 leading-relaxed break-words">
                          <span className="text-slate-500 font-normal">ঠিকানা: </span>
                          <span className="font-medium">{v.address}</span>
                        </div>
                      )}
                    </div>
                  );
                };

                return (
                  <div className="flex flex-col items-center">
                    <div className="w-full">
                      <p className="text-center text-[11px] font-extrabold uppercase tracking-wider text-indigo-800 mb-2">
                        প্রজন্ম ১ • পিতা ও মাতা
                      </p>
                      {parents.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2.5">
                          {parents.map((p, idx) => {
                            const pUid = p.voter._uid || `parent-${idx}`;
                            return renderNodeCard(
                              p.voter,
                              pUid,
                              p.relation,
                              "parent",
                              `tree-parent-${idx}-${pUid}`
                            );
                          })}
                        </div>
                      ) : (
                        <div className="rounded-2xl border border-dashed border-indigo-300 bg-indigo-50/40 px-4 py-2.5 text-center text-xs text-slate-700">
                          <span className="font-bold text-indigo-900">পিতা/স্বামী:</span>{" "}
                          {selectedFamilyRoot.voter.fatherName} &nbsp;|&nbsp;{" "}
                          <span className="font-bold text-indigo-900">মাতা:</span>{" "}
                          {selectedFamilyRoot.voter.motherName}
                        </div>
                      )}
                    </div>

                    <div className="h-6 w-0.5 bg-emerald-400 my-1" />

                    <div className="w-full">
                      <p className="text-center text-[11px] font-extrabold uppercase tracking-wider text-emerald-800 mb-2">
                        প্রজন্ম ২ • মূল ভোটার, স্বামী/স্ত্রী ও ভাই-বোন ({sameGen.length + 1} জন)
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2.5">
                        {renderNodeCard(
                          selectedFamilyRoot.voter,
                          selectedFamilyRoot.uid,
                          "নির্বাচিত ভোটার",
                          "root",
                          `tree-root-${selectedFamilyRoot.uid}`
                        )}
                        {sameGen.map((s, idx) => {
                          const sUid = s.voter._uid || `sib-${idx}`;
                          const nodeTheme =
                            s.relation === "আপন ভাই / বোন"
                              ? "ownSibling"
                              : "possibleSibling";
                          return renderNodeCard(
                            s.voter,
                            sUid,
                            s.relation,
                            nodeTheme,
                            `tree-sib-${idx}-${sUid}`
                          );
                        })}
                      </div>
                    </div>

                    {children.length > 0 && (
                      <>
                        <div className="h-6 w-0.5 bg-amber-400 my-1" />
                        <div className="w-full">
                          <p className="text-center text-[11px] font-extrabold uppercase tracking-wider text-amber-800 mb-2">
                            প্রজন্ম ৩ • সন্তানগণ ({children.length} জন)
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2.5">
                            {children.map((c, idx) => {
                              const cUid = c.voter._uid || `child-${idx}`;
                              return renderNodeCard(
                                c.voter,
                                cUid,
                                "সন্তান",
                                "child",
                                `tree-child-${idx}-${cUid}`
                              );
                            })}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
