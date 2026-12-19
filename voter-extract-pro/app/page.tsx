"use client";

<<<<<<< HEAD
import { useState, useEffect, useMemo } from "react";
import { Sparkles, AlertCircle, FileText, Loader2 } from "lucide-react";
=======
import { useState, useEffect, useMemo, useRef } from "react";
import {
  AlertCircle,
  FileText,
  Loader2,
  ShieldCheck,
  X,
  Lock,
  Megaphone,
  Sparkles,
} from "lucide-react";
>>>>>>> 23d15ca7b4cd25c122e3c71b5aca7d8cbf2dfa17
import Navbar from "@/components/Navbar";
import UploadZone from "@/components/UploadZone";
import VoterSearchDashboard from "@/components/VoterSearchDashboard";
import { PinLockScreen, PinSetupModal } from "@/components/PinLockModal";
import { VoterRecord, ProcessingStatus } from "@/types/voter";
import { extractVotersFromPDF } from "@/lib/pdfParser";
import {
  AreaWorkspace,
  saveVoterSession,
  loadVoterSession,
  clearVoterSession,
  pushSingleAreaToCloud,
  pullAllAreasFromCloud,
  subscribeToAreaChanges,
} from "@/lib/voterStorage";
import { useIdleAutoLock } from "@/hooks/useIdleAutoLock";
import { analyzeAreaDataQuality } from "@/lib/dataQuality";

export type VoterWithSource = VoterRecord & {
  _uid?: string;
  sourceFile?: string;
  isStarred?: boolean;
  isSerialGiven?: boolean;
};

const PIN_STORAGE_KEY = "voter_extract_app_pin";
const ADMIN_PIN = (process.env.NEXT_PUBLIC_ADMIN_PIN || "2026").trim();
const ADMIN_SESSION_EXPIRY_KEY = "voter_extract_admin_expiry";
const ADMIN_SESSION_DURATION_MS = 10 * 60 * 1000; // ১০ মিনিট
const AUTO_REFRESH_INTERVAL_MS = 35 * 1000; // প্রতি ৩৫ সেকেন্ডে অটো সিঙ্ক
const CLOUD_PUSH_DEBOUNCE_MS = 400; // দ্রুত পরপর ক্লিকে ক্লাউড চাপ কমানো
const WELCOME_POPUP_SESSION_KEY = "voter_extract_welcome_seen";

const SCROLL_NOTICE_TEXT =
  "নোটিশ: সিরিয়াল দেওয়ার পর অবশ্যই ✓ সিরিয়াল দেওয়া হয়েছে মার্ক করুন • পরিবারের অন্য সদস্যদের দেখতে কার্ডের ফ্যামিলি ট্রি চাপুন • নতুন লিস্ট অটো আপডেট হয়।";

function createDefaultArea(index = 1, uniqueSuffix?: string): AreaWorkspace {
  const idPart = uniqueSuffix ? `${index}_${uniqueSuffix}` : `${index}`;
  return {
    id: `area_${idPart}`,
    name: `এলাকা ${index}`,
    voters: [],
    loadedFiles: [],
    rawText: "",
  };
}

