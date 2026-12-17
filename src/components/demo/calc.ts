// The calculator (the backend's calculate command in the app): "=3*2+4" or
// "3*2+4=" shows the answer. A small recursive-descent parser, so nothing is
// ever passed to eval.

/** "=3*2+4" and "3*2+4=" are calculations; null for anything else. */
export function calcQueryOf(query: string) {
  if (query.startsWith("=")) return query.slice(1).trim();
  if (query.trimEnd().endsWith("=")) return query.trimEnd().slice(0, -1).trim();
  return null;
}

const FUNCTIONS: Record<string, (x: number) => number> = {
  sqrt: Math.sqrt,
  abs: Math.abs,
  round: Math.round,
  floor: Math.floor,
  ceil: Math.ceil,
  ln: Math.log,
  log: Math.log10,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
};

/** The answer for `expr` as text, or null when it isn't a calculation. */
export function calculate(expr: string): string | null {
  const src = expr.replace(/×/g, "*").replace(/÷/g, "/").replace(/,/g, "").toLowerCase();
  if (!src.trim()) return null;
  const tokens = src.match(/\d+\.?\d*|\.\d+|[a-z]+|[-+*/^%()x]/g);
  if (!tokens || tokens.join("").length !== src.replace(/\s+/g, "").length) return null;
  let at = 0;
  const peek = () => tokens[at];
  const fail = () => {
    throw new Error("bad");
  };

  // expr := term (("+"|"-") term)*
  const sum = (): number => {
    let v = product();
    while (peek() === "+" || peek() === "-") v = tokens[at++] === "+" ? v + product() : v - product();
    return v;
  };
  const product = (): number => {
    let v = power();
    while (peek() === "*" || peek() === "x" || peek() === "/" || peek() === "%") {
      const op = tokens[at++];
      const r = power();
      v = op === "/" ? v / r : op === "%" ? v % r : v * r;
    }
    return v;
  };
  const power = (): number => {
    const base = unary();
    if (peek() === "^") {
      at++;
      return Math.pow(base, power());
    }
    return base;
  };
  const unary = (): number => {
    if (peek() === "-") {
      at++;
      return -unary();
    }
    if (peek() === "+") {
      at++;
      return unary();
    }
    return atom();
  };
  const atom = (): number => {
    const t = tokens[at++];
    if (t === undefined) return fail();
    if (/^[\d.]/.test(t)) return parseFloat(t);
    if (t === "(") {
      const v = sum();
      if (tokens[at++] !== ")") fail();
      return v;
    }
    if (t === "pi") return Math.PI;
    if (t === "e") return Math.E;
    const fn = FUNCTIONS[t];
    if (fn) {
      if (tokens[at++] !== "(") fail();
      const v = sum();
      if (tokens[at++] !== ")") fail();
      return fn(v);
    }
    return fail();
  };

  try {
    const v = sum();
    if (at !== tokens.length || !Number.isFinite(v)) return null;
    // Up to 10 significant digits, without float noise (0.1 + 0.2).
    return String(parseFloat(v.toPrecision(10)));
  } catch {
    return null;
  }
}

/** Top-level domains a bare "name.tld" opens as a website for. Only common
 *  ones that aren't also file extensions: "app.py" and "main.rs" are files. */
const URL_TLDS = new Set(
  "com org net io dev app ai co edu gov me in uk us ca de fr jp au xyz tech info so gg tv ly fm to cc site online store blog news page".split(" ")
);

/** The address to open for a typed URL ("github.com/x", "https://…",
 *  "localhost:3000"); null for anything else. */
export function urlOf(query: string) {
  const q = query.trim();
  if (!q || /\s/.test(q)) return null;
  if (/^https?:\/\/[^/]/i.test(q)) return q;
  if (/^(localhost|\d{1,3}(\.\d{1,3}){3})(:\d+)?([/?#]|$)/i.test(q)) return `http://${q}`;
  const host = /^((?:[a-z0-9-]+\.)+([a-z]{2,}))(:\d+)?([/?#]|$)/i.exec(q);
  if (!host) return null;
  if (!/^www\./i.test(host[1]) && !URL_TLDS.has(host[2].toLowerCase())) return null;
  return `https://${q}`;
}
