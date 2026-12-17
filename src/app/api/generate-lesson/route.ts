import { Anthropic } from "@anthropic-ai/sdk";
import { entitlementFromRequest } from "@/lib/auth/entitlement";
import type { lesson_blueprints, standard_unpacks } from "@/lib/db/schema";

const client = new Anthropic();

export async function POST(request: Request) {
  try {
    // This route spends money per call and had no check at all, so the moment
    // an API key existed anyone could have run up the bill. Generation is an
    // All-Access feature, so it is gated the same way the premium content is.
    const { allAccess } = await entitlementFromRequest(request);
    if (!allAccess) {
      return Response.json({ error: "All-Access required" }, { status: 403 });
    }

    const { standard_code, format, student_needs, blueprint, unpack } = await request.json();

    if (!standard_code || !format) {
      return Response.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Say so plainly rather than failing as a generic error
    if (!process.env.ANTHROPIC_API_KEY) {
      console.error("ANTHROPIC_API_KEY is not set; cannot generate");
      return Response.json(
        { error: "Lesson generation isn't configured on this environment yet." },
        { status: 503 }
      );
    }

    const prompt = buildPrompt(standard_code, format, student_needs, blueprint, unpack);

    const message = await client.messages.create({
      model: "claude-sonnet-5",
      max_tokens: 4096,
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
    });

    const content = message.content[0];
    if (content.type !== "text") {
      return Response.json(
        { error: "Unexpected response type" },
        { status: 500 }
      );
    }

    // Parse the generated content based on format
    const generated = parseGeneratedContent(format, content.text);

    return Response.json({
      success: true,
      format,
      content: generated,
    });
  } catch (error) {
    console.error("Generation error:", error);
    return Response.json(
      { error: "Lesson generation failed" },
      { status: 500 }
    );
  }
}

type UnpackRow = typeof standard_unpacks.$inferSelect;
type BlueprintRow = typeof lesson_blueprints.$inferSelect;

/**
 * What the prompt builder reads off the request body.
 *
 * camelCase on purpose, and it is not a mismatch with the snake_case columns.
 * match/[code]/page.tsx renames every one of these on the way out of the
 * database -- route_name to routeName, mastery_statement to masteryStatement,
 * a step's `name` to `title` -- and client.tsx posts that object here
 * untouched. Each field below is typed from the column it came from, so a
 * column whose type changes surfaces here rather than in a silent fallback.
 *
 * Every field is optional because this is a request body: the route cannot
 * assume the client sent a complete object, and each read has a fallback.
 */
type UnpackInput = {
  // Both allow a bare string as well as the row's object, because this is a
  // body off the wire and the reads below guard for it. The object half is
  // taken from the column so it cannot drift from it.
  verbs?: Array<string | NonNullable<UnpackRow["verbs"]>[number]>;
  concepts?: NonNullable<UnpackRow["concepts"]>;
  vocabulary?: NonNullable<UnpackRow["vocabulary"]>;  // already string | {term,…}
  ladder?: Array<string | NonNullable<UnpackRow["ladder"]>[number]>;
  masteryStatement?: UnpackRow["mastery_statement"];
};

type BlueprintInput = {
  title?: BlueprintRow["title"];
  routeName?: BlueprintRow["route_name"];
  routeLine?: BlueprintRow["route_line"];
  /** Renamed from the row's `name` by page.tsx, along with science_tag. */
  steps?: Array<{ title?: string }>;
  efSupports?: NonNullable<BlueprintRow["ef_supports"]>;
  successCriteria?: NonNullable<BlueprintRow["success_criteria"]>;
};

function buildPrompt(
  standard_code: string,
  format: string,
  student_needs: string[],
  blueprint: BlueprintInput | null | undefined,
  unpack: UnpackInput | null | undefined
): string {
  const efSupports = student_needs.includes("ef") ? "Include executive function supports (checklists, time management, step-by-step instructions)." : "";
  const visualSupports = student_needs.includes("visual") ? "Include visual supports (diagrams, color coding, graphic organizers)." : "";
  const languageLearners = student_needs.includes("language") ? "Use simplified language and include vocabulary support for English language learners." : "";
  const extensions = student_needs.includes("ext") ? "Include extension activities for advanced learners." : "";

  const supports = [efSupports, visualSupports, languageLearners, extensions]
    .filter(Boolean)
    .join(" ");

  // Flatten the authored blueprint/unpack into prompt-ready lines once, so each
  // format below reads the same facts.
  const verbs = (unpack?.verbs ?? [])
    .map((v) => (typeof v === "string" ? v : v.word))
    .filter(Boolean)
    .join(", ");
  const concepts = (unpack?.concepts ?? []).join(", ");
  const vocabulary = (unpack?.vocabulary ?? [])
    // The row holds either a bare string (older rows) or {term, definition};
    // there is no `word` on a vocabulary entry, so nothing falls back to one.
    .map((v) => (typeof v === "string" ? v : v.term))
    .filter(Boolean)
    .join(", ");
  const mastery = unpack?.masteryStatement || "Master the standard";
  const ladder = (unpack?.ladder ?? [])
    .map((r) => (typeof r === "string" ? r : r.name))
    .filter(Boolean)
    .join(" → ");

  const lessonTitle = blueprint?.title ?? "Lesson";
  const route = [blueprint?.routeName, blueprint?.routeLine].filter(Boolean).join(" — ");
  const stepList = (blueprint?.steps ?? [])
    .map((s) => s.title)
    .filter(Boolean)
    .join(" → ");
  const efSupportList = (blueprint?.efSupports ?? []).join(", ");
  const successCriteria = (blueprint?.successCriteria ?? []).join("; ");

  if (format === "presentation") {
    return `Generate a Google Slides presentation outline for teaching ${standard_code}.

Standard: ${verbs} - understand ${concepts}

Lesson Blueprint:
- Lesson: ${lessonTitle}
- Success criteria: ${successCriteria}
- Instructional Route: ${route}
- Steps: ${stepList}
- Supports: ${efSupportList}

Student Customizations: ${supports}

Generate a JSON response with this exact structure (no markdown, just JSON):
{
  "title": "Lesson title",
  "slides": [
    {
      "number": 1,
      "title": "Slide title",
      "bullets": ["Point 1", "Point 2", "Point 3"],
      "notes": "Speaker notes for this slide"
    }
  ]
}

Create 8-10 slides that follow the lesson blueprint. Make slides visually engaging and teacher-friendly.`;
  }

  if (format === "document") {
    return `Generate a detailed lesson plan document outline for ${standard_code}.

Standard Learning: ${verbs}
Key Concepts: ${concepts}

Blueprint:
- Lesson: ${lessonTitle}
- Success criteria: ${successCriteria}
- Route: ${route}
- EF Supports: ${efSupportList}

Student Needs: ${supports}

Generate a JSON response with this exact structure (no markdown, just JSON):
{
  "title": "Lesson Plan Title",
  "sections": [
    {
      "heading": "Lesson Overview",
      "content": "Overview text"
    },
    {
      "heading": "Learning Objectives",
      "bullets": ["Objective 1", "Objective 2"]
    },
    {
      "heading": "Materials Needed",
      "bullets": ["Material 1", "Material 2"]
    },
    {
      "heading": "Detailed Lesson Steps",
      "steps": [
        {
          "step": 1,
          "title": "Step title",
          "timing": "5 min",
          "content": "Detailed instructions"
        }
      ]
    },
    {
      "heading": "Assessment",
      "content": "How to assess student learning"
    }
  ]
}

Create a comprehensive, grade-appropriate lesson plan.`;
  }

  if (format === "worksheet") {
    return `Generate a student worksheet for practicing ${standard_code}.

Learning Goal: ${mastery}
Concepts: ${concepts}
Vocabulary: ${vocabulary}

${supports}

Generate a JSON response with this exact structure (no markdown, just JSON):
{
  "title": "Worksheet Title",
  "instructions": "Clear instructions for students",
  "sections": [
    {
      "heading": "Section title",
      "type": "activity",
      "content": "Activity description or questions"
    }
  ],
  "answer_key_notes": "Notes for the teacher about correct answers"
}

Create an engaging, grade-appropriate worksheet with 3-4 activities that build skills progressively.`;
  }

  if (format === "assessment") {
    return `Generate an assessment rubric for evaluating student mastery of ${standard_code}.

Standard: ${verbs} - understand ${concepts}
Mastery Criteria: ${mastery}
Learning Ladder: ${ladder}

Generate a JSON response with this exact structure (no markdown, just JSON):
{
  "title": "Assessment Rubric",
  "description": "How to use this rubric",
  "criteria": [
    {
      "skill": "Skill being assessed",
      "proficiency_levels": [
        {
          "level": "Beginning",
          "descriptor": "What does beginning look like?"
        },
        {
          "level": "Developing",
          "descriptor": "What does developing look like?"
        },
        {
          "level": "Proficient",
          "descriptor": "What does proficient look like?"
        },
        {
          "level": "Advanced",
          "descriptor": "What does advanced look like?"
        }
      ]
    }
  ]
}

Create a 2-3 criteria rubric that clearly distinguishes proficiency levels and is easy for teachers to use.`;
  }

  return "";
}

/**
 * The model's reply, as an object. Either the JSON it was asked for, or the
 * raw text under `raw` when it did not return any. The caller only passes
 * this straight into a JSON response, so there is nothing to narrow.
 */
function parseGeneratedContent(format: string, text: string): Record<string, unknown> {
  try {
    // Try to extract JSON from the response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return { raw: text };
  } catch (e) {
    console.error("Parse error:", e);
    return { raw: text };
  }
}