export default function HomePage() {
  const initialArea = useMemo(() => createDefaultArea(1), []);
  const [areas, setAreas] = useState<AreaWorkspace[]>([initialArea]);
  const [activeAreaId, setActiveAreaId] = useState<string>(initialArea.id);

  const areasRef = useRef<AreaWorkspace[]>(areas);
  const activeAreaIdRef = useRef<string>(activeAreaId);
  areasRef.current = areas;
  activeAreaIdRef.current = activeAreaId;

  const pendingCloudPushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queuedCloudAreaRef = useRef<AreaWorkspace | null>(null);

  const [activeFileLabel, setActiveFileLabel] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState<boolean>(true);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [showUploadBox, setShowUploadBox] = useState<boolean>(false);
  const [status, setStatus] = useState<ProcessingStatus>({
    stage: "idle",
    currentPage: 0,
    totalPages: 0,
    message: "",
  });

  // ইউজার ওয়েলকাম পপ-আপ স্টেট
  const [showWelcomePopup, setShowWelcomePopup] = useState<boolean>(false);

  // সুন্দর Admin PIN Modal স্টেট
  const [showAdminPinModal, setShowAdminPinModal] = useState<boolean>(false);
  const [adminPinInput, setAdminPinInput] = useState<string>("");
  const [adminPinError, setAdminPinError] = useState<string | null>(null);
  const pendingAdminActionRef = useRef<(() => void) | null>(null);

  // প্রাইভেসি পিন লক স্টেট
  const [savedPin, setSavedPin] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [showPinModal, setShowPinModal] = useState<boolean>(false);

<<<<<<< HEAD
  // ইনঅ্যাক্টিভ থাকলে অটো-লক (পিন সেট থাকলে)
  useIdleAutoLock({
    enabled: Boolean(savedPin) && !isLocked,
    timeoutMs: 10 * 60 * 1000,
    onLock: () => setIsLocked(true),
  });

  // ডাটা কোয়ালিটি সামারি (ডুপ্লিকেট ও মিসিং ফিল্ড)
  const qualityReport = useMemo(() => analyzeAreaDataQuality(voters), [voters]);

  // ০. অফলাইন সাপোর্টের জন্য Service Worker রেজিস্টার করা
=======
  const activeArea = useMemo(() => {
    return areas.find((a) => a.id === activeAreaId) || areas[0];
  }, [areas, activeAreaId]);

  const voters = activeArea?.voters || [];
  const loadedFiles = activeArea?.loadedFiles || [];
  const rawText = activeArea?.rawText || "";

  const scheduleCloudPush = (area: AreaWorkspace, immediate = false) => {
    queuedCloudAreaRef.current = area;
    if (pendingCloudPushTimerRef.current) {
      clearTimeout(pendingCloudPushTimerRef.current);
      pendingCloudPushTimerRef.current = null;
    }

    if (immediate) {
      const target = queuedCloudAreaRef.current;
      queuedCloudAreaRef.current = null;
      if (target) void pushSingleAreaToCloud(target);
      return;
    }

    pendingCloudPushTimerRef.current = setTimeout(() => {
      const target = queuedCloudAreaRef.current;
      queuedCloudAreaRef.current = null;
      pendingCloudPushTimerRef.current = null;
      if (target) void pushSingleAreaToCloud(target);
    }, CLOUD_PUSH_DEBOUNCE_MS);
  };

  useEffect(() => {
    return () => {
      if (pendingCloudPushTimerRef.current) {
        clearTimeout(pendingCloudPushTimerRef.current);
      }
      if (queuedCloudAreaRef.current) {
        void pushSingleAreaToCloud(queuedCloudAreaRef.current);
      }
    };
  }, []);

  const handleCloseWelcomePopup = () => {
    setShowWelcomePopup(false);
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(WELCOME_POPUP_SESSION_KEY, "true");
    }
  };

  const checkAdminValid = (): boolean => {
    if (typeof window === "undefined") return false;
    const rawExpiry = window.localStorage.getItem(ADMIN_SESSION_EXPIRY_KEY);
    const expiry = rawExpiry ? Number(rawExpiry) : 0;
    if (expiry > Date.now()) {
      return true;
    }
    window.localStorage.removeItem(ADMIN_SESSION_EXPIRY_KEY);
    setIsAdmin(false);
    return false;
  };

  const runWithAdmin = (action: () => void) => {
    if (checkAdminValid()) {
      setIsAdmin(true);
      action();
      return;
    }
    pendingAdminActionRef.current = action;
    setAdminPinInput("");
    setAdminPinError(null);
    setShowAdminPinModal(true);
  };

  const handleConfirmAdminPin = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (adminPinInput.trim() === ADMIN_PIN) {
      const nextExpiry = Date.now() + ADMIN_SESSION_DURATION_MS;
      if (typeof window !== "undefined") {
        window.localStorage.setItem(ADMIN_SESSION_EXPIRY_KEY, String(nextExpiry));
      }
      setIsAdmin(true);
      setShowAdminPinModal(false);
      setAdminPinInput("");
      setAdminPinError(null);
      setError(null);

      const actionToRun = pendingAdminActionRef.current;
      pendingAdminActionRef.current = null;
      if (actionToRun) {
        actionToRun();
      }
    } else {
      setAdminPinError("ভুল অ্যাডমিন পিন! সঠিক পিন দিন।");
    }
  };

  const syncFromCloudQuietly = async () => {
    if (queuedCloudAreaRef.current || pendingCloudPushTimerRef.current) return;
    const cloudAreas = await pullAllAreasFromCloud();
    if (!cloudAreas || cloudAreas.length === 0) return;

    const currentAreas = areasRef.current;
    const currentActiveId = activeAreaIdRef.current;

    const currentSignature = currentAreas
      .map(
        (a) =>
          `${a.id}:${a.name}:${a.loadedFiles.length}:${a.voters.length}:${a.voters
            .map((v) => `${v._uid || v.voterNo}:${v.isStarred ? 1 : 0}:${v.isSerialGiven ? 1 : 0}`)
            .join(",")}`
      )
      .join("|");

    const cloudSignature = cloudAreas
      .map(
        (a) =>
          `${a.id}:${a.name}:${a.loadedFiles.length}:${a.voters.length}:${a.voters
            .map((v) => `${v._uid || v.voterNo}:${v.isStarred ? 1 : 0}:${v.isSerialGiven ? 1 : 0}`)
            .join(",")}`
      )
      .join("|");

    if (currentSignature !== cloudSignature) {
      setAreas(cloudAreas);
      const nextActiveId = cloudAreas.some((a) => a.id === currentActiveId)
        ? currentActiveId
        : cloudAreas[0].id;
      setActiveAreaId(nextActiveId);
      void saveVoterSession({
        areas: cloudAreas,
        activeAreaId: nextActiveId,
        updatedAt: Date.now(),
      });
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      if (!checkAdminValid()) {
        setShowUploadBox(false);
      }
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const refreshTimer = setInterval(() => {
      void syncFromCloudQuietly();
    }, AUTO_REFRESH_INTERVAL_MS);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        void syncFromCloudQuietly();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);

    return () => {
      clearInterval(refreshTimer);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
    };
  }, []);

