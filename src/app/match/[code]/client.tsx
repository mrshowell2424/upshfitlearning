"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/providers/AuthProvider";
import { useMatchTab, type MatchTab } from "./tab-context";
import { kidDefinition } from "@/lib/utils/unpack";
import type { DokLevel } from "@/lib/utils/unpack";
import { UpgradeModal } from "@/components/shared/UpgradeModal";
import { scienceLabel, standardHref } from "@/lib/utils/standards";
import type { standards, lesson_blueprints, standard_unpacks } from "@/lib/db/schema";
import type { Resource } from "@/lib/utils/resources";

/*
 * What this page is handed.
 *
 * Taken from the schema and from the two routes that build these objects,
 * rather than described again here, so a column that changes type shows up as
 * an error in the markup that renders it. These are all `import type`, which
 * is erased before the bundle is built -- no drizzle reaches the browser.
 */
type UnpackRow = typeof standard_unpacks.$inferSelect;
type BlueprintRow = typeof lesson_blueprints.$inferSelect;
type StandardRow = typeof standards.$inferSelect;

/**
 * The standard as page.tsx hands it over: not the row. The code and the grade
 * labels are worked out there, and three of the row's columns are renamed on
 * the way through.
 */
type Standard = {
  code: string;
  grade: string | null;
  gradeLabel: string;
  name: StandardRow["name"] | null;
  text: StandardRow["plain_reading"];
  learningTarget: StandardRow["learning_target"];
  scienceTags: string[];
};

/** A step of the route, renamed from the row's own name/science_tag. */
type BlueprintStep = {
  title: string;
  minutes: number;
  body: string;
  scienceTag: string;
};

/** The blueprint as page.tsx hands it over: camelCase, and never null inside. */
type Blueprint = {
  title: BlueprintRow["title"];
  badge: BlueprintRow["badge"];
  routeName: BlueprintRow["route_name"];
  routeLine: BlueprintRow["route_line"];
  successCriteria: NonNullable<BlueprintRow["success_criteria"]>;
  steps: BlueprintStep[];
  efSupports: NonNullable<BlueprintRow["ef_supports"]>;
  tech: BlueprintRow["tech"];
  techPurpose: BlueprintRow["tech_purpose"];
  aiPrompts: NonNullable<BlueprintRow["ai_prompts"]>;
  assessment: NonNullable<BlueprintRow["assessment"]>;
  whyItWorks: NonNullable<BlueprintRow["why_it_works"]>;
};

/** The unpack as /api/match/[code]/premium reshapes it: renamed, never null. */
type Unpack = {
  verbs: NonNullable<UnpackRow["verbs"]>;
  concepts: NonNullable<UnpackRow["concepts"]>;
  vocabulary: NonNullable<UnpackRow["vocabulary"]>;
  priorSkills: NonNullable<UnpackRow["prior_skills"]>;
  priorStandards: NonNullable<UnpackRow["prior_standards"]>;
  futureStandards: NonNullable<UnpackRow["future_standards"]>;
  challenges: NonNullable<UnpackRow["challenges"]>;
  masteryStatement: UnpackRow["mastery_statement"];
  ladder: NonNullable<UnpackRow["ladder"]>;
  dok: DokLevel | undefined;
};

/** The whole All-Access payload the client fetches once it has a session. */
type Premium = { unpack: Unpack | null; resources: Resource[] };

/**
 * What travels in the HTML for a teacher who has not paid: counts, never
 * content. Built in page.tsx beside the comment explaining why.
 */
type PremiumSummary = {
  hasUnpack: boolean;
  verbs: number;
  concepts: number;
  vocabulary: number;
  ladder: number;
  challenges: number;
  priorStandards: number;
  futureStandards: number;
  resources: number;
};

type LoadState = "idle" | "loading" | "ready" | "error";
type OpenTab = (tab: MatchTab) => void;

/**
 * The generator is built and works, but it is switched off here until three
 * things are true: an ANTHROPIC_API_KEY exists, the route checks entitlement
 * (it currently accepts any caller, so a key would be a bill anyone could
 * run up), and it is pointed at a current model. Showing a tab that returns
 * "not configured on this environment" is worse than not showing it.
 *
 * Flip this to true once /api/generate-lesson is keyed and gated.
 */
/**
 * What /api/generate-lesson sends back. The route hands through whatever JSON
 * the model produced, so every field is optional: this describes what the
 * preview below reads, not a contract the model is held to.
 */
type GeneratedLesson = {
  content?: {
    title?: string
    instructions?: string
    description?: string
    slides?: Array<{ number?: number; title?: string; bullets?: string[] }>
    sections?: Array<{ heading?: string; content?: string; bullets?: string[] }>
    criteria?: Array<{ skill?: string; proficiency_levels?: unknown[] }>
  }
}

const GENERATOR_ENABLED = false;

// The lesson blueprint is the free taste; the others are All-Access.
const tabs: { id: MatchTab; label: string; premium: boolean }[] = [
  { id: "blueprint", label: "Lesson blueprint", premium: false },
  { id: "unpack", label: "Unpack the standard", premium: true },
  { id: "resources", label: "Resources to remix", premium: true },
  ...(GENERATOR_ENABLED
    ? [{ id: "generate" as MatchTab, label: "Make it for my learners", premium: true }]
    : []),
];

/**
 * Section-label colors. Each kind of information keeps the same hue everywhere
 * it appears, so a teacher learns the page once — coral is what students do,
 * violet is the standard's own machinery, teal is learning science.
 */
const LABEL = {
  violet: "#4E4168",
  indigo: "#4338CA",
  teal: "#345561",
  coral: "var(--color-coral-ink)",
  crimson: "#B4245C",
  blue: "var(--color-link-blue)",
  rust: "#B4482C",
  amber: "#B76E00",
};

