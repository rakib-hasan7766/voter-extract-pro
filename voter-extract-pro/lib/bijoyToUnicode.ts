const bijoyMap: Record<string, string> = {
  "Av": "আ", "A": "অ", "B": "ই", "C": "ঈ", "D": "উ", "E": "ঊ", "F": "ঋ",
  "G": "এ", "H": "ঐ", "I": "ও", "J": "ঔ",
  "K": "ক", "L": "খ", "M": "গ", "N": "ঘ", "O": "ঙ",
  "P": "চ", "Q": "ছ", "R": "জ", "S": "ঝ", "T": "ঞ",
  "U": "ট", "V": "ঠ", "W": "ড", "X": "ঢ", "Y": "ণ",
  "Z": "ত", "_": "থ", "`": "দ", "a": "ধ", "b": "ন",
  "c": "প", "d": "ফ", "e": "ব", "f": "ভ", "g": "ম",
  "h": "য", "i": "র", "j": "ল", "k": "শ", "l": "ষ",
  "m": "স", "n": "হ", "o": "ড়", "p": "ঢ়", "q": "য়",
  "v": "া", "w": "ি", "x": "ী", "y": "ু", "z": "ূ",
  "~": "ৃ", "‡": "ে", "‰": "ৈ", "†": "ো", "Š": "ৌ",
  "&": "্", "s": "ং", "t": "ঃ", "u": "ঁ",
  "0": "০", "1": "১", "2": "২", "3": "৩", "4": "৪",
  "5": "৫", "6": "৬", "7": "৭", "8": "৮", "9": "৯"
};

export function isBijoyText(text: string): boolean {
  // যদি টেক্সটে সাধারণ বাংলা ইউনিকোড রেঞ্জ না থাকে কিন্তু বিজয় কী-ওয়ার্ড থাকে
  const hasUnicodeBangla = /[\u0980-\u09FF]/.test(text);
  const hasBijoyPatterns = /(bvg|wcZv|gvZv|‡fvUvi|wVKvbv)/.test(text);
  return !hasUnicodeBangla && hasBijoyPatterns;
}

export function convertBijoyToUnicode(text: string): string {
  if (!isBijoyText(text)) return text;

  let converted = text;
  // কার-চিহ্ন (ি, ে, ৈ) রি-অর্ডারিং লজিক
  converted = converted.replace(/([w‡‰])([K-q])/g, "$2$1");
  
  // ক্যারেক্টার ম্যাপিং
  converted = converted.replace(/Av|[A-Za-z_`~‡‰†Š&]/g, (match) => {
    return bijoyMap[match] || match;
  });

  return converted;
}