// Deterministic BotArena bidding strategy.
//
// How the strategy chooses a bid: for each moment, the cost is
// 3 points per capacity unit of the order's size (cost = 3 * size).
// A valid bid exists only when the ceiling is above the cost and
// the remaining capacity is at least the order's size. When a valid
// bid exists, this strategy bids cost + 1 + floor((ceiling - cost) / 2),
// i.e. one above the cost plus half of the room between the cost and
// the ceiling, rounded down. Otherwise it passes.
// The strategy is fully deterministic: it uses no randomness, no
// clock, and no state beyond the line it is answering, so two runs
// on the same input write exactly the same bytes.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

interface Moment {
  order: number;
  size: number;
  ceiling: number;
  capacity: number;
  seat: number;
}

const COST_PER_UNIT: number = 3;

function chooseAction(moment: Moment): string {
  const cost: number = COST_PER_UNIT * moment.size;
  const hasValidBid: boolean = moment.ceiling > cost && moment.capacity >= moment.size;
  if (!hasValidBid) {
    return 'pass';
  }
  const bid: number = cost + 1 + Math.floor((moment.ceiling - cost) / 2);
  return String(bid);
}

function main(): void {
  const inputDir: string = process.env.MAKEFUN_INPUT_DIR || '/input';
  const outputDir: string = process.env.MAKEFUN_OUTPUT_DIR || '/output';

  // Finding the input file, tightened for determinism: the order
  // readdirSync returns names in depends on the filesystem, so the
  // .in names are sorted first and the first one in sorted order is
  // taken. Sorting makes the choice stable and reproducible: with
  // more than one .in file present, every run on every machine picks
  // the same file, instead of whichever the filesystem listed first.
  // (The rules promise exactly one .in file; this only governs the
  // abnormal case, and changes nothing when there is just one.)
  const entries: string[] = readdirSync(inputDir)
    .filter((name: string): boolean => name.endsWith('.in'))
    .sort();
  if (entries.length === 0) {
    throw new Error('no .in file found in input directory');
  }
  const inputName: string = entries[0];
  const id: string = inputName.slice(0, inputName.length - '.in'.length);

  let text: string = readFileSync(join(inputDir, inputName), 'utf8');
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }
  text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  const lines: string[] = text.split('\n');
  const declaredN: number = Number(lines[0].trim());

  // Parsing hardening: trust the complete moment lines actually
  // read, not only the count declared on line 1. If the two disagree
  // (declared N larger or smaller than the lines present), answers
  // are produced for exactly the complete lines that are there, in
  // file order: a line counts only when it holds exactly five finite
  // numbers, and blank lines (such as the empty tail left by the
  // final newline) are not moment lines. This changes no answer on
  // well-formed input, where the complete lines are exactly the N
  // declared lines, parsed the same way and fed to the same formula;
  // it only keeps a malformed count from inventing moments out of
  // missing lines or silently dropping real ones.
  const moments: Moment[] = [];
  for (let i: number = 1; i < lines.length; i++) {
    const raw: string = lines[i].trim();
    if (raw === '') {
      continue;
    }
    const parts: string[] = raw.split(/\s+/);
    if (parts.length !== 5) {
      continue;
    }
    const values: number[] = parts.map((part: string): number => Number(part));
    if (values.some((value: number): boolean => !Number.isFinite(value))) {
      continue;
    }
    moments.push({
      order: values[0],
      size: values[1],
      ceiling: values[2],
      capacity: values[3],
      seat: values[4],
    });
  }
  // declaredN is read only for the comparison described above; the
  // governing count is moments.length, the complete lines present.
  void declaredN;

  const answers: string[] = moments.map((moment: Moment): string => chooseAction(moment));

  mkdirSync(outputDir, { recursive: true });
  const output: string = answers.join('\n') + '\n';
  writeFileSync(join(outputDir, id + '.out'), output, 'utf8');
}

main();
