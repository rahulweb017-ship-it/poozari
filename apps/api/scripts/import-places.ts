/**
 * Loads the astrology place picker's places from GeoNames (CC BY 4.0,
 * https://www.geonames.org) into the GeoName table:
 *   - every inhabited place in India, down to villages (IN.zip)
 *   - towns of 1,000+ people everywhere else (cities1000.zip)
 *
 *   pnpm --filter @poozari/api places:import              # skip if already loaded
 *   pnpm --filter @poozari/api places:import --force      # replace what is there
 *   pnpm --filter @poozari/api places:import --dir <path> # use files already downloaded
 *   pnpm --filter @poozari/api places:import --optional   # never fail (used on deploy)
 *
 * The files needed are IN.zip, cities1000.zip, admin1CodesASCII.txt,
 * admin2Codes.txt and countryInfo.txt from https://download.geonames.org/export/dump/.
 */
import { PrismaClient, type Prisma } from '@prisma/client';
import { placeSearchKey } from '@poozari/shared';
import { strFromU8, unzipSync } from 'fflate';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const SOURCE = 'https://download.geonames.org/export/dump/';
const BATCH = 2000; // 12 columns each, well under Postgres' 32,767 bind parameters
/** Populated-place codes that are not places anyone is born in today. */
const SKIP_CODES = new Set(['PPLQ', 'PPLH', 'PPLW', 'PPLCH']);
const DEVANAGARI = /[\u0900-\u097F]/;

const args = process.argv.slice(2);
const force = args.includes('--force');
const optional = args.includes('--optional');
const dirIndex = args.indexOf('--dir');
const dir = dirIndex >= 0 ? args[dirIndex + 1] : undefined;

const prisma = new PrismaClient();