// The route every blueprint runs, named so the eight steps below read as a shape.
const ROUTE_PHASES = [
  { name: "Retrieve", caption: "Activate prior knowledge", color: "var(--color-pink-ink)" },
  { name: "Learn", caption: "Model & think aloud", color: "var(--color-amber-ink)" },
  { name: "Practice", caption: "Guided & collaborative", color: "var(--color-teal-ink)" },
  { name: "Apply", caption: "Independent practice", color: "var(--color-link-blue)" },
  { name: "Reflect", caption: "Metacognition & reflection", color: "var(--color-lavender-ink)" },
];

export function MatchDetailClient({
  standard,
  standard_code,
  blueprint,
  premiumSummary,
  userTier = "free",
}: {
  standard: Standard;
  standard_code: string;
  blueprint: Blueprint | null;
  premiumSummary: PremiumSummary;
  userTier?: string;
}) {
  const { activeTab, setActiveTab } = useMatchTab();
  const { isPremium, isLoading, session } = useAuth();

  // Trust the live session over the server-rendered default
  const hasAllAccess = isPremium || userTier === "pro" || userTier === "school";

  const current = tabs.find((t) => t.id === activeTab);
  // Don't flash a paywall while the session is still resolving
  const locked = !isLoading && !hasAllAccess && !!current?.premium;

  /**
   * The unpack and resources are not rendered by the server — they would be
   * readable by anyone in the page source. They are fetched here instead, with
   * the session's access token, and the route decides entitlement afresh.
   *
   * There is deliberately no "cancelled" flag. A previous version had one, and
   * combined with the de-duplication guard below it produced a request that
   * could never finish: React runs an effect twice in development, so the first
   * run started the fetch and its cleanup cancelled it, while the second run
   * hit the guard and started nothing. The response arrived, saw the flag, and
   * dropped the payload. The tab loaded forever.
   *
   * The guard alone is enough — only one request is ever in flight per
   * standard, and a late response setting state after unmount is harmless in
   * React 18 and later.
   */
  const [premium, setPremium] = useState<Premium | null>(null);
  const [premiumState, setPremiumState] = useState<LoadState>("idle");
  const [premiumError, setPremiumError] = useState<string | null>(null);

  /** Which standard we have already asked for, so a re-render cannot re-ask. */
  const requestedFor = useRef<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const retryPremium = () => {
    requestedFor.current = null;
    setPremiumError(null);
    setPremiumState("idle");
    setAttempt((n) => n + 1);
  };

  useEffect(() => {
    if (isLoading || !hasAllAccess) return;
    // Wait for the token rather than failing without one — it arrives a moment
    // after entitlement does.
    if (!session?.access_token) return;

    const key = `${standard_code}:${session.access_token.slice(-12)}`;
    if (requestedFor.current === key) return;
    requestedFor.current = key;

    setPremiumState("loading");
    setPremiumError(null);

    const load = async () => {
      // Never hang: a request with no answer is worse than a clear failure,
      // because the page has nothing to say and no way out of saying it.
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), 15000);

      try {
        // Taken from AuthProvider rather than read again here. A second,
        // independent read of the session is what caused this to report an
        // expired session while the header showed a signed-in teacher.
        const token = session?.access_token;
        if (!token) {
          throw new Error(
            "We could not read your sign-in. Try signing out and back in."
          );
        }

        const response = await fetch(
          `/api/match/${encodeURIComponent(standard_code)}/premium`,
          { headers: { Authorization: `Bearer ${token}` }, signal: abort.signal }
        );

        if (response.status === 403) {
          throw new Error("This account does not have All-Access.");
        }
        if (!response.ok) {
          throw new Error(`The server returned ${response.status}.`);
        }

        setPremium(await response.json());
        setPremiumState("ready");
      } catch (error) {
        const failure = error as { name?: string; message?: string } | null;
        const message =
          failure?.name === "AbortError"
            ? "That took too long to load."
            : failure?.message || "Something went wrong.";
        console.error("Could not load All-Access content:", error);
        setPremiumError(message);
        setPremiumState("error");
      } finally {
        clearTimeout(timer);
      }
    };

    load();
  }, [isLoading, hasAllAccess, standard_code, attempt, session?.access_token]);

  const unpack = premium?.unpack ?? null;
  const resources = premium?.resources ?? null;
  // Entitled, but the payload is still in flight
  const awaitingPremium = hasAllAccess && !!current?.premium && premiumState !== "ready";

  return (
    <div>
      {/* Tab navigation — pills, so the four views read as equal choices */}
      <div className="flex flex-wrap gap-3 mb-8">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 min-h-[48px] px-6 rounded-full font-semibold text-[15px] border transition-colors ${
                isActive
                  ? "bg-charcoal text-white border-charcoal"
                  : "bg-white text-charcoal border-border-strong hover:bg-gray-050"
              }`}
            >
              {tab.label}
              {!isLoading && !hasAllAccess && tab.premium && (
                <LockIcon className="w-3 h-3 opacity-60" />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      <LockedOverlay locked={locked} feature={current?.label ?? ""} summary={premiumSummary}>
        {activeTab === "blueprint" && (
          <BlueprintTab
            blueprint={blueprint}
            standard={standard}
            onOpenTab={setActiveTab}
          />
        )}
        {awaitingPremium ? (
          <PremiumLoading state={premiumState} detail={premiumError} onRetry={retryPremium} />
        ) : (
          <>
            {activeTab === "unpack" && (
              <UnpackTab unpack={unpack} standard={standard} onOpenTab={setActiveTab} />
            )}
            {activeTab === "resources" && (
              <ResourcesTab resources={resources} standard_code={standard_code} />
            )}
            {activeTab === "generate" && (
              <GenerateTab standard_code={standard_code} blueprint={blueprint} unpack={unpack} />
            )}
          </>
        )}
      </LockedOverlay>
    </div>
  );
}

function LockIcon({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 018 0v4" />
    </svg>
  );
}

/** Small wide-tracked caps label that opens every panel on this page. */
function SectionLabel({
  children,
  color,
  className = "",
}: {
  children: React.ReactNode;
  color: string;
  className?: string;
}) {
  return (
    <p
      className={`text-[11px] font-bold uppercase tracking-[0.14em] ${className}`}
      style={{ color }}
    >
      {children}
    </p>
  );
}

function Card({
  children,
  className = "",
  accent,
}: {
  children: React.ReactNode;
  className?: string;
  /** Optional: a card with no accent gets no coloured left border. */
  accent?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-hairline bg-white p-6 ${
        accent ? "border-l-4" : ""
      } ${className}`}
      style={accent ? { borderLeftColor: accent } : undefined}
    >
      {children}
    </div>
  );
}

