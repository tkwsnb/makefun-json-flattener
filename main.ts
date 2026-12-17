const {
  closeSync,
  openSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  writeSync,
} = process.getBuiltinModule("node:fs");

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

const files = readdirSync(inDir);
let inFile = "";
for (let i = 0; i < files.length; i++) {
  if (files[i].endsWith(".in")) {
    inFile = files[i];
    break;
  }
}

const outPath = outDir + "/" + inFile.slice(0, -3) + ".out";
const rows = JSON.parse(readFileSync(inDir + "/" + inFile, "utf8"));
const rowCount = rows.length;

if (rowCount === 0) {
  writeFileSync(outPath, "\n");
  process.exit(0);
}

const NEEDS_QUOTE = /[,"\r\n]/;

function quoteField(s) {
  if (!NEEDS_QUOTE.test(s)) return s;
  if (s.indexOf('"') === -1) return '"' + s + '"';
  return '"' + s.split('"').join('""') + '"';
}

const colMap = Object.create(null);
const colNames = [];
let colCount = 0;

const allCols = [];
const allVals = [];
const rowEnds = new Int32Array(rowCount);

const trieRoot = { idx: -1, path: "", children: Object.create(null) };

function getColIdx(node) {
  let idx = node.idx;
  if (idx === -1) {
    const p = node.path;
    idx = colMap[p];
    if (idx === undefined) {
      idx = colCount++;
      colMap[p] = idx;
      colNames.push(p);
    }
    node.idx = idx;
  }
  return idx;
}

function walk(obj, parent) {
  let children = parent.children;
  if (children === null) {
    children = Object.create(null);
    parent.children = children;
  }
  const ppath = parent.path;
  for (const key in obj) {
    let node = children[key];
    if (node === undefined) {
      node = {
        idx: -1,
        path: ppath.length === 0 ? key : ppath + "." + key,
        children: null,
      };
      children[key] = node;
    }
    const val = obj[key];
    if (val !== null && typeof val === "object") {
      if (Array.isArray(val)) {
        allCols.push(getColIdx(node));
        allVals.push(quoteField(JSON.stringify(val)));
      } else {
        walk(val, node);
      }
    } else {
      const idx = getColIdx(node);
      if (val !== null) {
        if (typeof val === "string") {
          if (val.length !== 0) {
            allCols.push(idx);
            allVals.push(quoteField(val));
          }
        } else if (typeof val === "number") {
          allCols.push(idx);
          allVals.push(String(val));
        } else {
          allCols.push(idx);
          allVals.push(val ? "true" : "false");
        }
      }
    }
  }
}

for (let i = 0; i < rowCount; i++) {
  walk(rows[i], trieRoot);
  rowEnds[i] = allCols.length;
}

if (colCount === 0) {
  writeFileSync(outPath, "\n".repeat(rowCount + 1));
  process.exit(0);
}

colNames.sort();

const remap = new Int32Array(colCount);
const headerParts = new Array(colCount);
for (let i = 0; i < colCount; i++) {
  const name = colNames[i];
  remap[colMap[name]] = i;
  headerParts[i] = quoteField(name);
}

const lastCol = colCount - 1;
const commas = ",".repeat(lastCol);
const sparseThresh = Math.min(colCount >> 3, 48);
const posArr = new Int32Array(sparseThresh + 1);
const valArr = new Array(sparseThresh + 1);
let rowBuf = null;

const fd = openSync(outPath, "w");
let chunk = headerParts.join(",") + "\n";
let start = 0;

for (let i = 0; i < rowCount; i++) {
  const end = rowEnds[i];
  const k = end - start;
  if (k === 0) {
    chunk += commas + "\n";
  } else if (k <= sparseThresh) {
    for (let j = 0; j < k; j++) {
      const p = remap[allCols[start + j]];
      const v = allVals[start + j];
      let m = j;
      while (m > 0 && posArr[m - 1] > p) {
        posArr[m] = posArr[m - 1];
        valArr[m] = valArr[m - 1];
        m--;
      }
      posArr[m] = p;
      valArr[m] = v;
    }
    let prev = 0;
    for (let j = 0; j < k; j++) {
      const p = posArr[j];
      if (p > prev) chunk += commas.slice(0, p - prev);
      chunk += valArr[j];
      prev = p;
    }
    if (lastCol > prev) chunk += commas.slice(0, lastCol - prev);
    chunk += "\n";
  } else {
    if (rowBuf === null) rowBuf = new Array(colCount).fill("");
    for (let j = start; j < end; j++) rowBuf[remap[allCols[j]]] = allVals[j];
    chunk += rowBuf.join(",") + "\n";
    for (let j = start; j < end; j++) rowBuf[remap[allCols[j]]] = "";
  }
  if (chunk.length >= 131072) {
    writeSync(fd, chunk);
    chunk = "";
  }
  start = end;
}

if (chunk.length > 0) writeSync(fd, chunk);
closeSync(fd);