>>>>>>> 23d15ca7b4cd25c122e3c71b5aca7d8cbf2dfa17
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((err) => {
        console.error("SW registration failed:", err);
      });
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    let unsubscribe = () => {};
    let shouldOpenWelcome = false;

    if (typeof window !== "undefined") {
      setIsAdmin(checkAdminValid());
      const existingPin = window.localStorage.getItem(PIN_STORAGE_KEY);
      if (existingPin && /^\d{4}$/.test(existingPin)) {
        setSavedPin(existingPin);
        setIsLocked(true);
      }
      if (!window.sessionStorage.getItem(WELCOME_POPUP_SESSION_KEY)) {
        shouldOpenWelcome = true;
      }
    }

    (async () => {
      const localSaved = await loadVoterSession();
      const cloudAreas = await pullAllAreasFromCloud();

      if (!mounted) return;

      if (cloudAreas && cloudAreas.length > 0) {
        setAreas(cloudAreas);
        const preferredId =
          localSaved?.activeAreaId && cloudAreas.some((a) => a.id === localSaved.activeAreaId)
            ? localSaved.activeAreaId
            : cloudAreas[0].id;
        setActiveAreaId(preferredId);
        void saveVoterSession({
          areas: cloudAreas,
          activeAreaId: preferredId,
          updatedAt: Date.now(),
        });
      } else if (localSaved && Array.isArray(localSaved.areas) && localSaved.areas.length > 0) {
        setAreas(localSaved.areas);
        const targetId = localSaved.areas.some((a) => a.id === localSaved.activeAreaId)
          ? localSaved.activeAreaId
          : localSaved.areas[0].id;
        setActiveAreaId(targetId);
      }

      setIsRestoring(false);
      if (shouldOpenWelcome) {
        setShowWelcomePopup(true);
      }

      unsubscribe = subscribeToAreaChanges((remoteArea) => {
        if (!mounted) return;
        setAreas((prev) => {
          const exists = prev.some((a) => a.id === remoteArea.id);
          const next = exists
            ? prev.map((a) => (a.id === remoteArea.id ? remoteArea : a))
            : [...prev, remoteArea];
          void saveVoterSession({
            areas: next,
            activeAreaId: activeAreaIdRef.current,
            updatedAt: Date.now(),
          });
          return next;
        });
      });
    })();

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (isRestoring) return;

    const timer = setTimeout(() => {
      const hasAnyData = areas.some(
        (a) => a.voters.length > 0 || a.loadedFiles.length > 0
      );
      if (!hasAnyData && areas.length === 1) {
        void clearVoterSession();
      } else {
        void saveVoterSession({
          areas,
          activeAreaId,
          updatedAt: Date.now(),
        });
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [areas, activeAreaId, isRestoring]);

  const updateActiveArea = (updater: (area: AreaWorkspace) => AreaWorkspace) => {
    const targetId = activeAreaIdRef.current;
    setAreas((prev) => prev.map((a) => (a.id === targetId ? updater(a) : a)));
  };

  const handleAddArea = () => {
    runWithAdmin(() => {
      const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newArea = createDefaultArea(areasRef.current.length + 1, suffix);
      setAreas((prev) => [...prev, newArea]);
      setActiveAreaId(newArea.id);
      setError(null);
      scheduleCloudPush(newArea, true);
    });
  };

  const handleRenameArea = (areaId: string, newName: string) => {
    runWithAdmin(() => {
      const trimmed = newName.trim();
      if (!trimmed) return;
      const next = areasRef.current.map((a) =>
        a.id === areaId ? { ...a, name: trimmed } : a
      );
      setAreas(next);
      const target = next.find((a) => a.id === areaId);
      if (target) scheduleCloudPush(target, true);
    });
  };

  const handleDeleteArea = (areaId: string) => {
    runWithAdmin(() => {
      setAreas((prev) => {
        const filtered = prev.filter((a) => a.id !== areaId);
        if (filtered.length === 0) {
          const fresh = createDefaultArea(1);
          setActiveAreaId(fresh.id);
          return [fresh];
        }
        if (activeAreaIdRef.current === areaId) {
          setActiveAreaId(filtered[0].id);
        }
        return filtered;
      });
      setError(null);
    });
  };

  const handleSavePin = (newPin: string) => {
    window.localStorage.setItem(PIN_STORAGE_KEY, newPin);
    setSavedPin(newPin);
  };

  const handleRemovePin = () => {
    window.localStorage.removeItem(PIN_STORAGE_KEY);
    setSavedPin(null);
    setIsLocked(false);
  };

  const processFilesInternal = async (files: File[], append = false) => {
    const validFiles = files.filter((f) => {
      const name = f.name.toLowerCase();
      return (
        f.type === "application/pdf" ||
        f.type.startsWith("image/") ||
        name.endsWith(".xlsx") ||
        name.endsWith(".xls") ||
        name.endsWith(".csv") ||
        name.endsWith(".docx")
      );
    });

    if (validFiles.length === 0) {
      setError("দয়া করে PDF, ছবি (JPG/PNG), Excel (.xlsx/.csv) অথবা Word (.docx) ফাইল আপলোড করুন।");
      return;
    }

    setError(null);

    const currentAreaSnapshot =
      areasRef.current.find((a) => a.id === activeAreaIdRef.current) || areasRef.current[0];

    let mergedVoters: VoterWithSource[] = append ? [...currentAreaSnapshot.voters] : [];
    let updatedFileNames = append ? [...currentAreaSnapshot.loadedFiles] : [];
    let combinedRawText = append ? currentAreaSnapshot.rawText : "";
    const batchStamp = Date.now();

    try {
      for (let i = 0; i < validFiles.length; i++) {
        const currentFile = validFiles[i];
        const label = `(${i + 1}/${validFiles.length}) ${currentFile.name}`;
        setActiveFileLabel(label);

        const result = await extractVotersFromPDF(currentFile, (progressStatus) => {
          setStatus(progressStatus);
        });

        combinedRawText += `\n=== ${currentFile.name} ===\n` + result.rawText;

        const existingVoterNos = new Set(
          mergedVoters.map((v) => v.voterNo).filter((no) => no !== "-" && no !== "অস্পষ্ট")
        );

        result.voters.forEach((newVoter, vIdx) => {
          if (
            newVoter.voterNo !== "-" &&
            newVoter.voterNo !== "অস্পষ্ট" &&
            existingVoterNos.has(newVoter.voterNo)
          ) {
            return;
          }
          if (newVoter.voterNo !== "-" && newVoter.voterNo !== "অস্পষ্ট") {
            existingVoterNos.add(newVoter.voterNo);
          }
          mergedVoters.push({
            ...newVoter,
            _uid: `${currentAreaSnapshot.id}-${currentFile.name}-${newVoter.voterNo}-${newVoter.serial}-${batchStamp}-${vIdx}`,
            sourceFile: currentFile.name,
            isStarred: false,
            isSerialGiven: false,
          });
        });

        if (!updatedFileNames.includes(currentFile.name)) {
          updatedFileNames.push(currentFile.name);
        }

        const nextVoters = [...mergedVoters];
        const nextFiles = [...updatedFileNames];
        const nextRaw = combinedRawText;

        updateActiveArea((area) => ({
          ...area,
          voters: nextVoters,
          loadedFiles: nextFiles,
          rawText: nextRaw,
        }));
      }

      if (mergedVoters.length === 0) {
        setError(
          "ফাইল থেকে টেক্সট পড়া গেছে, তবে ফরম্যাট ভিন্ন হওয়ায় স্বয়ংক্রিয়ভাবে ভোটার আলাদা করা যায়নি। নিচে Raw Text দেখুন।"
        );
      } else {
        scheduleCloudPush(
          {
            ...currentAreaSnapshot,
            voters: mergedVoters,
            loadedFiles: updatedFileNames,
            rawText: combinedRawText,
          },
          true
        );
      }

      setShowUploadBox(false);
      setStatus({ stage: "done", currentPage: 0, totalPages: 0, message: "" });
    } catch (err) {
      console.error(err);
      setError("ফাইল প্রসেস করতে সমস্যা হয়েছে। সঠিক PDF, ছবি, Excel বা Word ফাইল আপলোড করুন।");
      setStatus({ stage: "error", currentPage: 0, totalPages: 0, message: "" });
    }
  };

  const handleFilesProcess = async (files: File[], append = false) => {
    runWithAdmin(() => {
      void processFilesInternal(files, append);
    });
  };

  const handleRemoveFile = (fileNameToRemove: string) => {
    runWithAdmin(() => {
      updateActiveArea((area) => {
        const remainingFiles = area.loadedFiles.filter((f) => f !== fileNameToRemove);
        const remainingVoters = area.voters.filter((v) => v.sourceFile !== fileNameToRemove);
        const nextArea: AreaWorkspace = {
          ...area,
          loadedFiles: remainingFiles,
          voters: remainingVoters,
          rawText: remainingFiles.length === 0 ? "" : area.rawText,
        };
        scheduleCloudPush(nextArea, true);
        return nextArea;
      });
      setError(null);
    });
  };

  const handleRemoveVoter = (uid: string) => {
    runWithAdmin(() => {
      updateActiveArea((area) => {
        const nextArea: AreaWorkspace = {
          ...area,
          voters: area.voters.filter((v) => v._uid !== uid),
        };
        scheduleCloudPush(nextArea, true);
        return nextArea;
      });
    });
  };

  const handleToggleStar = (uid: string) => {
    const targetAreaId = activeAreaIdRef.current;
    let areaToSync: AreaWorkspace | null = null;

    const nextAreas = areasRef.current.map((area) => {
      if (area.id !== targetAreaId) return area;
      const updatedArea: AreaWorkspace = {
        ...area,
        voters: area.voters.map((v) =>
          v._uid === uid ? { ...v, isStarred: !v.isStarred } : v
        ),
      };
      areaToSync = updatedArea;
      return updatedArea;
    });

    setAreas(nextAreas);
    if (areaToSync) {
      scheduleCloudPush(areaToSync, false);
    }
  };

  const handleToggleSerialGiven = (uid: string) => {
    const targetAreaId = activeAreaIdRef.current;
    let areaToSync: AreaWorkspace | null = null;

    const nextAreas = areasRef.current.map((area) => {
      if (area.id !== targetAreaId) return area;
      const updatedArea: AreaWorkspace = {
        ...area,
        voters: area.voters.map((v) =>
          v._uid === uid ? { ...v, isSerialGiven: !v.isSerialGiven } : v
        ),
      };
      areaToSync = updatedArea;
      return updatedArea;
    });

    setAreas(nextAreas);
    if (areaToSync) {
      scheduleCloudPush(areaToSync, false);
    }
  };

  const handleClearCurrentArea = () => {
    runWithAdmin(() => {
      updateActiveArea((area) => {
        const cleared: AreaWorkspace = {
          ...area,
          voters: [],
          loadedFiles: [],
          rawText: "",
        };
        scheduleCloudPush(cleared, true);
        return cleared;
      });
      setError(null);
    });
  };

  if (isLocked && savedPin) {
    return (
      <PinLockScreen
        savedPin={savedPin}
        onUnlock={() => setIsLocked(false)}
      />
    );
  }

  const shouldShowSearchDashboard =
    !showUploadBox && (voters.length > 0 || loadedFiles.length > 0 || areas.length > 1 || !isAdmin);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-[#dff0e7] via-[#eaf5ef] to-[#d9ece3] text-slate-900 relative overflow-x-hidden selection:bg-emerald-700 selection:text-white">
      <style jsx global>{`
        @keyframes voterNoticeMarquee {
          0% {
            transform: translateX(0%);
          }
          100% {
            transform: translateX(-50%);
          }
        }
        .voter-marquee-track {
          display: flex;
          width: max-content;
          animation: voterNoticeMarquee 22s linear infinite;
        }
        .voter-marquee-track:hover {
          animation-play-state: paused;
        }
      `}</style>

      {/* ওপরের স্ক্রল নোটিস বার */}
      <div className="sticky top-0 z-40 flex items-center bg-emerald-950 text-emerald-50 border-b border-emerald-800/70 shadow-sm">
        <div className="shrink-0 flex items-center gap-1.5 bg-emerald-900 px-3 py-2 text-xs font-extrabold text-amber-300 border-r border-emerald-800 z-10">
          <Megaphone className="h-3.5 w-3.5 shrink-0" />
          <span>নোটিশ</span>
        </div>
        <div className="overflow-hidden flex-1 py-2">
          <div className="voter-marquee-track text-xs sm:text-sm font-semibold tracking-wide">
            <span className="px-8 whitespace-nowrap">{SCROLL_NOTICE_TEXT}</span>
            <span className="px-8 whitespace-nowrap">{SCROLL_NOTICE_TEXT}</span>
          </div>
        </div>
      </div>

      <div className="pointer-events-none fixed inset-x-0 top-9 h-72 bg-gradient-to-b from-emerald-800/12 to-transparent" />

      <Navbar
        hasPin={Boolean(savedPin)}
        onOpenPinModal={() => setShowPinModal(true)}
        onLockNow={() => setIsLocked(true)}
      />

      {showPinModal && (
        <PinSetupModal
          currentPin={savedPin}
          onSavePin={handleSavePin}
          onRemovePin={handleRemovePin}
          onClose={() => setShowPinModal(false)}
        />
      )}

      {/* ইউজার ঢোকার পর ওয়েলকাম পপ-আপ */}
      {showWelcomePopup && !isRestoring && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl border border-emerald-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-extrabold">
                <Sparkles className="h-3.5 w-3.5 text-emerald-700" />
                <span>নির্দেশনা</span>
              </div>
              <button
                type="button"
                onClick={handleCloseWelcomePopup}
                className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 transition cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 mb-2">
              শেয়ার্ড ভোটার সার্চ প্যানেলে স্বাগতম
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed mb-3">
              নাম, পিতা/স্বামী, ভোটার নম্বর বা ঠিকানা দিয়ে দ্রুত খুঁজুন এবং পরিবারের সদস্যদের দেখতে ফ্যামিলি ট্রি বাটনে চাপুন।
            </p>
            <p className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-2xl px-3.5 py-2 mb-5">
              Developed by Rakib Hasan
            </p>

            <button
              type="button"
              onClick={handleCloseWelcomePopup}
              className="w-full rounded-2xl bg-emerald-700 hover:bg-emerald-800 py-3 text-sm font-extrabold text-white shadow-sm transition cursor-pointer"
            >
              বুঝেছি, শুরু করছি
            </button>
          </div>
        </div>
      )}

      {/* আধুনিক Admin PIN পপ-আপ ডিজাইন */}
      {showAdminPinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl border border-emerald-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-extrabold">
                <Lock className="h-3.5 w-3.5 text-emerald-700" />
                <span>অ্যাডমিন ভেরিফিকেশন</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  pendingAdminActionRef.current = null;
                  setShowAdminPinModal(false);
                  setAdminPinError(null);
                }}
                className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 transition cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h3 className="text-lg font-extrabold text-slate-900 mb-1">
              অ্যাডমিন পিন দিন
            </h3>
            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              ফাইল আপলোড, এলাকা তৈরি বা ডেটা মুছতে পিন দিন। সঠিক পিন দিলে ১০ মিনিট সক্রিয় থাকবে।
            </p>

            <form onSubmit={handleConfirmAdminPin} className="space-y-3">
              <input
                type="password"
                inputMode="numeric"
                autoFocus
                value={adminPinInput}
                onChange={(e) => {
                  setAdminPinInput(e.target.value);
                  if (adminPinError) setAdminPinError(null);
                }}
                placeholder="অ্যাডমিন পিন লিখুন"
                className="w-full rounded-2xl border border-emerald-300 bg-emerald-50/40 px-4 py-3 text-center text-base font-extrabold tracking-widest text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
              />

              {adminPinError && (
                <p className="text-xs font-bold text-rose-600 text-center">
                  {adminPinError}
                </p>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    pendingAdminActionRef.current = null;
                    setShowAdminPinModal(false);
                    setAdminPinError(null);
                  }}
                  className="flex-1 rounded-2xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 py-2.5 text-xs font-extrabold text-white shadow-sm transition cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>কনফার্ম করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <main className="flex-1 w-full max-w-none px-2 sm:px-4 lg:px-6 pb-16 relative z-10">
        {isRestoring ? (
          <div className="flex flex-col items-center justify-center pt-24 pb-16 text-emerald-900">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-700 mb-3" />
            <p className="text-sm font-semibold">আগের সেভ করা ডেটা লোড হচ্ছে...</p>
          </div>
        ) : (
          <>
            {error && (
              <div className="max-w-3xl mx-auto mt-6 p-4 rounded-xl bg-amber-50 border border-amber-300 flex items-start gap-3 text-amber-900 text-sm shadow-sm">
                <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <p className="font-medium">{error}</p>
              </div>
            )}

<<<<<<< HEAD
            {(voters.length > 0 || loadedFiles.length > 0) && (
              <>
                {(qualityReport.duplicates.length > 0 ||
                  qualityReport.missingNameOrNo.length > 0) && (
                  <div className="max-w-6xl mx-auto mt-5 mb-1 px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-semibold flex flex-wrap items-center gap-3">
                    <span>ডাটা কোয়ালিটি:</span>
                    {qualityReport.duplicates.length > 0 && (
                      <span>ডুপ্লিকেট ভোটার নং: {qualityReport.duplicates.length} গ্রুপ</span>
                    )}
                    {qualityReport.missingNameOrNo.length > 0 && (
                      <span>নাম/নং অসম্পূর্ণ: {qualityReport.missingNameOrNo.length} জন</span>
                    )}
                  </div>
                )}

                <VoterSearchDashboard
                  voters={voters}
                  loadedFiles={loadedFiles}
                  status={status}
                  activeFileLabel={activeFileLabel}
                  onAddMoreFiles={(files) => handleFilesProcess(files, true)}
                  onRemoveFile={handleRemoveFile}
                  onRemoveVoter={handleRemoveVoter}
                  onToggleStar={handleToggleStar}
                  onClear={handleClearAll}
                />
              </>
=======
            {shouldShowSearchDashboard ? (
              <VoterSearchDashboard
                voters={voters}
                loadedFiles={loadedFiles}
                status={status}
                activeFileLabel={activeFileLabel}
                areas={areas}
                activeAreaId={activeArea.id}
                onSelectArea={(id) => {
                  setActiveAreaId(id);
                  setError(null);
                }}
                onAddArea={handleAddArea}
                onRenameArea={handleRenameArea}
                onDeleteArea={handleDeleteArea}
                onAddMoreFiles={(files) => handleFilesProcess(files, true)}
                onRemoveFile={handleRemoveFile}
                onRemoveVoter={handleRemoveVoter}
                onToggleStar={handleToggleStar}
                onToggleSerialGiven={handleToggleSerialGiven}
                onClear={handleClearCurrentArea}
              />
            ) : (
              <div className="pt-8 sm:pt-12">
                <div className="flex items-center justify-between max-w-3xl mx-auto mb-4">
                  <p className="text-xs font-bold text-emerald-900">
                    অ্যাডমিন ফাইল আপলোড মোড (১০ মিনিট সক্রিয়)
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowUploadBox(false)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition cursor-pointer"
                  >
                    ← সার্চ পেজে ফিরুন
                  </button>
                </div>

                <UploadZone
                  onFilesSelect={(files) => handleFilesProcess(files, false)}
                  status={status}
                  fileName={activeFileLabel}
                />
              </div>
>>>>>>> 23d15ca7b4cd25c122e3c71b5aca7d8cbf2dfa17
            )}

            {rawText && voters.length === 0 && (
              <div className="max-w-3xl mx-auto mt-6 rounded-xl border border-emerald-300 bg-white/95 p-4 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 mb-2">
                  <FileText className="h-4 w-4 text-emerald-700" />
                  <span>ফাইল থেকে পাওয়া কাঁচা টেক্সট (Raw Text Sample):</span>
                </div>
                <pre className="text-xs text-slate-700 whitespace-pre-wrap max-h-60 overflow-y-auto bg-emerald-50/50 p-3 rounded-lg border border-emerald-200">
                  {rawText.slice(0, 1500)}
                </pre>
              </div>
            )}
          </>
        )}
      </main>

      <footer className="relative z-10 border-t border-emerald-900/10 bg-white/75 backdrop-blur-sm py-3.5 px-4 text-center">
        <p className="text-xs sm:text-sm font-bold text-slate-700">
          Developed by <span className="text-emerald-800 font-extrabold">Rakib Hasan</span>
        </p>
      </footer>
    </div>
  );
}
