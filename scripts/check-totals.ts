/**
 * Do the numbers the site advertises still match what the site has?
 *
 * `src/lib/constants/totals.ts` holds RESOURCE_TOTAL and STANDARD_TOTAL as
 * hard-coded constants, deliberately: the pricing page has to render when the
 * database is unreachable, and "0 resources" is a worse failure than a stale
 * count. Nothing about that is wrong. What was missing is anything that
 * notices when the constant and the content drift apart.
 *
 * They did. RESOURCE_TOTAL read 2787 while the sheet held 2809, and the two
 * appeared on one screen at the same time: the library hero counts what the
 * sheet returns, so it said "2,809 in the library", while the sign-in panel
 * reads the constant and offered "All 2,787 resources" to a teacher deciding
 * whether to make an account. Nobody had mistyped anything. The sheet had
 * simply grown and the constant had not.
 *
 * Exact equality is the right test, not a tolerance band. Both numbers render
 * together, so any difference at all is a visible contradiction -- and the
 * real drift was 0.78%, which any tolerance loose enough to be worth having
 * would have waved through.
 *
 * So this fails the moment the sheet grows, which is the intent: the constant
 * is a published claim, and the fix is the one line this prints.
 *
 * Exit codes: 0 both match, 1 a constant is wrong, 2 a source was unreachable
 * so nothing could be compared. A 2 is not a drift -- it is this check
 * declining to guess, because the constants exist precisely so the site
 * survives an unreachable source, and failing the build over a dropped
 * connection would contradict the reason they are constants.
 */
import { RESOURCE_TOTAL, STANDARD_TOTAL } from "@/lib/constants/totals";
import { getResources } from "@/lib/utils/resources";
import { db } from "@/lib/db";
import { standards, standard_unpacks, lesson_blueprints } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

interface Line {
  name: string;
  constant: string;
  declared: number;
  live: number | null;
  /** Why the live number could not be read, when it could not. */
  unreachable?: string;
  fix: string;
}

const lines: Line[] = [];

/**
 * Resources, from the Google Sheet.
 *
 * getResources() returns [] when the fetch throws, so zero is "could not
 * reach the sheet", never "the library is empty". Treating those the same
 * would turn every offline run into a red build.
 */
const resources = await getResources();
lines.push({
  name: "Resources in the library",
  constant: "RESOURCE_TOTAL",
  declared: RESOURCE_TOTAL,
  live: resources.length || null,
  unreachable: resources.length ? undefined : "the Google Sheet returned nothing",
  fix: "src/lib/constants/totals.ts",
});

/**
 * Standards, from the database.
 *
 * STANDARD_TOTAL counts standards "carrying a full unpack and lesson
 * blueprint", so count exactly that rather than the standards table, which
 * would overstate the day a standard is seeded ahead of its unpack. Both
 * child tables join on standard_code.
 */
try {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(standards)
    .where(
      sql`exists (select 1 from ${standard_unpacks} u where u.standard_code = ${standards.code})
          and exists (select 1 from ${lesson_blueprints} b where b.standard_code = ${standards.code})`,
    );
  const complete = row?.n ?? 0;
  lines.push({
    name: "Standards fully written up",
    constant: "STANDARD_TOTAL",
    declared: STANDARD_TOTAL,
    live: complete || null,
    unreachable: complete ? undefined : "the standards tables came back empty",
    fix: "src/lib/constants/totals.ts",
  });
} catch (error) {
  lines.push({
    name: "Standards fully written up",
    constant: "STANDARD_TOTAL",
    declared: STANDARD_TOTAL,
    live: null,
    unreachable: error instanceof Error ? error.message.slice(0, 120) : String(error),
    fix: "src/lib/constants/totals.ts",
  });
}

console.log("Advertised totals vs the content behind them\n");

let wrong = 0;
let unchecked = 0;

for (const line of lines) {
  if (line.live === null) {
    unchecked++;
    console.log(`  ??    ${line.name.padEnd(28)} ${line.constant} = ${line.declared.toLocaleString()}`);
    console.log(`        could not check: ${line.unreachable}`);
    continue;
  }

  const ok = line.live === line.declared;
  if (!ok) wrong++;

  console.log(
    `  ${ok ? "ok  " : "FAIL"}  ${line.name.padEnd(28)} ` +
      `${line.constant} = ${line.declared.toLocaleString()}, actual ${line.live.toLocaleString()}`,
  );

  if (!ok) {
    const drift = line.live - line.declared;
    const direction = drift > 0 ? "understates" : "overstates";
    console.log(
      `        the site ${direction} by ${Math.abs(drift).toLocaleString()}` +
        (drift < 0 ? " -- it is claiming content that is not there" : ""),
    );
    console.log(`        set ${line.constant} = ${line.live} in ${line.fix}`);
  }
}

console.log("");

if (wrong) {
  console.log(`${wrong} total${wrong > 1 ? "s are" : " is"} out of date. Every page showing it is wrong.`);
  process.exit(1);
}

if (unchecked) {
  console.log(
    `${unchecked} total${unchecked > 1 ? "s" : ""} could not be checked. ` +
      `Nothing is known to be wrong, but nothing was confirmed either.`,
  );
  process.exit(2);
}

console.log("Both totals match the content behind them.");
process.exit(0);
