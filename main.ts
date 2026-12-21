import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "fs";

// Supported country calling codes. For each: whether a single leading trunk
// '0' may still be present on the national part (and must be dropped), and
// which national-number lengths are accepted.
const CODES: Record<string, [trunk: boolean, lengths: number[]]> = {
  "1":   [false, [10]],
  "20":  [true,  [8, 9, 10]],
  "27":  [true,  [9]],
  "30":  [false, [10]],
  "31":  [true,  [9]],
  "32":  [true,  [8, 9]],
  "33":  [true,  [9]],
  "34":  [false, [9]],
  "39":  [false, [6, 7, 8, 9, 10, 11]],
  "40":  [true,  [9]],
  "41":  [true,  [9]],
  "44":  [true,  [9, 10]],
  "45":  [false, [8]],
  "46":  [true,  [7, 8, 9]],
  "47":  [false, [8]],
  "48":  [false, [9]],
  "49":  [true,  [6, 7, 8, 9, 10, 11]],
  "51":  [true,  [8, 9]],
  "52":  [false, [10]],
  "55":  [true,  [10, 11]],
  "56":  [false, [9]],
  "60":  [true,  [8, 9, 10]],
  "61":  [true,  [9]],
  "64":  [true,  [8, 9, 10]],
  "65":  [false, [8]],
  "66":  [true,  [8, 9]],
  "81":  [true,  [9, 10]],
  "82":  [true,  [8, 9, 10]],
  "84":  [true,  [9, 10]],
  "86":  [true,  [10, 11]],
  "90":  [true,  [10]],
  "91":  [true,  [10]],
  "92":  [true,  [9, 10]],
  "94":  [true,  [9]],
  "212": [true,  [9]],
  "234": [true,  [8, 10]],
  "254": [true,  [9]],
  "351": [false, [9]],
  "353": [true,  [7, 8, 9]],
  "380": [true,  [9]],
  "420": [false, [9]],
  "852": [false, [8]],
  "886": [true,  [8, 9]],
  "966": [true,  [9]],
  "971": [true,  [8, 9]],
  "972": [true,  [8, 9]],
};

// Ignorable formatting characters inside the number itself.
const SEPARATORS = new Set([" ", "\t", "-", ".", "/", "(", ")"]);

// An extension tail anchored at its first letter or '#': a keyword followed
// by 1-6 digits, with optional spaces/tabs around the digits, running to the
// end of the line. Case-insensitive.
const EXTENSION_TAIL = /^(?:extension|ext\.?|x|#)[ \t]*\d{1,6}[ \t]*$/i;

function normalize(line: string): string {
  // Step 1: the first letter or '#' on the line must open a valid extension
  // tail that runs to the end; drop it. Anything else rejects the line.
  let head = line;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "#" || (ch >= "A" && ch <= "Z") || (ch >= "a" && ch <= "z")) {
      if (!EXTENSION_TAIL.test(line.slice(i))) return "INVALID";
      head = line.slice(0, i);
      break;
    }
  }

  // Step 2: keep digits only. One '+' is allowed before the first digit;
  // separators are skipped; every other character rejects the line.
  let plus = false;
  let digits = "";
  for (const ch of head) {
    if (ch >= "0" && ch <= "9") digits += ch;
    else if (ch === "+") {
      if (plus || digits !== "") return "INVALID";
      plus = true;
    } else if (!SEPARATORS.has(ch)) return "INVALID";
  }
  if (digits === "") return "INVALID";

  // Step 3: at most one international prefix. Without an explicit '+', a
  // leading "00" or "011" is stripped; a bare ten-digit number starting 2-9
  // is North American and short-circuits to +1.
  let body = digits;
  if (!plus) {
    if (body[0] === "0") {
      if (body[1] === "0") body = body.slice(2);
      else if (body[1] === "1" && body[2] === "1") body = body.slice(3);
      else return "INVALID";
    } else if (body.length === 10 && body[0] >= "2") {
      return "+1" + body;
    }
  }

  // Step 4: longest matching calling code wins. A body starting with '0'
  // cannot match any code.
  if (body === "" || body[0] === "0") return "INVALID";
  let code = "";
  for (const width of [3, 2, 1] as const) {
    if (body.length >= width && CODES[body.slice(0, width)]) {
      code = body.slice(0, width);
      break;
    }
  }
  if (code === "") return "INVALID";

  // Step 5: drop one trunk '0' where the table allows one.
  const [trunk, lengths] = CODES[code];
  let national = body.slice(code.length);
  if (trunk && national[0] === "0") national = national.slice(1);

  // Steps 6-7: the national number must have an allowed length and may not
  // start with '0' — except Italy (+39), which keeps it. +1 numbers must
  // begin 2-9.
  if (!lengths.includes(national.length)) return "INVALID";
  if (code !== "39" && national[0] === "0") return "INVALID";
  if (code === "1" && (national[0] < "2" || national[0] > "9"))
    return "INVALID";
  return "+" + code + national;
}

const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const fileName = readdirSync(inputDir)[0];
const content = readFileSync(inputDir + "/" + fileName, "utf8");

const lines = content.split("\n");
if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
const results = lines.map((ln) =>
  normalize(ln.endsWith("\r") ? ln.slice(0, -1) : ln));

mkdirSync(outputDir, { recursive: true });
writeFileSync(
  outputDir + "/" + fileName.slice(0, -3) + ".out",
  results.length ? results.join("\n") + "\n" : ""
);
