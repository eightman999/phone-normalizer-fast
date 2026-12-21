import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "fs";

// Calling-code table: code -> [trunk-zero flag, allowed national lengths].
const T: Record<string, [number, number[]]> = {
  "1": [0, [10]], "20": [1, [8, 9, 10]], "27": [1, [9]], "30": [0, [10]],
  "31": [1, [9]], "32": [1, [8, 9]], "33": [1, [9]], "34": [0, [9]],
  "39": [0, [6, 7, 8, 9, 10, 11]], "40": [1, [9]], "41": [1, [9]],
  "44": [1, [9, 10]], "45": [0, [8]], "46": [1, [7, 8, 9]], "47": [0, [8]],
  "48": [0, [9]], "49": [1, [6, 7, 8, 9, 10, 11]], "51": [1, [8, 9]],
  "52": [0, [10]], "55": [1, [10, 11]], "56": [0, [9]], "60": [1, [8, 9, 10]],
  "61": [1, [9]], "64": [1, [8, 9, 10]], "65": [0, [8]], "66": [1, [8, 9]],
  "81": [1, [9, 10]], "82": [1, [8, 9, 10]], "84": [1, [9, 10]],
  "86": [1, [10, 11]], "90": [1, [10]], "91": [1, [10]], "92": [1, [9, 10]],
  "94": [1, [9]], "212": [1, [9]], "234": [1, [8, 10]], "254": [1, [9]],
  "351": [0, [9]], "353": [1, [7, 8, 9]], "380": [1, [9]], "420": [0, [9]],
  "852": [0, [8]], "886": [1, [8, 9]], "966": [1, [9]], "971": [1, [8, 9]],
  "972": [1, [8, 9]],
};

// Flat lookup keyed by numeric code (max 972): MASK bit k set iff length k is
// allowed; a zero mask means the code does not exist.
const MASK = new Uint16Array(1000);
const TRUNK = new Uint8Array(1000);
for (const code in T) {
  let m = 0;
  for (const len of T[code][1]) m |= 1 << len;
  MASK[+code] = m;
  TRUNK[+code] = T[code][0];
}

// Validates s[i..n] as an extension tail:
// ("extension" | "ext" "."? | "x" | "#") [ \t]* digit{1,6} [ \t]*$
// matched case-insensitively. s[i] is the first A-Za-z or '#' of the line.
function extTail(s: string, i: number, n: number): boolean {
  const c = s.charCodeAt(i) | 32;
  if (c === 35) i++;                                    // '#'
  else if (c === 120) i++;                              // 'x'
  else if (c === 101) {                                 // 'e'
    if (i + 2 >= n) return false;
    if ((s.charCodeAt(i + 1) | 32) !== 120) return false;   // 'x'
    if ((s.charCodeAt(i + 2) | 32) !== 116) return false;   // 't'
    i += 3;
    if (i < n && s.charCodeAt(i) === 46) i++;               // "ext."
    else if (i + 6 <= n &&
      (s.charCodeAt(i) | 32) === 101 &&                       // "extension"
      (s.charCodeAt(i + 1) | 32) === 110 &&
      (s.charCodeAt(i + 2) | 32) === 115 &&
      (s.charCodeAt(i + 3) | 32) === 105 &&
      (s.charCodeAt(i + 4) | 32) === 111 &&
      (s.charCodeAt(i + 5) | 32) === 110) i += 6;
  } else return false;
  while (i < n && (s.charCodeAt(i) === 32 || s.charCodeAt(i) === 9)) i++;
  let nd = 0;
  while (i < n && s.charCodeAt(i) >= 48 && s.charCodeAt(i) <= 57) { i++; nd++; }
  if (nd === 0 || nd > 6) return false;
  while (i < n && (s.charCodeAt(i) === 32 || s.charCodeAt(i) === 9)) i++;
  return i === n;
}

