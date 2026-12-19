import type { VoterWithSource } from "@/app/page";

export interface DuplicateGroup {
  voterNo: string;
  items: VoterWithSource[];
}

export interface DataQualityReport {
  duplicates: DuplicateGroup[];
  missingNameOrNo: VoterWithSource[];
  missingAddress: VoterWithSource[];
}

/**
 * একই ভোটার নম্বর একাধিকবার থাকলে এবং জরুরি ফিল্ড ফাঁকা থাকলে আলাদা করে বের করা
 */
export function analyzeAreaDataQuality(voters: VoterWithSource[]): DataQualityReport {
  const byVoterNo = new Map<string, VoterWithSource[]>();
  const missingNameOrNo: VoterWithSource[] = [];
  const missingAddress: VoterWithSource[] = [];

  for (const v of voters) {
    const no = (v.voterNo || "").trim();
    const name = (v.name || "").trim();
    const address = (v.address || "").trim();

    if (!name || name === "অস্পষ্ট নাম" || !no || no === "-" || no === "অস্পষ্ট") {
      missingNameOrNo.push(v);
    }

    if (!address || address === "-") {
      missingAddress.push(v);
    }

    if (no && no !== "-" && no !== "অস্পষ্ট") {
      const list = byVoterNo.get(no) || [];
      list.push(v);
      byVoterNo.set(no, list);
    }
  }

  const duplicates: DuplicateGroup[] = [];
  for (const [voterNo, items] of byVoterNo.entries()) {
    if (items.length > 1) {
      duplicates.push({ voterNo, items });
    }
  }

  return {
    duplicates,
    missingNameOrNo,
    missingAddress,
  };
}

/**
 * রিমোট সিঙ্কের সময় দুটি ইউজার একই ভোটারের isSerialGiven বদলে ফেললে কনফ্লিক্ট ধরা
 */
export function detectSerialConflicts(
  localVoters: VoterWithSource[],
  remoteVoters: VoterWithSource[]
): { uid: string; name: string; voterNo: string; localVal: boolean; remoteVal: boolean }[] {
  const remoteMap = new Map<string, VoterWithSource>();
  for (const rv of remoteVoters) {
    if (rv._uid) remoteMap.set(rv._uid, rv);
  }

  const conflicts: {
    uid: string;
    name: string;
    voterNo: string;
    localVal: boolean;
    remoteVal: boolean;
  }[] = [];

  for (const lv of localVoters) {
    if (!lv._uid) continue;
    const rv = remoteMap.get(lv._uid);
    if (!rv) continue;

    const localGiven = Boolean(lv.isSerialGiven);
    const remoteGiven = Boolean(rv.isSerialGiven);

    if (localGiven !== remoteGiven) {
      conflicts.push({
        uid: lv._uid,
        name: lv.name,
        voterNo: lv.voterNo,
        localVal: localGiven,
        remoteVal: remoteGiven,
      });
    }
  }

  return conflicts;
}