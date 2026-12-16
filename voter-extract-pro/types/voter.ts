export interface VoterRecord {
  serial: string;
  name: string;
  voterNo: string;
  fatherName: string;
  motherName: string;
  occupation: string;
  dob: string;
  address: string;
  gender?: string;
  isUncertain?: boolean; // অস্পষ্ট বা সন্দেহজনক ডেটা চিহ্নিত করার ফ্ল্যাগ
  uncertainReason?: string; // কেন সন্দেহজনক তার কারণ
  rawBlock?: string; // অস্পষ্ট হলে মূল কাঁচা টেক্সট দেখানোর জন্য
}

export interface ProcessingStatus {
  stage: "idle" | "reading" | "ocr" | "parsing" | "done" | "error";
  currentPage: number;
  totalPages: number;
  message: string;
}