function norm(line: string): string {
  // Step 1: a valid extension tail is dropped; anything else containing a
  // letter or '#' is rejected.
  let end = line.length;
  for (let i = 0; i < end; i++) {
    const c = line.charCodeAt(i);
    if (c === 35 || (c >= 65 && c <= 90) || (c >= 97 && c <= 122)) {
      if (!extTail(line, i, line.length)) return "INVALID";
      end = i;
      break;
    }
  }

  // Step 2: keep digits, allow one leading '+', skip " \t-./()".
  let plus = false;
  let digits = "";
  for (let i = 0; i < end; i++) {
    const c = line.charCodeAt(i);
    if (c >= 48 && c <= 57) digits += line[i];
    else if (c === 43) {
      if (plus || digits.length !== 0) return "INVALID";
      plus = true;
    } else if (c !== 32 && c !== 9 && c !== 45 && c !== 46 && c !== 47 &&
               c !== 40 && c !== 41) return "INVALID";
  }
  const dn = digits.length;
  if (dn === 0) return "INVALID";

  // Step 3: at most one international prefix. The ten-digit North American
  // rule short-circuits to +1.
  let start = 0;
  if (!plus) {
    const c0 = digits.charCodeAt(0);
    if (c0 === 48) {
      if (digits.charCodeAt(1) === 48) start = 2;                            // "00"
      else if (digits.charCodeAt(1) === 49 &&
               digits.charCodeAt(2) === 49) start = 3;                       // "011"
      else return "INVALID";
    } else if (dn === 10 && c0 >= 50 && c0 <= 57) return "+1" + digits;
  }

  // Step 4: longest match (3, then 2, then 1 digits) against the code table.
  // A rest beginning with '0' can never match a table key.
  const rn = dn - start;
  if (rn === 0 || digits.charCodeAt(start) === 48) return "INVALID";
  const d1 = digits.charCodeAt(start) - 48;
  const d2 = digits.charCodeAt(start + 1) - 48;
  const d3 = digits.charCodeAt(start + 2) - 48;
  let cc: number, codeLen: number;
  if (rn >= 3 && MASK[d1 * 100 + d2 * 10 + d3]) {
    cc = d1 * 100 + d2 * 10 + d3; codeLen = 3;
  } else if (rn >= 2 && MASK[d1 * 10 + d2]) {
    cc = d1 * 10 + d2; codeLen = 2;
  } else if (MASK[d1]) {
    cc = d1; codeLen = 1;
  } else return "INVALID";

  // Step 5: drop one trunk zero where the table gives one.
  let ns = start + codeLen;
  let natLen = rn - codeLen;
  if (TRUNK[cc] && digits.charCodeAt(ns) === 48) { ns++; natLen--; }

  // Steps 6-7: national length and leading digit. Italy (+39) keeps a
  // leading zero; +1 national numbers start 2-9.
  if (natLen >= 32 || !((MASK[cc] >>> natLen) & 1)) return "INVALID";
  if (cc !== 39 && digits.charCodeAt(ns) === 48) return "INVALID";
  if (cc === 1 && (digits.charCodeAt(ns) < 50 || digits.charCodeAt(ns) > 57))
    return "INVALID";
  return "+" + digits.slice(start, start + codeLen) + digits.slice(ns);
}

const d = process.env.MAKEFUN_INPUT_DIR || "/input";
const o = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const f = readdirSync(d)[0];
const s = readFileSync(d + "/" + f, "utf8");
const lines = s.split("\n");
if (lines.length && lines[lines.length - 1] === "") lines.pop();
const out = new Array<string>(lines.length);
for (let i = 0; i < lines.length; i++) {
  const ln = lines[i];
  out[i] = norm(ln.charCodeAt(ln.length - 1) === 13 ? ln.slice(0, -1) : ln);
}
mkdirSync(o, { recursive: true });
writeFileSync(o + "/" + f.slice(0, -3) + ".out",
              out.length ? out.join("\n") + "\n" : "");