/** Shown to an entitled teacher while the All-Access payload is on its way. */
function PremiumLoading({
  state,
  detail,
  onRetry,
}: {
  state: LoadState;
  detail: string | null;
  onRetry: () => void;
}) {
  if (state === "error") {
    return (
      <div className="rounded-2xl border border-hairline bg-white p-10 text-center">
        <p className="text-[17px] font-semibold text-charcoal mb-2">
          We could not load this section
        </p>
        {/* The specific reason, so a report says something useful */}
        <p className="text-[15px] text-text-muted mb-6">
          {detail || "The content did not arrive."}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="px-5 py-3 rounded-[10px] font-semibold text-white bg-coral-ink hover:bg-coral-ink-press transition-colors"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-hairline bg-white p-10 text-center">
      <p className="text-[15px] text-text-muted">Loading…</p>
    </div>
  );
}

/**
 * The All-Access wall.
 *
 * This used to render the real content behind a CSS blur, which meant the paid
 * material was delivered to every browser and one devtools edit away from being
 * read. The server no longer sends it at all, so there is nothing to blur —
 * instead the teaser is a count of what the section holds. It still shows a
 * teacher that something substantial is there, without being the thing itself.
 */
function LockedOverlay({
  locked,
  feature,
  summary,
  children,
}: {
  locked: boolean;
  feature: string;
  summary: PremiumSummary;
  children: React.ReactNode;
}) {
  if (!locked) return <div>{children}</div>;

  return (
    <div className="relative">
      <div className="pointer-events-none select-none" aria-hidden="true">
        <LockedPreview feature={feature} summary={summary} />
      </div>

      {/* Fade so the preview dissolves rather than being cut off */}
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-white" />

      <div className="absolute inset-0 flex items-start justify-center pt-16">
        <div className="bg-white border border-border rounded-2xl shadow-lg p-8 max-w-md text-center">
          <div className="w-12 h-12 rounded-full bg-coral/10 flex items-center justify-center mx-auto mb-4">
            <LockIcon className="w-5 h-5 text-coral-ink" />
          </div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-coral-ink mb-2">
            All Access
          </p>
          <h3 className="text-[22px] font-bold text-charcoal mb-3">
            {feature} needs a free account
          </h3>
          <p className="text-[15px] text-text-muted mb-6">
            The lesson blueprint is open to everyone. The deconstruction and the
            matched resources need an account — free, and no card.
          </p>
          <div className="flex flex-col gap-2">
            <Link
              href="/auth/signup"
              className="px-6 py-3 rounded-[10px] font-semibold text-white bg-coral-ink hover:bg-coral-ink-press transition-colors"
            >
              Create a free account
            </Link>
            <Link
              href="/auth/signin"
              className="text-sm font-semibold text-charcoal hover:text-coral-ink transition-colors"
            >
              Already have one? Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * What sits behind the wall, described rather than shown. Counts come from the
 * server, so they are accurate for this standard rather than generic marketing.
 */
function LockedPreview({ feature, summary }: { feature: string; summary: PremiumSummary }) {
  const rows = [
    { label: "Vocabulary in kid-friendly language", count: summary?.vocabulary },
    { label: "Rungs on the learning ladder", count: summary?.ladder },
    { label: "Common challenges, with fixes", count: summary?.challenges },
    { label: "Verbs the standard actually asks for", count: summary?.verbs },
    { label: "Resources matched to this standard", count: summary?.resources },
  ].filter((row) => typeof row.count === "number" && row.count > 0);

  return (
    <div className="rounded-2xl border border-hairline bg-white p-8 min-h-[420px]">
      <SectionLabel color={LABEL.violet}>{feature}</SectionLabel>
      <p className="text-[19px] font-bold text-charcoal mt-2 mb-6">
        Built for this standard, ready to teach
      </p>

      {rows.length > 0 ? (
        <ul className="space-y-3 max-w-md">
          {rows.map((row) => (
            <li key={row.label} className="flex items-baseline gap-3">
              <span
                className="text-[22px] font-bold tabular-nums w-10 shrink-0 text-right"
                style={{ color: "var(--color-teal-ink)" }}
              >
                {row.count}
              </span>
              <span className="text-[15px] text-text-body">{row.label}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[15px] text-text-muted max-w-md">
          The full deconstruction, and the resources that fit this standard.
        </p>
      )}
    </div>
  );
}

function NotAuthoredYet({ what }: { what: string }) {
  return (
    <div className="border border-border rounded-2xl p-10 text-center">
      <p className="text-[17px] font-semibold text-charcoal mb-2">
        No {what} for this standard yet
      </p>
      <p className="text-[15px] text-text-muted mb-6 max-w-md mx-auto">
        We build these by hand, standard by standard. This one is still on the
        list.
      </p>
      <Link
        href="/match"
        className="text-coral-ink font-semibold hover:text-coral-ink-press transition-colors"
      >
        Try another standard →
      </Link>
    </div>
  );
}

/**
 * A step's directions arrive as one run-on paragraph. Split it into the separate
 * moves a teacher makes, so they can be followed one at a time mid-lesson.
 * Splits only where a sentence ends and the next clearly begins, which keeps
 * "(2-3 minutes)." and "who, what, where, when, why, how" intact.
 */
function directionsFrom(body?: string): string[] {
  if (!body) return [];
  return body
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/** A checked list item — used for success criteria and assessment evidence. */
function CheckItem({ children, color }: { children: React.ReactNode; color: string }) {
  return (
    <li className="flex gap-2 text-[15px] text-text-body leading-snug">
      <span className="flex-shrink-0 mt-[3px]" style={{ color }} aria-hidden="true">
        ☑
      </span>
      <span>{children}</span>
    </li>
  );
}

function BlueprintTab({
  blueprint,
  standard,
  onOpenTab,
}: {
  blueprint: Blueprint | null;
  standard: Standard;
  onOpenTab: OpenTab;
}) {
  if (!blueprint) return <NotAuthoredYet what="lesson blueprint" />;

  const steps = blueprint.steps ?? [];

  return (
    <div>
      <div className="rounded-2xl border border-hairline overflow-hidden bg-white">

        <div className="p-5 md:p-6 space-y-5">
          {/* What it teaches, what success looks like, and why */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            <Card>
              <SectionLabel color={LABEL.violet} className="mb-3">
                Standard
              </SectionLabel>
              <p className="text-[16px] font-bold text-charcoal mb-1">{standard.code}</p>
              <p className="text-[15px] text-text-body leading-snug">{standard.name}</p>
            </Card>

            <Card>
              <SectionLabel color={LABEL.coral} className="mb-3">
                Learning target
              </SectionLabel>
              <p className="text-[15px] text-text-body leading-snug">
                {standard.learningTarget || "Learning target coming soon."}
              </p>
            </Card>

            <Card>
              <SectionLabel color={LABEL.teal} className="mb-3">
                Success criteria
              </SectionLabel>
              <ul className="space-y-2">
                {(blueprint.successCriteria ?? []).map((criteria, idx) => (
                  <CheckItem key={idx} color="var(--color-teal)">
                    {criteria}
                  </CheckItem>
                ))}
              </ul>
            </Card>

            <Card>
              <SectionLabel color={LABEL.indigo} className="mb-3">
                Learning science
              </SectionLabel>
              <ul className="space-y-1.5">
                {(standard.scienceTags ?? []).map((tag) => (
                  <li key={tag} className="text-[15px] text-text-body leading-snug">
                    · {tag}
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          {/* The route, named and drawn */}
          <Card>
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(200px,260px)_1fr] gap-6 items-center">
              <div>
                <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-charcoal mb-1">
                  Instructional route
                </p>
                {blueprint.routeName && (
                  <p className="text-[16px] font-bold mb-1" style={{ color: LABEL.teal }}>
                    {blueprint.routeName}
                  </p>
                )}
                <p className="text-[14px] text-text-muted leading-snug">
                  {blueprint.routeLine}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {ROUTE_PHASES.map((phase) => (
                  <div key={phase.name} className="text-center">
                    <span
                      className="block w-12 h-12 rounded-full mx-auto mb-3"
                      style={{ backgroundColor: phase.color }}
                      aria-hidden="true"
                    />
                    <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-charcoal">
                      {phase.name}
                    </p>
                    <p className="text-[12px] text-text-muted leading-snug mt-1">
                      {phase.caption}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {/* The lesson itself, step by step */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {steps.map((step, idx) => (
              <Card key={idx}>
                <div className="flex items-center gap-2 mb-2">
                  <span
                    className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-white text-[12px] font-bold"
                    style={{ backgroundColor: LABEL.violet }}
                  >
                    {idx + 1}
                  </span>
                  <p className="text-[13px] font-bold uppercase tracking-[0.06em] text-charcoal">
                    {step.title}
                  </p>
                </div>
                {step.minutes ? (
                  <p className="text-[13px] text-text-muted mb-2">{step.minutes} minutes</p>
                ) : null}
                <ol className="text-[15px] text-text-body leading-snug flex flex-col gap-1.5">
                  {directionsFrom(step.body).map((direction, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="font-semibold text-text-faint flex-shrink-0 tabular-nums">
                        {i + 1}.
                      </span>
                      <span>{direction}</span>
                    </li>
                  ))}
                </ol>
                {step.scienceTag && (
                  <p
                    className="text-[14px] font-semibold mt-3"
                    style={{ color: LABEL.teal }}
                  >
                    ({scienceLabel(step.scienceTag)})
                  </p>
                )}
              </Card>
            ))}
          </div>

          {/* The supporting decisions around the lesson */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            <Card accent={LABEL.blue}>
              <SectionLabel color={LABEL.blue} className="mb-3">
                Technology
              </SectionLabel>
              <p className="text-[15px] text-text-body leading-snug">
                {blueprint.tech || "No tech required."}
              </p>
              {blueprint.techPurpose && (
                <p className="text-[14px] mt-3" style={{ color: LABEL.coral }}>
                  Purpose: {blueprint.techPurpose}
                </p>
              )}
            </Card>

            <Card accent={LABEL.teal}>
              <SectionLabel color={LABEL.teal} className="mb-3">
                AI extension
              </SectionLabel>
              <ul className="space-y-2">
                {(blueprint.aiPrompts ?? []).map((prompt, idx) => (
                  <li key={idx} className="text-[15px] text-text-body leading-snug">
                    · {prompt}
                  </li>
                ))}
              </ul>
              <p
                className="text-[14px] mt-3 leading-snug"
                style={{ color: LABEL.coral }}
              >
                AI = thinking partner, not an answer machine.
              </p>
            </Card>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card accent={LABEL.coral}>
              <SectionLabel color={LABEL.coral} className="mb-3">
                Assessment
              </SectionLabel>
              <ul className="space-y-2">
                {(blueprint.assessment ?? []).map((item, idx) => (
                  <CheckItem key={idx} color="var(--color-coral)">
                    {item}
                  </CheckItem>
                ))}
              </ul>
            </Card>

            <Card accent={LABEL.rust}>
              <SectionLabel color={LABEL.rust} className="mb-3">
                Why this lesson works
              </SectionLabel>
              <ul className="space-y-1.5">
                {(blueprint.whyItWorks ?? []).map((reason, idx) => (
                  <li key={idx} className="text-[15px] text-text-body leading-snug">
                    · {reason}
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          {/* Executive function supports */}
          {blueprint.efSupports?.length > 0 && (
            <Card>
              <SectionLabel color={LABEL.violet} className="mb-3">
                Executive function supports
              </SectionLabel>
              <div className="flex flex-wrap gap-2">
                {blueprint.efSupports.map((support, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-[15px] text-charcoal"
                    style={{
                      backgroundColor: "rgba(0, 180, 166, 0.08)",
                      border: "1px solid rgba(0, 180, 166, 0.28)",
                    }}
                  >
                    <span style={{ color: "var(--color-teal-ink)" }} aria-hidden="true">
                      ☑
                    </span>
                    {support}
                  </span>
                ))}
              </div>
            </Card>
          )}

          {/* The thesis of the whole product */}
          <div className="rounded-2xl bg-gray-050 border border-hairline p-6 flex flex-wrap items-center justify-between gap-5">
            <p className="text-[16px] text-text-body leading-snug xl:whitespace-nowrap">
              <strong className="text-charcoal">The big idea:</strong>{" "}
              we don&apos;t just teach the standard. We design the learning so students can actually learn.
            </p>
            <div className="flex items-center gap-3 flex-wrap">
              {/* The first two chips are the two halves of the thesis, so each
                  leads to the thing it names: the standards themselves, and the
                  science the steps are built on. */}
              {[
                { label: "Standard", color: "var(--color-navy)", href: "/match" },
                { label: "Learning science", color: "var(--color-teal-ink)", href: "/learning-science" },
                { label: "Meaningful learning", color: LABEL.violet, href: null },
              ].map((chip, idx) => (
                <div key={chip.label} className="flex items-center gap-3">
                  {idx > 0 && <span className="text-text-faint" aria-hidden="true">→</span>}
                  {chip.href ? (
                    <Link
                      href={chip.href}
                      className="inline-block px-4 py-2.5 rounded-lg text-[13px] font-bold uppercase tracking-[0.08em] text-white hover:opacity-85 transition-opacity"
                      style={{ backgroundColor: chip.color }}
                    >
                      {chip.label}
                    </Link>
                  ) : (
                    <span
                      className="inline-block px-4 py-2.5 rounded-lg text-[13px] font-bold uppercase tracking-[0.08em] text-white"
                      style={{ backgroundColor: chip.color }}
                    >
                      {chip.label}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Where a teacher goes next */}
      <div className="flex flex-wrap gap-3 mt-6">
        <button
          onClick={() => onOpenTab("resources")}
          className="inline-flex items-center min-h-[52px] px-6 rounded-xl font-semibold text-[15px] bg-charcoal text-white hover:bg-charcoal/90 transition-colors"
        >
          Pull resources to remix
        </button>
      </div>
    </div>
  );
}

/**
 * Vocabulary is authored either as a plain term or as a term with a kid-friendly
 * definition. Accept both, and treat an em-dashed string as term + definition.
 */
function vocabEntry(item: Unpack["vocabulary"][number]): {
  term: string;
  definition: string | null;
} {
  if (item && typeof item === "object") {
    // word and gloss are what older rows were authored with; the column's
    // type only promises term and definition, so they are read off a widened
    // view of the same object rather than asserted into existence.
    const entry = item as { term?: string; word?: string; definition?: string; gloss?: string };
    return {
      term: entry.term ?? entry.word ?? "",
      definition: entry.definition ?? entry.gloss ?? null,
    };
  }

  const [term, ...rest] = String(item).split(/\s+[—–-]\s+/);
  // Most vocabulary is authored as a bare term, so fall back to the shared
  // kid-friendly dictionary rather than showing a word with no meaning.
  return { term, definition: rest.join(" — ") || kidDefinition(term) || null };
}

function UnpackTab({
  unpack,
  standard,
  onOpenTab,
}: {
  unpack: Unpack | null;
  standard: Standard;
  onOpenTab: OpenTab;
}) {
  if (!unpack) return <NotAuthoredYet what="deconstruction" />;

  const ladder = unpack.ladder ?? [];
  const vocabulary = (unpack.vocabulary ?? []).map(vocabEntry);
  const challenges = unpack.challenges ?? [];
  const priorStandards = unpack.priorStandards ?? [];
  const futureStandards = unpack.futureStandards ?? [];

  return (
    <div className="space-y-5">
      {/* What the standard actually asks for */}
      <div className="rounded-2xl border border-hairline overflow-hidden bg-white">
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-hairline">
          <div className="p-6">
            <SectionLabel color={LABEL.crimson} className="mb-4">
              What students do (the verbs)
            </SectionLabel>
            <div className="space-y-3">
              {(unpack.verbs ?? []).map((verb, idx) => (
                <div key={idx} className="flex flex-wrap items-baseline gap-3">
                  <span
                    className="px-3 py-1.5 rounded-lg text-[15px] font-bold"
                    style={{
                      backgroundColor: "rgba(255, 106, 91, 0.12)",
                      color: LABEL.crimson,
                    }}
                  >
                    {verb.word}
                  </span>
                  {verb.gloss && (
                    <span className="text-[15px] text-text-body">{verb.gloss}</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="p-6">
            <SectionLabel color={LABEL.violet} className="mb-4">
              What they do it to (the concepts)
            </SectionLabel>
            <div className="flex flex-wrap gap-2">
              {(unpack.concepts ?? []).map((concept, idx) => (
                <span
                  key={idx}
                  className="px-3 py-1.5 rounded-lg text-[15px] font-bold"
                  style={{
                    backgroundColor: "rgba(184, 125, 255, 0.14)",
                    color: LABEL.violet,
                  }}
                >
                  {concept}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* The climb */}
      {ladder.length > 0 && (
        <Card>
          <SectionLabel color={LABEL.teal} className="mb-1">
            The skill ladder
          </SectionLabel>
          <p className="text-[15px] text-text-muted mb-5">
            Nobody jumps straight to the standard. This is the climb.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {ladder.map((rung, idx) => (
              <div key={idx} className="rounded-xl border border-hairline p-5">
                <div className="flex items-center gap-2 mb-2">
                  <span
                    className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-white text-[12px] font-bold"
                    // The number is text, so the circle under it has to be
                    // the ink teal. The bar below stays the brand teal --
                    // it is a fill and carries nothing.
                    style={{ backgroundColor: "var(--color-teal-ink)" }}
                  >
                    {idx + 1}
                  </span>
                  <p className="text-[15px] font-bold text-charcoal">{rung.name}</p>
                </div>
                {rung.descriptor && (
                  <p className="text-[15px] text-text-body leading-snug mb-4">
                    {rung.descriptor}
                  </p>
                )}
                {/* Fill grows with the rung, so the climb is visible at a glance */}
                <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${((idx + 1) / ladder.length) * 100}%`,
                      backgroundColor: "var(--color-teal)",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* The words that gate the standard */}
      {vocabulary.length > 0 && (
        <Card>
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
            <SectionLabel color={LABEL.amber}>Vocabulary students need</SectionLabel>
            <p className="text-[14px] text-text-faint">
              Kid-friendly definitions — front-load these before the lesson
            </p>
          </div>
          <p className="text-[15px] text-text-muted mb-5">
            Students can&apos;t master a standard whose words they don&apos;t own.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {vocabulary.map((entry, idx) => (
              <div
                key={idx}
                className="rounded-xl p-5"
                style={{ backgroundColor: "rgba(255, 177, 63, 0.09)" }}
              >
                <p className="text-[16px] font-bold text-charcoal mb-1">{entry.term}</p>
                {entry.definition && (
                  <p className="text-[15px] text-text-body leading-snug">
                    {entry.definition}
                  </p>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* What goes wrong, and the move that fixes it */}
      {challenges.length > 0 && (
        <Card>
          <SectionLabel color={LABEL.crimson} className="mb-1">
            Common misconceptions &amp; challenges
          </SectionLabel>
          <p className="text-[15px] text-text-muted mb-5">
            What you&apos;ll see in the room, and the move that fixes it.
          </p>
          <div className="space-y-3">
            {challenges.map((challenge, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 md:grid-cols-2 rounded-xl overflow-hidden"
              >
                <div
                  className="p-5 flex gap-3"
                  style={{ backgroundColor: "rgba(255, 125, 174, 0.08)" }}
                >
                  <span
                    className="flex-shrink-0 font-bold"
                    style={{ color: LABEL.crimson }}
                    aria-hidden="true"
                  >
                    ✕
                  </span>
                  <div>
                    <SectionLabel color={LABEL.crimson} className="mb-1">
                      You&apos;ll see
                    </SectionLabel>
                    <p className="text-[16px] text-text-body leading-snug">
                      {challenge.problem}
                    </p>
                  </div>
                </div>
                <div
                  className="p-5 flex gap-3"
                  style={{ backgroundColor: "rgba(0, 180, 166, 0.07)" }}
                >
                  <span
                    className="flex-shrink-0 font-bold"
                    style={{ color: LABEL.teal }}
                    aria-hidden="true"
                  >
                    ✓
                  </span>
                  <div>
                    <SectionLabel color={LABEL.teal} className="mb-1">
                      Try this
                    </SectionLabel>
                    <p className="text-[16px] text-text-body leading-snug">
                      {challenge.fix}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Where this sits in the sequence */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <SectionLabel color={LABEL.violet} className="mb-1">
            Prior knowledge
          </SectionLabel>
          <p className="text-[15px] text-text-muted mb-4">Where this skill came from</p>

          <div className="space-y-3">
            {priorStandards.map((prior) => (
              <div key={prior.code} className="flex flex-wrap items-baseline gap-3">
                <Link
                  href={standardHref(prior.code)}
                  className="px-2.5 py-1 rounded-md text-[13px] font-bold hover:opacity-80 transition-opacity"
                  style={{
                    backgroundColor: "rgba(184, 125, 255, 0.16)",
                    color: LABEL.violet,
                  }}
                >
                  {prior.code}
                </Link>
                <span className="text-[16px] text-text-body leading-snug">
                  {prior.text}
                </span>
              </div>
            ))}
          </div>

          {unpack.priorSkills?.length > 0 && (
            <div className="mt-5">
              <SectionLabel color="var(--color-text-faint)" className="mb-2">
                They also need to be able to
              </SectionLabel>
              <ul className="space-y-1.5">
                {unpack.priorSkills.map((skill, idx) => (
                  <li key={idx} className="flex gap-2 text-[16px] text-text-body">
                    <span style={{ color: LABEL.violet }} aria-hidden="true">
                      →
                    </span>
                    <span>{skill}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <Card>
          <SectionLabel color={LABEL.indigo} className="mb-1">
            Future learning
          </SectionLabel>
          <p className="text-[15px] text-text-muted mb-4">What this is building toward</p>

          <div className="space-y-3">
            {futureStandards.map((future) => (
              <div key={future.code} className="flex flex-wrap items-baseline gap-3">
                <Link
                  href={standardHref(future.code)}
                  className="px-2.5 py-1 rounded-md text-[13px] font-bold hover:opacity-80 transition-opacity"
                  style={{
                    backgroundColor: "rgba(67, 56, 202, 0.12)",
                    color: LABEL.indigo,
                  }}
                >
                  {future.code}
                </Link>
                <span className="text-[16px] text-text-body leading-snug">
                  {future.text}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-5 pt-5 border-t border-hairline">
            <p className="text-[15px] text-text-muted leading-snug">
              If students leave this year shaky here, that&apos;s what shows up two
              grades later.
            </p>
          </div>
        </Card>
      </div>

      {/* The finish line */}
      {unpack.masteryStatement && (
        <div className="rounded-2xl border-2 border-charcoal bg-white p-7 flex flex-wrap items-center justify-between gap-5">
          <div className="max-w-xl">
            <SectionLabel color="var(--color-text-faint)" className="mb-2">
              You&apos;ve got it when…
            </SectionLabel>
            <p className="text-[20px] font-bold text-charcoal leading-snug">
              {unpack.masteryStatement}
            </p>
          </div>
          <button
            onClick={() => onOpenTab("resources")}
            className="inline-flex items-center min-h-[52px] px-6 rounded-xl font-semibold text-[15px] text-white bg-coral-ink hover:bg-coral-ink-press transition-colors flex-shrink-0"
          >
            Find resources for this →
          </button>
        </div>
      )}
    </div>
  );
}

function ResourcesTab({
  resources,
  standard_code,
}: {
  resources: Resource[] | null;
  standard_code: string;
}) {
  if (!resources || resources.length === 0) {
    return <NotAuthoredYet what="matched resources" />;
  }

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-[24px] font-bold mb-2">{resources.length} resources fit this standard</h3>
        <p className="text-sm text-text-muted">Each card shows the move to make in class, not just the file.</p>
      </div>

      <div className="space-y-6">
        {resources.map((resource) => (
          <div
            key={resource.id}
            className="border border-border rounded-lg overflow-hidden hover:shadow-md transition-shadow bg-white"
          >
            <div className="flex gap-6 p-6">
              {/* Thumbnail — the resource's own video still */}
              <a
                href={`/resources/${resource.id}`}
                className="flex-shrink-0 w-40 h-32 bg-gray-100 rounded-lg overflow-hidden block"
              >
                {resource.thumbnail_url ? (
                  <img
                    src={resource.thumbnail_url}
                    alt={resource.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-gray-200 to-gray-300" />
                )}
              </a>

              {/* Content */}
              <div className="flex-1">
                <div className="mb-3">
                  <h4 className="text-[18px] font-bold mb-2">{resource.title}</h4>
                  <div className="flex gap-2 flex-wrap">
                    <span className="text-xs font-bold uppercase px-2 py-1 bg-gray-100 text-text-faint rounded">
                      {resource.purpose}
                    </span>
                    <span className="text-xs font-bold uppercase px-2 py-1 bg-wash-lavender text-lavender-ink rounded">
                      {resource.grade_band}
                    </span>
                    <span className="text-xs font-bold uppercase px-2 py-1 bg-red-50 text-red-700 rounded">
                      Strong fit
                    </span>
                  </div>
                </div>

                {/*
                  "Use it for {standard_code} like this" listed
                  resource.teaching_moves here. The sheet these resources come
                  from has no such column, so the list was always empty and
                  the heading sat above nothing -- visible, unlike the one on
                  the resource detail page, which at least hid itself. The
                  same note applies: if the sheet grows the column, parse it
                  in lib/utils/resources.ts and this can come back.
                */}

                <div className="flex gap-3 flex-wrap">
                  <a
                    href={`/resources/${resource.id}`}
                    className="inline-flex items-center min-h-[40px] px-4 bg-charcoal text-white rounded-lg font-semibold text-sm hover:bg-charcoal/90 transition-colors"
                  >
                    Open resource
                  </a>
                  {resource.youtube_url && (
                    <a
                      href={resource.youtube_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center min-h-[40px] px-4 border border-border rounded-lg font-semibold text-sm hover:bg-gray-050 transition-colors"
                    >
                      Watch
                    </a>
                  )}
                </div>
              </div>

              {/* All-Access badge */}
              {!resource.is_free && (
                <div className="flex-shrink-0">
                  <span className="inline-block px-3 py-1 bg-charcoal text-white text-xs font-bold uppercase rounded">
                    ALL-ACCESS
                  </span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function GenerateTab({
  standard_code,
  blueprint,
  unpack,
}: {
  standard_code: string;
  blueprint: Blueprint | null;
  unpack: Unpack | null;
}) {
  const [selectedFormat, setSelectedFormat] = useState("presentation");
  const [studentNeeds, setStudentNeeds] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState<GeneratedLesson | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const { isPremium } = useAuth();
  const isFree = !isPremium;

  const toggleNeed = (id: string) => {
    setStudentNeeds((prev) =>
      prev.includes(id) ? prev.filter((n) => n !== id) : [...prev, id]
    );
  };

  const handleGenerate = async () => {
    if (isFree) {
      setShowUpgrade(true);
      return;
    }

    setGenerating(true);
    setError(null);
    try {
      const response = await fetch("/api/generate-lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          standard_code,
          format: selectedFormat,
          student_needs: studentNeeds,
          blueprint,
          unpack,
        }),
      });

      if (!response.ok) {
        // Surface the server's reason instead of a bare "Generation failed"
        const detail = await response.json().catch(() => null);
        throw new Error(detail?.error || `Generation failed (${response.status})`);
      }

      const data = await response.json();
      setGenerated(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <>
      <UpgradeModal isOpen={showUpgrade} onClose={() => setShowUpgrade(false)} feature="Lesson generation" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Control panel */}
        <div className="lg:sticky lg:top-24 h-fit">
          <div className="border border-border rounded-lg p-6 bg-white">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-text-faint mb-4">
            Output format
          </p>
          <div className="space-y-2">
            {[
              { id: "presentation", label: "Google Slides presentation" },
              { id: "document", label: "Google Doc lesson plan" },
              { id: "worksheet", label: "Student worksheet" },
              { id: "assessment", label: "Assessment rubric" },
            ].map((format) => (
              <label key={format.id} className="flex gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="format"
                  value={format.id}
                  checked={selectedFormat === format.id}
                  onChange={(e) => setSelectedFormat(e.target.value)}
                  className="w-4 h-4 mt-0.5"
                  disabled={generating}
                />
                <span className="text-sm font-medium">{format.label}</span>
              </label>
            ))}
          </div>

          <div className="mt-6 pt-6 border-t border-hairline">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-text-faint mb-4">
              Student needs
            </p>
            <div className="space-y-2">
              {[
                { id: "ef", label: "Executive function support" },
                { id: "visual", label: "Visual supports" },
                { id: "language", label: "Language learners" },
                { id: "ext", label: "Extension activities" },
              ].map((option) => (
                <label key={option.id} className="flex gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={studentNeeds.includes(option.id)}
                    onChange={() => toggleNeed(option.id)}
                    className="w-4 h-4 mt-0.5"
                    disabled={generating}
                  />
                  <span className="text-sm font-medium">{option.label}</span>
                </label>
              ))}
            </div>
          </div>

          {error && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            className={`w-full mt-6 py-3 rounded-lg font-semibold text-white transition-colors ${
              generating
                ? "bg-gray-400 cursor-not-allowed"
                : "bg-coral-ink hover:bg-coral-ink-press"
            }`}
            onClick={handleGenerate}
            disabled={generating}
          >
            {generating ? "Generating..." : "Generate for my learners"}
          </button>
        </div>
      </div>

      {/* Output preview */}
      <div>
        {!generated ? (
          <div className="bg-gray-050 rounded-lg p-8 aspect-square flex items-center justify-center border-2 border-hairline">
            <div className="text-center">
              <p className="text-text-muted mb-2">Generated content will appear here</p>
              <p className="text-xs text-text-faint">
                Select options and click &quot;Generate for my learners&quot;
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-lg p-6 border border-border max-h-96 overflow-y-auto">
            <h3 className="font-bold text-lg mb-4">{generated.content?.title}</h3>

            {selectedFormat === "presentation" && generated.content?.slides && (
              <div className="space-y-4">
                {generated.content.slides.slice(0, 3).map((slide) => (
                  <div key={slide.number} className="border-l-4 border-coral pl-4 py-2">
                    <p className="font-semibold">{slide.title}</p>
                    {slide.bullets && (
                      <ul className="text-sm text-text-muted mt-1 space-y-1">
                        {slide.bullets.slice(0, 2).map((b: string, i: number) => (
                          <li key={i}>• {b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
                <p className="text-xs text-text-faint mt-4">
                  ... {generated.content.slides.length} slides total
                </p>
              </div>
            )}

            {selectedFormat === "document" && generated.content?.sections && (
              <div className="space-y-3">
                {generated.content.sections.slice(0, 3).map((section) => (
                  <div key={section.heading}>
                    <p className="font-semibold text-sm">{section.heading}</p>
                    <p className="text-xs text-text-muted mt-1">
                      {section.content?.substring(0, 100) || section.bullets?.[0]}
                    </p>
                  </div>
                ))}
                <p className="text-xs text-text-faint mt-4">
                  ... Full lesson plan with {generated.content.sections.length} sections
                </p>
              </div>
            )}

            {selectedFormat === "worksheet" && (
              <div>
                <p className="text-sm mb-3">{generated.content?.instructions}</p>
                {generated.content?.sections?.slice(0, 2).map((section) => (
                  <div key={section.heading} className="mb-3">
                    <p className="font-semibold text-sm">{section.heading}</p>
                    <p className="text-xs text-text-muted mt-1">{section.content?.substring(0, 80)}</p>
                  </div>
                ))}
                <p className="text-xs text-text-faint mt-4">Ready to print or export</p>
              </div>
            )}

            {selectedFormat === "assessment" && (
              <div className="space-y-3">
                <p className="text-sm mb-3">{generated.content?.description}</p>
                {generated.content?.criteria?.slice(0, 2).map((criterion) => (
                  <div key={criterion.skill}>
                    <p className="font-semibold text-sm">{criterion.skill}</p>
                    <p className="text-xs text-text-muted">
                      {criterion.proficiency_levels?.length} proficiency levels
                    </p>
                  </div>
                ))}
                <p className="text-xs text-text-faint mt-4">Rubric ready to download</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
    </>
  );
}