async function fetchFile(name: string): Promise<Uint8Array> {
  if (dir) return new Uint8Array(await readFile(join(dir, name)));
  const res = await fetch(SOURCE + name);
  if (!res.ok) throw new Error(`Download of ${name} failed: HTTP ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

async function textFile(name: string): Promise<string> {
  return strFromU8(await fetchFile(name));
}

/** The one .txt inside a GeoNames country or cities zip. */
async function zippedText(name: string): Promise<string> {
  const files = unzipSync(await fetchFile(name), {
    filter: (f) => f.name.endsWith('.txt') && !f.name.startsWith('readme'),
  });
  const [only] = Object.values(files);
  if (!only) throw new Error(`${name} has no data file`);
  return strFromU8(only);
}

/** "IN.36" → "Uttar Pradesh" (and "IN.36.197" → "Varanasi" for districts). */
function codeNames(text: string, clean: (s: string) => string = (s) => s): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of text.split('\n')) {
    const [code, name] = line.split('\t');
    if (code && name) map.set(code, clean(name.trim()));
  }
  return map;
}

/** "ES" → "Spain", from countryInfo.txt (comment lines start with #). */
function countryNames(text: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of text.split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const cols = line.split('\t');
    if (cols[0] && cols[4]) map.set(cols[0], cols[4]);
  }
  return map;
}

const cleanDistrict = (s: string) => s.replace(/^District\s+/i, '').replace(/\s+District$/i, '');

/** The Latin letter each Devanagari initial is usually written with. */
const INITIALS: [RegExp, string][] = [
  [/^[कखक़ख़]/, 'k'], [/^[गघग़]/, 'g'], [/^[चछ]/, 'c'], [/^[जझज़]/, 'j'], [/^[टठतथ]/, 't'],
  [/^[डढदधड़ढ़]/, 'd'], [/^[नण]/, 'n'], [/^[पफफ़]/, 'p'], [/^[बभ]/, 'b'], [/^म/, 'm'],
  [/^य/, 'y'], [/^र/, 'r'], [/^ल/, 'l'], [/^व/, 'v'], [/^[शषस]/, 's'], [/^ह/, 'h'],
  [/^[अआ]/, 'a'], [/^[इई]/, 'i'], [/^[उऊ]/, 'u'], [/^[एऐ]/, 'e'], [/^[ओऔ]/, 'o'],
];
const ALSO: Record<string, string> = { w: 'v', f: 'p', z: 'j', q: 'k', x: 'k', c: 'k' };

/**
 * The Hindi name to show: the one that sounds like the English name where
 * there is a choice (Varanasi → वाराणसी rather than काशी).
 */
function preferredHindi(names: string[], latin: string): string {
  if (names.length < 2) return names[0] ?? '';
  const first = latin[0];
  const want = new Set([first, ALSO[first]]);
  return names.find((n) => want.has(INITIALS.find(([re]) => re.test(n))?.[1] ?? '')) ?? names[0];
}

interface Parsed {
  place: Prisma.GeoNameCreateManyInput;
  hindi: string[];
}

function parse(
  text: string,
  lookups: { states: Map<string, string>; districts: Map<string, string>; countries: Map<string, string> },
  keep: (countryCode: string) => boolean,
): Parsed[] {
  const rows: Parsed[] = [];
  for (const line of text.split('\n')) {
    const c = line.split('\t');
    // 6 = feature class, 7 = feature code: only inhabited places.
    if (c.length < 18 || c[6] !== 'P' || SKIP_CODES.has(c[7])) continue;
    const countryCode = c[8];
    const tz = c[17];
    if (!keep(countryCode) || !tz) continue;
    const name = c[1];
    const searchKey = placeSearchKey(c[2] || name);
    if (!searchKey) continue;
    const hindi = [...new Set(c[3].split(',').map((alt) => alt.trim()).filter((alt) => DEVANAGARI.test(alt)))];
    rows.push({
      hindi,
      place: {
        id: Number(c[0]),
        name,
        nameHi: preferredHindi(hindi, searchKey),
        searchKey,
        district: lookups.districts.get(`${countryCode}.${c[10]}.${c[11]}`) ?? '',
        state: lookups.states.get(`${countryCode}.${c[10]}`) ?? '',
        countryCode,
        country: lookups.countries.get(countryCode) ?? countryCode,
        lat: Number(c[4]),
        lng: Number(c[5]),
        tz,
        population: Number(c[14]) || 0,
      },
    });
  }
  return rows;
}

async function main() {
  const existing = await prisma.geoName.count();
  if (existing > 0 && !force) {
    console.log(`Places already loaded (${existing.toLocaleString()}). Use --force to reload.`);
    return;
  }

  console.log(`Reading GeoNames data from ${dir ?? SOURCE}`);
  const lookups = {
    states: codeNames(await textFile('admin1CodesASCII.txt')),
    districts: codeNames(await textFile('admin2Codes.txt'), cleanDistrict),
    countries: countryNames(await textFile('countryInfo.txt')),
  };
  const india = parse(await zippedText('IN.zip'), lookups, (cc) => cc === 'IN');
  const world = parse(await zippedText('cities1000.zip'), lookups, (cc) => cc !== 'IN');
  const rows = [...india, ...world];
  console.log(`Parsed ${india.length.toLocaleString()} places in India and ${world.length.toLocaleString()} elsewhere`);

  // Hindi names go with their place (onDelete: Cascade).
  if (existing > 0) await prisma.geoName.deleteMany();
  for (let i = 0; i < rows.length; i += BATCH) {
    await prisma.geoName.createMany({ data: rows.slice(i, i + BATCH).map((r) => r.place), skipDuplicates: true });
    if ((i / BATCH) % 50 === 0) console.log(`  ${Math.min(i + BATCH, rows.length).toLocaleString()} / ${rows.length.toLocaleString()}`);
  }
  const hindi = rows.flatMap((r) => r.hindi.map((name) => ({ geoNameId: r.place.id, name })));
  for (let i = 0; i < hindi.length; i += BATCH) {
    await prisma.geoNameHindi.createMany({ data: hindi.slice(i, i + BATCH), skipDuplicates: true });
  }
  console.log(
    `Loaded ${(await prisma.geoName.count()).toLocaleString()} places and ${(await prisma.geoNameHindi.count()).toLocaleString()} Hindi names.`,
  );
}

main()
  .catch((err) => {
    console.error(`Place import failed: ${err instanceof Error ? err.message : err}`);
    if (optional) {
      console.error('Continuing: the place picker falls back to its built-in list of major cities.');
    } else {
      process.exitCode = 1;
    }
  })
  .finally(() => prisma.$disconnect());
