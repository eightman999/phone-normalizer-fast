// Phone normalizer: messy international numbers to E.164, seven steps.
// The seven steps of the brief are applied in order: a valid extension
// tail is dropped first, noise is stripped, one international prefix is
// taken, the calling code is matched against the table, one trunk zero
// is dropped where the table gives one, and the national length is checked.
// Italy (+39) is the exception: its national number keeps a leading zero.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "fs";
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
const EXT = /^(?:extension|ext\.?|x|#)[ \t]*[0-9]{1,6}[ \t]*$/i;
function norm(line: string): string {
  let num = line;
  const m = /[A-Za-z#]/.exec(line);
  if (m) {
    if (!EXT.test(line.slice(m.index))) return "INVALID";
    num = line.slice(0, m.index);
  }
  let plus = false, digits = "";
  for (let i = 0; i < num.length; i++) {
    const ch = num[i];
    if (ch >= "0" && ch <= "9") digits += ch;
    else if (ch === "+") {
      if (plus || digits.length > 0) return "INVALID";
      plus = true;
    } else if (" \t-./()".includes(ch)) continue;
    else return "INVALID";
  }
  if (digits.length === 0) return "INVALID";
  let rest: string;
  if (plus) rest = digits;
  else if (digits.startsWith("00")) rest = digits.slice(2);
  else if (digits.startsWith("011")) rest = digits.slice(3);
  else if (digits.startsWith("0")) return "INVALID";
  else if (digits.length === 10 && digits[0] >= "2" && digits[0] <= "9")
    return "+1" + digits;
  else rest = digits;
  let code = "";
  for (const len of [3, 2, 1]) {
    const cand = rest.slice(0, len);
    if (T[cand]) { code = cand; break; }
  }
  if (!code) return "INVALID";
  let nat = rest.slice(code.length);
  const [trunk, lens] = T[code];
  if (trunk && nat.startsWith("0")) nat = nat.slice(1);
  if (!lens.includes(nat.length)) return "INVALID";
  if (code !== "39" && nat.startsWith("0")) return "INVALID";
  if (code === "1" && !(nat[0] >= "2" && nat[0] <= "9")) return "INVALID";
  return "+" + code + nat;
}
const d = process.env.MAKEFUN_INPUT_DIR || "/input";
const o = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const f = readdirSync(d)[0];
const s = readFileSync(d + "/" + f, "utf8");
let lines = s.split("\n");
if (lines.length && lines[lines.length - 1] === "") lines.pop();
const out = lines.map((ln) => norm(ln.endsWith("\r") ? ln.slice(0, -1) : ln));
mkdirSync(o, { recursive: true });
writeFileSync(o + "/" + f.slice(0, -3) + ".out", out.length ? out.join("\n") + "\n" : "");
