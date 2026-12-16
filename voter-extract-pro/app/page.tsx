"use client";

import { useState, useEffect, useMemo } from "react";
import { Sparkles, AlertCircle, FileText, Loader2, ShieldCheck } from "lucide-react";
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

export type VoterWithSource = VoterRecord & {
  _uid?: string;
  sourceFile?: string;
  isStarred?: boolean;
  isSerialGiven?: boolean;
};

const PIN_STORAGE_KEY = "voter_extract_app_pin";
const ADMIN_PIN = (process.env.NEXT_PUBLIC_ADMIN_PIN || "2026").trim();
const ADMIN_AUTH_KEY = "voter_extract_admin_verified";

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

  const [activeFileLabel, setActiveFileLabel] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState<boolean>(true);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [status, setStatus] = useState<ProcessingStatus>({
    stage: "idle",
    currentPage: 0,
    totalPages: 0,
    message: "",
  });

  // প্রাইভেসি পিন লক স্টেট
  const [savedPin, setSavedPin] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [showPinModal, setShowPinModal] = useState<boolean>(false);

  const activeArea = useMemo(() => {
    return areas.find((a) => a.id === activeAreaId) || areas[0];
  }, [areas, activeAreaId]);

  const voters = activeArea?.voters || [];
  const loadedFiles = activeArea?.loadedFiles || [];
  const rawText = activeArea?.rawText || "";

  const ensureAdminAccess = (): boolean => {
    if (isAdmin) return true;
    if (typeof window === "undefined") return false;
    const entered = window.prompt(
      "শুধুমাত্র অ্যাডমিন ফাইল আপলোড, যোগ বা ডিলিট করতে পারবেন। অ্যাডমিন পিন দিন:"
    );
    if (entered && entered.trim() === ADMIN_PIN) {
      window.localStorage.setItem(ADMIN_AUTH_KEY, "true");
      setIsAdmin(true);
      setError(null);
      return true;
    }
    setError("ভুল অ্যাডমিন পিন! আপনি শুধুমাত্র ডেটা দেখতে, সার্চ করতে ও সিরিয়াল মার্ক করতে পারবেন।");
    return false;
  };

  // ০. অফলাইন সাপোর্টের জন্য Service Worker রেজিস্টার করা
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((err) => {
        console.error("SW registration failed:", err);
      });
    }
  }, []);

  // ১. পিন লক, অ্যাডমিন স্ট্যাটাস, ক্লাউড/লোকাল ডেটা রিস্টোর ও রিয়েলটাইম সিঙ্ক
  useEffect(() => {
    let mounted = true;
    let unsubscribe = () => {};

    if (typeof window !== "undefined") {
      if (window.localStorage.getItem(ADMIN_AUTH_KEY) === "true") {
        setIsAdmin(true);
      }
      const existingPin = window.localStorage.getItem(PIN_STORAGE_KEY);
      if (existingPin && /^\d{4}$/.test(existingPin)) {
        setSavedPin(existingPin);
        setIsLocked(true);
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
        saveVoterSession({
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

      unsubscribe = subscribeToAreaChanges((remoteArea) => {
        if (!mounted) return;
        setAreas((prev) => {
          const exists = prev.some((a) => a.id === remoteArea.id);
          const next = exists
            ? prev.map((a) => (a.id === remoteArea.id ? remoteArea : a))
            : [...prev, remoteArea];
          saveVoterSession({
            areas: next,
            activeAreaId,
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

  // ২. কোনো এলাকার ভোটার বা ফাইল পরিবর্তন হলে সামান্য ডিলে দিয়ে IndexedDB-তে সেভ করা
  useEffect(() => {
    if (isRestoring) return;

    const timer = setTimeout(() => {
      const hasAnyData = areas.some(
        (a) => a.voters.length > 0 || a.loadedFiles.length > 0
      );
      if (!hasAnyData && areas.length === 1) {
        clearVoterSession();
      } else {
        saveVoterSession({
          areas,
          activeAreaId,
          updatedAt: Date.now(),
        });
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [areas, activeAreaId, isRestoring]);

  const updateActiveArea = (updater: (area: AreaWorkspace) => AreaWorkspace) => {
    setAreas((prev) =>
      prev.map((a) => (a.id === activeArea.id ? updater(a) : a))
    );
  };

  const handleAddArea = () => {
    if (!ensureAdminAccess()) return;
    const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newArea = createDefaultArea(areas.length + 1, suffix);
    setAreas((prev) => [...prev, newArea]);
    setActiveAreaId(newArea.id);
    setError(null);
    pushSingleAreaToCloud(newArea);
  };

  const handleRenameArea = (areaId: string, newName: string) => {
    if (!ensureAdminAccess()) return;
    const trimmed = newName.trim();
    if (!trimmed) return;
    setAreas((prev) => {
      const next = prev.map((a) => (a.id === areaId ? { ...a, name: trimmed } : a));
      const target = next.find((a) => a.id === areaId);
      if (target) pushSingleAreaToCloud(target);
      return next;
    });
  };

  const handleDeleteArea = (areaId: string) => {
    if (!ensureAdminAccess()) return;
    setAreas((prev) => {
      const filtered = prev.filter((a) => a.id !== areaId);
      if (filtered.length === 0) {
        const fresh = createDefaultArea(1);
        setActiveAreaId(fresh.id);
        return [fresh];
      }
      if (activeAreaId === areaId) {
        setActiveAreaId(filtered[0].id);
      }
      return filtered;
    });
    setError(null);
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

  const handleFilesProcess = async (files: File[], append = false) => {
    if (!ensureAdminAccess()) return;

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

    let mergedVoters: VoterWithSource[] = append ? [...voters] : [];
    let updatedFileNames = append ? [...loadedFiles] : [];
    let combinedRawText = append ? rawText : "";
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
            _uid: `${activeArea.id}-${currentFile.name}-${newVoter.voterNo}-${newVoter.serial}-${batchStamp}-${vIdx}`,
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
        await pushSingleAreaToCloud({
          ...activeArea,
          voters: mergedVoters,
          loadedFiles: updatedFileNames,
          rawText: combinedRawText,
        });
      }

      setStatus({ stage: "done", currentPage: 0, totalPages: 0, message: "" });
    } catch (err) {
      console.error(err);
      setError("ফাইল প্রসেস করতে সমস্যা হয়েছে। সঠিক PDF, ছবি, Excel বা Word ফাইল আপলোড করুন।");
      setStatus({ stage: "error", currentPage: 0, totalPages: 0, message: "" });
    }
  };

  const handleRemoveFile = (fileNameToRemove: string) => {
    if (!ensureAdminAccess()) return;
    updateActiveArea((area) => {
      const remainingFiles = area.loadedFiles.filter((f) => f !== fileNameToRemove);
      const remainingVoters = area.voters.filter((v) => v.sourceFile !== fileNameToRemove);
      const nextArea: AreaWorkspace = {
        ...area,
        loadedFiles: remainingFiles,
        voters: remainingVoters,
        rawText: remainingFiles.length === 0 ? "" : area.rawText,
      };
      pushSingleAreaToCloud(nextArea);
      return nextArea;
    });
    setError(null);
  };

  const handleRemoveVoter = (uid: string) => {
    if (!ensureAdminAccess()) return;
    updateActiveArea((area) => {
      const nextArea: AreaWorkspace = {
        ...area,
        voters: area.voters.filter((v) => v._uid !== uid),
      };
      pushSingleAreaToCloud(nextArea);
      return nextArea;
    });
  };

  const handleToggleStar = (uid: string) => {
    updateActiveArea((area) => ({
      ...area,
      voters: area.voters.map((v) =>
        v._uid === uid ? { ...v, isStarred: !v.isStarred } : v
      ),
    }));
  };

  const handleToggleSerialGiven = (uid: string) => {
    updateActiveArea((area) => ({
      ...area,
      voters: area.voters.map((v) =>
        v._uid === uid ? { ...v, isSerialGiven: !v.isSerialGiven } : v
      ),
    }));
  };

  const handleClearCurrentArea = () => {
    if (!ensureAdminAccess()) return;
    updateActiveArea((area) => {
      const cleared: AreaWorkspace = {
        ...area,
        voters: [],
        loadedFiles: [],
        rawText: "",
      };
      pushSingleAreaToCloud(cleared);
      return cleared;
    });
    setError(null);
  };

  if (isLocked && savedPin) {
    return (
      <PinLockScreen
        savedPin={savedPin}
        onUnlock={() => setIsLocked(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#dff0e7] via-[#eaf5ef] to-[#d9ece3] text-slate-900 relative overflow-x-hidden selection:bg-emerald-700 selection:text-white">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-gradient-to-b from-emerald-800/12 to-transparent" />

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

      <main className="max-w-7xl mx-auto px-3.5 sm:px-6 pb-16 relative z-10">
        {isRestoring ? (
          <div className="flex flex-col items-center justify-center pt-24 pb-16 text-emerald-900">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-700 mb-3" />
            <p className="text-sm font-semibold">আগের সেভ করা ডেটা লোড হচ্ছে...</p>
          </div>
        ) : (
          <>
            {voters.length === 0 && loadedFiles.length === 0 && (
              <>
                {isAdmin ? (
                  <>
                    <div className="text-center max-w-2xl mx-auto pt-8 sm:pt-14 mb-8 sm:mb-10">
                      <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-900 text-emerald-100 text-xs font-semibold shadow-sm mb-4">
                        <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                        <span>মাল্টি-ফরম্যাট বাংলা ভোটার সার্চ ও ডেটা ফাইন্ডার</span>
                      </div>

                      <h1 className="text-2xl sm:text-5xl font-extrabold text-slate-900 leading-tight mb-3 sm:mb-4">
                        PDF, Excel বা Word থেকে যেকোনো{" "}
                        <span className="bg-gradient-to-r from-emerald-700 to-teal-700 bg-clip-text text-transparent">
                          মানুষের তথ্য খুঁজুন
                        </span>
                      </h1>

                      <p className="text-slate-700 text-sm sm:text-lg leading-relaxed">
                        ভোটার তালিকার PDF, ছবি, Excel অথবা Word (.docx) ফাইল একসাথে আপলোড করুন। প্রতিটি এলাকার ফাইল আলাদা ট্যাবে সুরক্ষিত থাকবে।
                      </p>
                    </div>

                    <UploadZone
                      onFilesSelect={(files) => handleFilesProcess(files, false)}
                      status={status}
                      fileName={activeFileLabel}
                    />
                  </>
                ) : (
                  <div className="max-w-2xl mx-auto mt-10 rounded-3xl border border-emerald-300 bg-white/95 p-7 text-center shadow-md">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold mb-3">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                      <span>শেয়ার্ড ভোটার ড্যাশবোর্ড</span>
                    </div>
                    <h2 className="text-lg sm:text-xl font-extrabold text-emerald-950 mb-1.5">
                      অ্যাডমিনের আপলোড করা ভোটার লিস্ট এখানে দেখাবে
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 mb-5">
                      আপনার আলাদা করে কোনো ফাইল আপলোড করতে হবে না। লিস্ট যুক্ত হলে সরাসরি সার্চ, ফ্যামিলি ট্রি ও সিরিয়াল মার্ক করতে পারবেন।
                    </p>
                    <button
                      type="button"
                      onClick={ensureAdminAccess}
                      className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition cursor-pointer"
                    >
                      অ্যাডমিন পিন দিয়ে লগইন করুন
                    </button>
                  </div>
                )}
              </>
            )}

            {error && (
              <div className="max-w-3xl mx-auto mt-6 p-4 rounded-xl bg-amber-50 border border-amber-300 flex items-start gap-3 text-amber-900 text-sm shadow-sm">
                <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <p className="font-medium">{error}</p>
              </div>
            )}

            {(voters.length > 0 || loadedFiles.length > 0 || areas.length > 1 || !isAdmin) && (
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
    </div>
  );
}
