import * as XLSX from "xlsx";
import { VoterRecord, ProcessingStatus } from "@/types/voter";

export async function extractVotersFromPDF(
  file: File,
  onProgress: (status: ProcessingStatus) => void
): Promise<{ voters: VoterRecord[]; rawText: string }> {
  const fileNameLower = file.name.toLowerCase();

  // ১. Excel (.xlsx, .xls) বা CSV ফাইল প্রসেসিং
  if (
    fileNameLower.endsWith(".xlsx") ||
    fileNameLower.endsWith(".xls") ||
    fileNameLower.endsWith(".csv") ||
    file.type.includes("spreadsheet") ||
    file.type === "text/csv"
  ) {
    onProgress({
      stage: "parsing",
      currentPage: 1,
      totalPages: 1,
      message: "Excel / CSV ফাইল থেকে ভোটার ডেটা পড়া হচ্ছে...",
    });

    const result = await extractFromExcel(file);
    onProgress({
      stage: "done",
      currentPage: 1,
      totalPages: 1,
      message: "Excel ডেটা সফলভাবে লোড হয়েছে!",
    });
    return result;
  }

  // ২. Word (.docx) ফাইল প্রসেসিং
  if (
    fileNameLower.endsWith(".docx") ||
    file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    onProgress({
      stage: "parsing",
      currentPage: 1,
      totalPages: 1,
      message: "Word (.docx) ফাইল থেকে তথ্য বের করা হচ্ছে...",
    });

    const result = await extractFromDocx(file);
    onProgress({
      stage: "done",
      currentPage: 1,
      totalPages: 1,
      message: "Word ফাইল সফলভাবে লোড হয়েছে!",
    });
    return result;
  }

  // ৩. আগের PDF এবং Image (JPG/PNG) OCR প্রসেসিং
  const Tesseract = await import("tesseract.js");
  let fullText = "";
  const allVoters: VoterRecord[] = [];
  const seenKeys = new Set<string>();

  if (file.type.startsWith("image/")) {
    onProgress({
      stage: "ocr",
      currentPage: 1,
      totalPages: 1,
      message: "ফোনে তোলা ছবিটি ৩ কলামে আলাদা করে পড়া হচ্ছে...",
    });

    const imgCanvas = await imageFileToCanvas(file);
    const extracted = await processCanvasIn3Columns(imgCanvas, Tesseract, (txt) => {
      fullText += txt;
    });
    allVoters.push(...extracted);
  } else {
    const pdfjsLib = await import("pdfjs-dist");
    pdfjsLib.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const totalPages = pdf.numPages;

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      onProgress({
        stage: "ocr",
        currentPage: pageNum,
        totalPages,
        message: `পেজ ${pageNum}/${totalPages} প্রসেস হচ্ছে...`,
      });

      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: 2.3 });

      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d")!;
      canvas.width = viewport.width;
      canvas.height = viewport.height;

      await page.render({ canvas, canvasContext: ctx, viewport }).promise;

      const pageVoters = await processCanvasIn3Columns(canvas, Tesseract, (txt) => {
        fullText += `\n--- Page ${pageNum} ---\n` + txt;
      });

      for (const v of pageVoters) {
        const key =
          v.voterNo !== "-" && v.voterNo !== "অস্পষ্ট"
            ? v.voterNo
            : `${file.name}-${v.serial}-${v.name}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          allVoters.push(v);
        }
      }
    }
  }

  allVoters.sort((a, b) => {
    const numA = parseInt(banglaToEnglishDigits(a.serial), 10) || 999999;
    const numB = parseInt(banglaToEnglishDigits(b.serial), 10) || 999999;
    return numA - numB;
  });

  onProgress({
    stage: "done",
    currentPage: 1,
    totalPages: 1,
    message: "সব ভোটারের তথ্য সফলভাবে সাজানো হয়েছে!",
  });

  return { voters: allVoters, rawText: fullText };
}

/**
 * Excel (.xlsx / .xls / .csv) ফাইল থেকে স্মার্ট কলাম ম্যাপিং করে ভোটার বের করা
 */
async function extractFromExcel(
  file: File
): Promise<{ voters: VoterRecord[]; rawText: string }> {
  const arrayBuffer = await file.arrayBuffer();
  const workbook = XLSX.read(arrayBuffer, { type: "array" });
  const voters: VoterRecord[] = [];
  let rawPreview = "";

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, {
      defval: "",
    });

    rawPreview += `\n--- Sheet: ${sheetName} ---\n` + JSON.stringify(rows.slice(0, 5), null, 2);

    rows.forEach((row, index) => {
      const keys = Object.keys(row);
      const findVal = (patterns: RegExp[]) => {
        const matchedKey = keys.find((k) =>
          patterns.some((p) => p.test(k.trim().toLowerCase()))
        );
        return matchedKey ? String(row[matchedKey]).trim() : "";
      };

      const serial =
        findVal([/ক্রমিক/, /serial/, /sl/, /^no$/i, /নং/]) || String(index + 1);
      const name = findVal([/ভোটারের\s*নাম/, /^নাম$/, /name/, /voter\s*name/]);
      const voterNo = findVal([
        /ভোটার\s*(?:নং|নম্বর)/,
        /voter\s*(?:no|id|number)/,
        /nid/,
        /আইডি/,
      ]);
      const fatherName = findVal([/পিতা/, /স্বামী/, /father/, /husband/]);
      const motherName = findVal([/মাতা/, /mother/]);
      const occupation = findVal([/পেশা/, /occupation/, /profession/]);
      const dob = findVal([/জন্ম/, /dob/, /birth/, /date/]);
      const address = findVal([/ঠিকানা/, /address/, /village/, /গ্রাম/]);

      if (name || voterNo) {
        voters.push({
          serial: serial || String(index + 1),
          name: name || "অস্পষ্ট নাম",
          voterNo: voterNo || "-",
          fatherName: fatherName || "-",
          motherName: motherName || "-",
          occupation: occupation || "-",
          dob: dob || "-",
          address: address || "-",
          isUncertain: !name && !voterNo,
        });
      }
    });
  }

  return { voters, rawText: rawPreview };
}

/**
 * Word (.docx) ফাইল থেকে টেক্সট বের করে ভোটার পার্স করা
 */
async function extractFromDocx(
  file: File
): Promise<{ voters: VoterRecord[]; rawText: string }> {
  const mammoth = await import("mammoth");
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  const text = result.value || "";

  const voters = parseSingleColumnLines(text);
  return { voters, rawText: text };
}

async function imageFileToCanvas(file: File): Promise<HTMLCanvasElement> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const scale = img.width < 1600 ? 1.8 : 1.0;
      canvas.width = Math.floor(img.width * scale);
      canvas.height = Math.floor(img.height * scale);
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas);
    };
    img.src = URL.createObjectURL(file);
  });
}

async function processCanvasIn3Columns(
  canvas: HTMLCanvasElement,
  Tesseract: any,
  onText: (txt: string) => void
): Promise<VoterRecord[]> {
  const { width, height } = canvas;
  const ctx = canvas.getContext("2d")!;
  const imgData = ctx.getImageData(0, 0, width, height).data;

  let tableLeft = Math.floor(width * 0.04);
  let tableRight = Math.floor(width * 0.96);

  const isDarkPixel = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    return imgData[idx] < 130 && imgData[idx + 1] < 130 && imgData[idx + 2] < 130;
  };

  for (let x = 5; x < Math.floor(width * 0.2); x++) {
    let darkCount = 0;
    for (let y = Math.floor(height * 0.2); y < Math.floor(height * 0.8); y += 4) {
      if (isDarkPixel(x, y)) darkCount++;
    }
    if (darkCount > (height * 0.6) / 8) {
      tableLeft = x;
      break;
    }
  }

  for (let x = width - 5; x > Math.floor(width * 0.8); x--) {
    let darkCount = 0;
    for (let y = Math.floor(height * 0.2); y < Math.floor(height * 0.8); y += 4) {
      if (isDarkPixel(x, y)) darkCount++;
    }
    if (darkCount > (height * 0.6) / 8) {
      tableRight = x;
      break;
    }
  }

  const tableWidth = tableRight - tableLeft;
  const colWidth = Math.floor(tableWidth / 3);
  const votersInPage: VoterRecord[] = [];

  for (let col = 0; col < 3; col++) {
    const colCanvas = document.createElement("canvas");
    const colCtx = colCanvas.getContext("2d")!;

    const sx = tableLeft + col * colWidth + 2;
    const sw = Math.max(20, colWidth - 4);

    colCanvas.width = sw;
    colCanvas.height = height;
    colCtx.drawImage(canvas, sx, 0, sw, height, 0, 0, sw, height);

    const { data } = await Tesseract.recognize(colCanvas, "ben");
    const colText = data.text || "";
    onText(`\n[Col ${col + 1}]\n` + colText);

    const looksLikeVoterPage = /(?:ভোটার|ভাটার|পিতা|স্বামী|মাতা|ঠিকানা|নাম\s*[:ঃ])/.test(colText);
    if (!looksLikeVoterPage) continue;

    votersInPage.push(...parseSingleColumnLines(colText));
  }

  return votersInPage;
}

function parseSingleColumnLines(text: string): VoterRecord[] {
  const results: VoterRecord[] = [];
  const cleaned = text.replace(/[|।\[\](){}]/g, " ").trim();

  const blocks = cleaned.split(
    /(?=(?:^|\n)\s*(?:[০-৯0-9]{1,4}\s*[\.,।:]?\s*(?:নাম|নম|ন[া-ৌ]ম)\s*[:ঃ]?|(?:নাম|নম)\s*[:ঃ]|[০-৯0-9]{3,4}\s*[\.,।:]\s*[^\n]{2,30}\n\s*(?:ভোটার|ভাটার|পিতা|স্বামী)))/g
  );

  for (const block of blocks) {
    const trimmedBlock = block.trim();
    if (trimmedBlock.length < 15) continue;

    if (
      /ভোটার\s*এলাকার\s*(?:নম্বর|নাম)|চূড়ান্ত\s*ভোটার\s*তালিকা/.test(trimmedBlock) &&
      !/পিতা|স্বামী|মাতা/.test(trimmedBlock)
    ) {
      continue;
    }

    const serialMatch = trimmedBlock.match(/^\s*([০-৯0-9]{1,4})\s*[\.,।:]?/);
    const nameMatch = trimmedBlock.match(
      /(?:নাম|নম)\s*[:ঃ]?\s*([^\n]+?)(?=\s*(?:\n|ভোটার|ভাটার|পিতা|স্বামী))/
    );
    const voterNoMatch = trimmedBlock.match(
      /(?:ভোটার|ভাটার)\s*(?:নং|নম্বর|নঃ)?\s*[:ঃ]?\s*([০-৯0-9]{7,17})/
    );
    const fatherMatch = trimmedBlock.match(
      /(?:পিতা|পতা|স্বামী)\s*[:ঃ]?\s*([^\n]+?)(?=\s*(?:\n|মাতা|মত))/
    );
    const motherMatch = trimmedBlock.match(
      /(?:মাতা|মত)\s*[:ঃ]?\s*([^\n]+?)(?=\s*(?:\n|পেশা|পশা))/
    );
    const occMatch = trimmedBlock.match(
      /(?:পেশা|পশা)\s*[:ঃ]?\s*([^\n,،]+?)(?=\s*[,،]?\s*জন্ম\s*(?:তারিখ|তারখ))/
    );
    const dobMatch = trimmedBlock.match(
      /জন্ম\s*(?:তারিখ|তারখ)\s*[:ঃ]?\s*([০-৯0-9\/\-\.]+)/
    );
    const addressMatch = trimmedBlock.match(
      /(?:ঠিকানা|ঠকানা)\s*[:ঃ]?\s*([\s\S]+?)(?=(?:\n\s*[০-৯0-9]{1,4}\s*[\.,।:]?\s*(?:নাম|নম)|\n\s*কর্তন|\n\s*চূড়ান্ত|$))/
    );

    const hasAnyVoterCue =
      nameMatch || voterNoMatch || fatherMatch || motherMatch || addressMatch;
    if (!hasAnyVoterCue) continue;

    let extractedName = nameMatch ? nameMatch[1].trim() : "";
    if (!extractedName) {
      const firstLine = trimmedBlock.split("\n")[0] || "";
      extractedName =
        firstLine.replace(/^\s*[০-৯0-9]{1,4}\s*[\.,।:]?\s*/, "").trim() ||
        "অস্পষ্ট নাম";
    }

    const extractedVoterNo = voterNoMatch ? voterNoMatch[1].trim() : "অস্পষ্ট";
    const extractedFather = fatherMatch ? fatherMatch[1].trim() : "-";
    const extractedMother = motherMatch ? motherMatch[1].trim() : "-";
    const extractedAddress = addressMatch
      ? addressMatch[1]
          .replace(/\n/g, " ")
          .replace(/\s+[০-৯0-9]{2,4}\s*[:ঃ\.,।]?\s*$/, "")
          .trim()
      : "-";

    const missingReasons: string[] = [];
    if (!nameMatch) missingReasons.push("নাম অস্পষ্ট");
    if (!voterNoMatch) missingReasons.push("ভোটার নং অস্পষ্ট");
    if (!fatherMatch && !motherMatch) missingReasons.push("পিতা/মাতার তথ্য অস্পষ্ট");
    if (!addressMatch) missingReasons.push("ঠিকানা অস্পষ্ট");

    const isUncertain = missingReasons.length > 0;

    results.push({
      serial: serialMatch ? serialMatch[1].trim() : "?",
      name: extractedName,
      voterNo: extractedVoterNo,
      fatherName: extractedFather,
      motherName: extractedMother,
      occupation: occMatch ? occMatch[1].trim() : "-",
      dob: dobMatch ? dobMatch[1].trim() : "-",
      address: extractedAddress || "-",
      isUncertain,
      uncertainReason: isUncertain ? missingReasons.join(", ") : undefined,
      rawBlock: isUncertain ? trimmedBlock : undefined,
    });
  }

  return results;
}

function banglaToEnglishDigits(str: string): string {
  const map: Record<string, string> = {
    "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4",
    "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9",
  };
  return str.replace(/[০-৯]/g, (d) => map[d] || d);
}