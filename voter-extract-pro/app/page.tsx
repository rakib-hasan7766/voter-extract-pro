"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import {
  AlertCircle,
  FileText,
  Loader2,
  ShieldCheck,
  X,
  Lock,
  Megaphone,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import UploadZone from "@/components/UploadZone";
import VoterSearchDashboard from "@/components/VoterSearchDashboard";
import LoginView from "@/components/LoginView";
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
  deleteAreaFromCloud,
} from "@/lib/voterStorage";
import { getRolePermissions } from "@/lib/rbac";
import { useAuthProfile } from "@/hooks/useAuthProfile";
import { supabase } from "@/lib/supabaseClient";

export type VoterWithSource = VoterRecord & {
  _uid?: string;
  sourceFile?: string;
  isStarred?: boolean;
  isSerialGiven?: boolean;
};

const ADMIN_DELETE_PIN = (process.env.NEXT_PUBLIC_ADMIN_PIN || "2026").trim();
const AUTO_REFRESH_INTERVAL_MS = 35 * 1000;
const CLOUD_PUSH_DEBOUNCE_MS = 400;
const VIEWER_PREVIEW_LIMIT = 5;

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
  const { profile, loading: authLoading, refresh } = useAuthProfile();
  const [hasSession, setHasSession] = useState<boolean>(false);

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
  const [showUploadBox, setShowUploadBox] = useState<boolean>(false);
  const [status, setStatus] = useState<ProcessingStatus>({
    stage: "idle",
    currentPage: 0,
    totalPages: 0,
    message: "",
  });

  const [deleteModalTitle, setDeleteModalTitle] = useState<string | null>(null);
  const [deletePinInput, setDeletePinInput] = useState<string>("");
  const [deletePinError, setDeletePinError] = useState<string | null>(null);
  const pendingDeleteActionRef = useRef<(() => void) | null>(null);

  const permissions = useMemo(
    () => getRolePermissions(profile?.role),
    [profile?.role]
  );
  const isAdmin = profile?.role === "admin";
  const isViewer = profile?.role === "viewer";

  const visibleAreas = useMemo(() => {
    if (isAdmin) return areas;
    const assigned = Array.isArray(profile?.assigned_area_ids)
      ? profile.assigned_area_ids
      : [];
    if (assigned.length === 0) return [];
    return areas.filter((a) => assigned.includes(a.id));
  }, [areas, isAdmin, profile?.assigned_area_ids]);

  const hasNoAssignedAreas =
    Boolean(profile) && !isAdmin && visibleAreas.length === 0;

  const activeArea = useMemo(() => {
    if (visibleAreas.length === 0) return undefined;
    return visibleAreas.find((a) => a.id === activeAreaId) || visibleAreas[0];
  }, [visibleAreas, activeAreaId]);

  useEffect(() => {
    if (visibleAreas.length === 0) return;
    if (!visibleAreas.some((a) => a.id === activeAreaId)) {
      setActiveAreaId(visibleAreas[0].id);
    }
  }, [visibleAreas, activeAreaId]);

  const voters = activeArea?.voters || [];
  const loadedFiles = activeArea?.loadedFiles || [];
  const rawText = activeArea?.rawText || "";

  useEffect(() => {
    let mounted = true;
    if (!supabase) return;

    void supabase.auth.getSession().then(({ data }) => {
      if (mounted) setHasSession(Boolean(data.session?.user));
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setHasSession(Boolean(session?.user));
        void refresh();
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [refresh]);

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

  const requestAdminDelete = (title: string, action: () => void) => {
    pendingDeleteActionRef.current = action;
    setDeleteModalTitle(title);
    setDeletePinInput("");
    setDeletePinError(null);
  };

  const confirmAdminDelete = (e: React.FormEvent) => {
    e.preventDefault();
    if (deletePinInput.trim() === ADMIN_DELETE_PIN) {
      const action = pendingDeleteActionRef.current;
      pendingDeleteActionRef.current = null;
      setDeleteModalTitle(null);
      setDeletePinInput("");
      setDeletePinError(null);
      if (action) action();
    } else {
      setDeletePinError("ভুল অ্যাডমিন পিন! ডিলিট করতে সঠিক পিন দিন।");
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

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#eaf5ef] text-emerald-950 text-sm font-bold">
        সেশন যাচাই হচ্ছে...
      </div>
    );
  }

  if (!hasSession && !profile) {
    return <LoginView onSuccess={() => void refresh()} />;
  }

  if (profile && !profile.is_active) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[radial-gradient(circle_at_top_left,#dff3ec_0%,#f3f7f8_45%,#f7e9f2_100%)] p-4">
        <div className="w-full max-w-md rounded-3xl border border-amber-200 bg-white p-7 text-center shadow-xl space-y-4">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="text-xl font-black text-slate-900">
            আপনার অ্যাকাউন্ট পেন্ডিং আছে
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            রেজিস্ট্রেশন সম্পন্ন হয়েছে ({profile.email})। অ্যাডমিন প্যানেল থেকে অনুমোদন (Approve) দিলে আপনি ড্যাশবোর্ডে প্রবেশ করতে পারবেন।
          </p>
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => void refresh()}
              className="flex-1 rounded-xl bg-emerald-700 hover:bg-emerald-800 py-2.5 text-xs font-extrabold text-white transition cursor-pointer"
            >
              স্ট্যাটাস রিফ্রেশ
            </button>
            <button
              type="button"
              onClick={async () => {
                if (supabase) await supabase.auth.signOut();
                setHasSession(false);
                await refresh();
              }}
              className="flex-1 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 py-2.5 text-xs font-bold text-slate-700 transition cursor-pointer"
            >
              লগআউট
            </button>
          </div>
        </div>
      </div>
    );
  }

  const updateActiveArea = (updater: (area: AreaWorkspace) => AreaWorkspace) => {
    const targetId = activeAreaIdRef.current;
    setAreas((prev) => prev.map((a) => (a.id === targetId ? updater(a) : a)));
  };

  const handleAddArea = () => {
    if (!permissions.canUploadAndCreateArea) {
      setError("আপনার রোলে নতুন এলাকা তৈরি করার অনুমতি নেই।");
      return;
    }
    const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newArea = createDefaultArea(areasRef.current.length + 1, suffix);
    setAreas((prev) => [...prev, newArea]);
    setActiveAreaId(newArea.id);
    setError(null);
    scheduleCloudPush(newArea, true);
  };

  const handleRenameArea = (areaId: string, newName: string) => {
    if (!permissions.canRenameArea) {
      setError("আপনার রোলে এলাকার নাম বদলানোর অনুমতি নেই।");
      return;
    }
    const trimmed = newName.trim();
    if (!trimmed) return;
    const next = areasRef.current.map((a) =>
      a.id === areaId ? { ...a, name: trimmed } : a
    );
    setAreas(next);
    const target = next.find((a) => a.id === areaId);
    if (target) scheduleCloudPush(target, true);
  };

  const handleDeleteArea = (areaId: string) => {
    if (!permissions.canDelete) {
      setError("এলাকা ডিলিট করার অনুমতি শুধুমাত্র অ্যাডমিনের।");
      return;
    }
    const targetArea = areasRef.current.find((a) => a.id === areaId);
    requestAdminDelete(`"${targetArea?.name || "এলাকা"}" ডিলিট করুন`, () => {
      void deleteAreaFromCloud(areaId);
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

  const processFilesInternal = async (files: File[], append = false) => {
    if (!permissions.canUploadAndCreateArea) {
      setError("আপনার রোলে ফাইল আপলোড করার অনুমতি নেই।");
      return;
    }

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

    const mergedVoters: VoterWithSource[] = append ? [...currentAreaSnapshot.voters] : [];
    const updatedFileNames = append ? [...currentAreaSnapshot.loadedFiles] : [];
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

  const handleRemoveFile = (fileNameToRemove: string) => {
    if (!permissions.canDelete) {
      setError("ফাইল ডিলিট করার অনুমতি শুধুমাত্র অ্যাডমিনের।");
      return;
    }
    requestAdminDelete(`"${fileNameToRemove}" ফাইলটি মুছুন`, () => {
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
    if (!permissions.canDelete) {
      setError("ভোটার কার্ড ডিলিট করার অনুমতি শুধুমাত্র অ্যাডমিনের।");
      return;
    }
    requestAdminDelete("এই ভোটার কার্ডটি ডিলিট করুন", () => {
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
    if (!permissions.canInteractCards) return;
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
    if (areaToSync) scheduleCloudPush(areaToSync, false);
  };

  const handleToggleSerialGiven = (uid: string) => {
    if (!permissions.canInteractCards) return;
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
    if (areaToSync) scheduleCloudPush(areaToSync, false);
  };

  const handleClearCurrentArea = () => {
    if (!permissions.canDelete) {
      setError("সব ডেটা মুছার অনুমতি শুধুমাত্র অ্যাডমিনের।");
      return;
    }
    requestAdminDelete(`"${activeArea?.name || "এই এলাকা"}"-এর সব ডেটা মুছুন`, () => {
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

  const shouldShowSearchDashboard =
    !showUploadBox &&
    activeArea &&
    (voters.length > 0 || loadedFiles.length > 0 || visibleAreas.length > 1);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-[#dff0e7] via-[#eaf5ef] to-[#d9ece3] text-slate-900 relative overflow-x-hidden selection:bg-emerald-700 selection:text-white">
      <style jsx global>{`
        @keyframes voterNoticeMarquee {
          0% { transform: translateX(0%); }
          100% { transform: translateX(-50%); }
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

      <Navbar />

      {deleteModalTitle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl border border-rose-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-100 text-rose-900 text-xs font-extrabold">
                <Lock className="h-3.5 w-3.5 text-rose-700" />
                <span>অ্যাডমিন ডিলিট পিন</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  pendingDeleteActionRef.current = null;
                  setDeleteModalTitle(null);
                  setDeletePinError(null);
                }}
                className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h3 className="text-base font-extrabold text-slate-900 mb-1">
              {deleteModalTitle}
            </h3>
            <p className="text-xs text-slate-600 mb-4">
              যে কোনো ডিলিট শুধু অ্যাডমিন পিন দিয়ে সম্পন্ন হবে।
            </p>

            <form onSubmit={confirmAdminDelete} className="space-y-3">
              <input
                type="password"
                inputMode="numeric"
                autoFocus
                value={deletePinInput}
                onChange={(e) => {
                  setDeletePinInput(e.target.value);
                  if (deletePinError) setDeletePinError(null);
                }}
                placeholder="অ্যাডমিন পিন লিখুন"
                className="w-full rounded-2xl border border-rose-300 bg-rose-50/40 px-4 py-3 text-center text-base font-extrabold tracking-widest text-slate-900 focus:border-rose-600 focus:bg-white focus:outline-none"
              />

              {deletePinError && (
                <p className="text-xs font-bold text-rose-600 text-center">
                  {deletePinError}
                </p>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    pendingDeleteActionRef.current = null;
                    setDeleteModalTitle(null);
                    setDeletePinError(null);
                  }}
                  className="flex-1 rounded-2xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-rose-700 hover:bg-rose-800 py-2.5 text-xs font-extrabold text-white shadow-sm transition cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>ডিলিট করুন</span>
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

            {hasNoAssignedAreas ? (
              <div className="max-w-xl mx-auto mt-14 rounded-3xl border border-amber-300 bg-white/95 p-8 text-center shadow-sm space-y-3">
                <div className="mx-auto h-12 w-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <Lock className="h-6 w-6" />
                </div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  কোনো এলাকা বরাদ্দ করা হয়নি
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  আপনার অ্যাকাউন্টে এখনো কোনো এলাকা বরাদ্দ করা হয়নি। অ্যাডমিনের সাথে যোগাযোগ করুন।
                </p>
              </div>
            ) : shouldShowSearchDashboard && activeArea ? (
              <VoterSearchDashboard
                voters={voters}
                loadedFiles={loadedFiles}
                status={status}
                activeFileLabel={activeFileLabel}
                areas={visibleAreas}
                activeAreaId={activeArea.id}
                isViewer={isViewer}
                viewerPreviewLimit={permissions.maxResultsPerArea ?? VIEWER_PREVIEW_LIMIT}
                onSelectArea={(id) => {
                  setActiveAreaId(id);
                  setError(null);
                }}
                onAddArea={handleAddArea}
                onRenameArea={handleRenameArea}
                onDeleteArea={handleDeleteArea}
                onAddMoreFiles={(files) => void processFilesInternal(files, true)}
                onRemoveFile={handleRemoveFile}
                onRemoveVoter={handleRemoveVoter}
                onToggleStar={handleToggleStar}
                onToggleSerialGiven={handleToggleSerialGiven}
                onClear={handleClearCurrentArea}
              />
            ) : (
              <div className="pt-8 sm:pt-12">
                <UploadZone
                  onFilesSelect={(files) => void processFilesInternal(files, false)}
                  status={status}
                  fileName={activeFileLabel}
                />
              </div>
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
