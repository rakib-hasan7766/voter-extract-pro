import * as XLSX from "xlsx";
import { VoterRecord } from "@/types/voter";

export function downloadAsExcel(voters: VoterRecord[], fileName: string) {
  const rows = voters.map((v) => ({
    "ক্রমিক নং": v.serial,
    "ভোটারের নাম": v.name,
    "ভোটার নম্বর": v.voterNo,
    "পিতা / স্বামীর নাম": v.fatherName,
    "মাতার নাম": v.motherName,
    "পেশা": v.occupation,
    "জন্ম তারিখ": v.dob,
    "ঠিকানা": v.address,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Voter_List");
  XLSX.writeFile(workbook, `${fileName}_voters.xlsx`);
}

export function downloadAsCSV(voters: VoterRecord[], fileName: string) {
  const rows = voters.map((v) => ({
    Serial: v.serial,
    Name: v.name,
    Voter_No: v.voterNo,
    Father_Husband: v.fatherName,
    Mother: v.motherName,
    Occupation: v.occupation,
    DOB: v.dob,
    Address: v.address,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${fileName}_voters.csv`;
  a.click();
}