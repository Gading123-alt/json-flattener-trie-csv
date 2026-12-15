// Fastest nested JSON flattener to dotted CSV.
//
// One JSON.parse, then a recursive walk over a trie of key segments:
// each trie node caches its column index, so a repeated path costs one
// small-map lookup per key instead of building and hashing the whole
// dotted name again. Cells land in one flat [columnIndex, text, ...]
// array with a row-start table; the header names are sorted once with
// the default string sort, and each output line is a dense join over a
// reused array, flushed to disk in pieces.

import { readdirSync, readFileSync, openSync, writeSync, closeSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const inName = readdirSync(inDir)[0];
const rows = JSON.parse(readFileSync(inDir + '/' + inName, 'utf8'));

const NEEDS_QUOTE = /[",\r\n]/;
function quote(s) {
  if (!NEEDS_QUOTE.test(s)) return s;
  return '"' + (s.indexOf('"') < 0 ? s : s.replaceAll('"', '""')) + '"';
}

// Column registry: dotted name -> discovery index. Null prototype so
// keys like __proto__ and constructor are ordinary entries. A dotted
// key ("a.b") and the nested path a.b resolve to the same index here.
const nameToIndex = Object.create(null);
const names = [];

const cells = []; // flat pairs: column index, finished cell text
const rowStarts = new Array(rows.length);

// Trie node: [children map, column index or -1, full dotted name].
function register(node) {
  let idx = nameToIndex[node[2]];
  if (idx === undefined) {
    idx = names.length;
    nameToIndex[node[2]] = idx;
    names.push(node[2]);
  }
  node[1] = idx;
  return idx;
}

function walk(obj, node) {
  const children = node[0];
  for (const k in obj) {
    let child = children[k];
    if (child === undefined) {
      child = [Object.create(null), -1, node[2] ? node[2] + '.' + k : k];
      children[k] = child;
    }
    const v = obj[k];
    const t = typeof v;
    if (t === 'string') {
      cells.push(child[1] < 0 ? register(child) : child[1], quote(v));
    } else if (t === 'object') {
      if (v === null) {
        cells.push(child[1] < 0 ? register(child) : child[1], '');
      } else if (Array.isArray(v)) {
        cells.push(child[1] < 0 ? register(child) : child[1], quote(JSON.stringify(v)));
      } else {
        walk(v, child);
      }
    } else {
      // number or boolean: String() matches JSON.stringify for both
      cells.push(child[1] < 0 ? register(child) : child[1], '' + v);
    }
  }
}

const root = [Object.create(null), -1, ''];
for (let r = 0; r < rows.length; r++) {
  rowStarts[r] = cells.length;
  walk(rows[r], root);
}

// Header order is the default sort; pos maps discovery index to it.
const sorted = names.slice().sort();
const nCols = sorted.length;
const pos = new Array(nCols);
for (let j = 0; j < nCols; j++) pos[nameToIndex[sorted[j]]] = j;

const outName = inName.endsWith('.in') ? inName.slice(0, -3) + '.out' : inName + '.out';
const fd = openSync(outDir + '/' + outName, 'w');
const parts = [];
let header = '';
for (let j = 0; j < nCols; j++) header += (j ? ',' : '') + quote(sorted[j]);
parts.push(header + '\n');

const line = new Array(nCols);
for (let r = 0; r < rows.length; r++) {
  line.fill('');
  const end = r + 1 < rows.length ? rowStarts[r + 1] : cells.length;
  for (let p = rowStarts[r]; p < end; p += 2) line[pos[cells[p]]] = cells[p + 1];
  parts.push(line.join(','), '\n');
  if (parts.length >= 1024) {
    writeSync(fd, parts.join(''));
    parts.length = 0;
  }
}
if (parts.length) writeSync(fd, parts.join(''));
closeSync(fd);
