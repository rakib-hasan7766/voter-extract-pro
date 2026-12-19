"use client";

import { useState, useEffect, useMemo } from "react";
import { Sparkles, AlertCircle, FileText, Loader2 } from "lucide-react";
import Navbar from "@/components/Navbar";
import UploadZone from "@/components/UploadZone";
import VoterSearchDashboard from "@/components/VoterSearchDashboard";
import { PinLockScreen, PinSetupModal } from "@/components/PinLockModal";
import { VoterRecord, ProcessingStatus } from "@/types/voter";
import { extractVotersFromPDF } from "@/lib/pdfParser";
import {
  saveVoterSession,
  loadVoterSession,
  clearVoterSession,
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

export default function HomePage() {
  const [voters, setVoters] = useState<VoterWithSource[]>([]);
  const [loadedFiles, setLoadedFiles] = useState<string[]>([]);
  const [rawText, setRawText] = useState<string>("");
  const [activeFileLabel, setActiveFileLabel] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState<boolean>(true);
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

  // ইনঅ্যাক্টিভ থাকলে অটো-লক (পিন সেট থাকলে)
  useIdleAutoLock({
    enabled: Boolean(savedPin) && !isLocked,
    timeoutMs: 10 * 60 * 1000,
    onLock: () => setIsLocked(true),
  });

  // ডাটা কোয়ালিটি সামারি (ডুপ্লিকেট ও মিসিং ফিল্ড)
  const qualityReport = useMemo(() => analyzeAreaDataQuality(voters), [voters]);

  // ০. অফলাইন সাপোর্টের জন্য Service Worker রেজিস্টার করা
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((err) => {
        console.error("SW registration failed:", err);
      });
    }
  }, []);

  // ১. পিন লক এবং সেভ করা ভোটার ডেটা রিস্টোর করা
  useEffect(() => {
    let mounted = true;

    if (typeof window !== "undefined") {
      const existingPin = window.localStorage.getItem(PIN_STORAGE_KEY);
      if (existingPin && /^\d{4}$/.test(existingPin)) {
        setSavedPin(existingPin);
        setIsLocked(true);
      }
    }

    loadVoterSession().then((saved) => {
      if (!mounted) return;
      if (saved && (saved.voters?.length > 0 || saved.loadedFiles?.length > 0)) {
        setVoters(saved.voters || []);
        setLoadedFiles(saved.loadedFiles || []);
        setRawText(saved.rawText || "");
      }
      setIsRestoring(false);
    });

    return () => {
      mounted = false;
    };
  }, []);

  // ২. ভোটার বা ফাইলের লিস্ট পরিবর্তন হলে অটোমেটিক IndexedDB-তে সেভ করা
  useEffect(() => {
    if (isRestoring) return;
    if (voters.length === 0 && loadedFiles.length === 0) {
      clearVoterSession();
    } else {
      saveVoterSession({
        voters,
        loadedFiles,
        rawText,
        updatedAt: Date.now(),
      });
    }
  }, [voters, loadedFiles, rawText, isRestoring]);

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
    if (!append) {
      setVoters([]);
      setLoadedFiles([]);
      setRawText("");
    }

    let mergedVoters: VoterWithSource[] = append ? [...voters] : [];
    let updatedFileNames = append ? [...loadedFiles] : [];
    let combinedRawText = append ? rawText : "";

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
            _uid: `${currentFile.name}-${newVoter.voterNo}-${newVoter.serial}-${Date.now()}-${vIdx}`,
            sourceFile: currentFile.name,
            isStarred: false,
            isSerialGiven: false,
          });
        });

        if (!updatedFileNames.includes(currentFile.name)) {
          updatedFileNames.push(currentFile.name);
        }

        setVoters([...mergedVoters]);
        setLoadedFiles([...updatedFileNames]);
        setRawText(combinedRawText);
      }

      if (mergedVoters.length === 0) {
        setError(
          "ফাইল থেকে টেক্সট পড়া গেছে, তবে ফরম্যাট ভিন্ন হওয়ায় স্বয়ংক্রিয়ভাবে ভোটার আলাদা করা যায়নি। নিচে Raw Text দেখুন।"
        );
      }

      setStatus({ stage: "done", currentPage: 0, totalPages: 0, message: "" });
    } catch (err) {
      console.error(err);
      setError("ফাইল প্রসেস করতে সমস্যা হয়েছে। সঠিক PDF, ছবি, Excel বা Word ফাইল আপলোড করুন।");
      setStatus({ stage: "error", currentPage: 0, totalPages: 0, message: "" });
    }
  };

  const handleRemoveFile = (fileNameToRemove: string) => {
    const remainingFiles = loadedFiles.filter((f) => f !== fileNameToRemove);
    const remainingVoters = voters.filter((v) => v.sourceFile !== fileNameToRemove);
    setLoadedFiles(remainingFiles);
    setVoters(remainingVoters);
    if (remainingFiles.length === 0) {
      setRawText("");
      setError(null);
      clearVoterSession();
    }
  };

  const handleRemoveVoter = (uid: string) => {
    setVoters((prev) => prev.filter((v) => v._uid !== uid));
  };

  const handleToggleStar = (uid: string) => {
    setVoters((prev) =>
      prev.map((v) => (v._uid === uid ? { ...v, isStarred: !v.isStarred } : v))
    );
  };

  const handleClearAll = async () => {
    setVoters([]);
    setLoadedFiles([]);
    setRawText("");
    setError(null);
    await clearVoterSession();
  };

  // লক চালু থাকলে আনলক স্ক্রিন দেখাবে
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
                    ভোটার তালিকার PDF, ছবি, Excel অথবা Word (.docx) ফাইল একসাথে আপলোড করুন। কারো নাম লিখলেই সব ফাইল খুঁজে বিস্তারিত তথ্য আলাদা কার্ডে চলে আসবে।
                  </p>
                </div>

                <UploadZone
                  onFilesSelect={(files) => handleFilesProcess(files, false)}
                  status={status}
                  fileName={activeFileLabel}
                />
              </>
            )}

            {error && (
              <div className="max-w-3xl mx-auto mt-6 p-4 rounded-xl bg-amber-50 border border-amber-300 flex items-start gap-3 text-amber-900 text-sm shadow-sm">
                <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <p className="font-medium">{error}</p>
              </div>
            )}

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