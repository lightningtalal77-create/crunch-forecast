import { z } from "zod";
import { estimateHours } from "../engine/forecast";
import { planWorriesLocally, type WorryPlan } from "../engine/outputs";
import { parseSyllabusLocally, type Draft } from "../engine/parse";
import { TASK_KINDS, type Block, type Settings, type Task } from "../engine/types";
import { diffDays, isISODate, type ISODate } from "./dates";

const ExtractResponse = z.object({
  items: z.array(
    z.object({
      title: z.string().min(1),
      course: z.string(),
      kind: z.enum(TASK_KINDS),
      due: z.string().refine(isISODate),
      weight: z.number().nullable(),
      confidence: z.enum(["high", "low"]),
    }),
  ),
});
const WorryResponse = z.object({
  plans: z.array(z.object({ worry: z.string(), plan: z.string(), taskId: z.string().nullable() })).min(1),
});

async function post(path: string, body: unknown): Promise<unknown> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json();
}

/** Reads a syllabus with Claude, or with the built-in reader if that isn't available. */
export async function readSyllabus(
  text: string,
  course: string,
  today: ISODate,
): Promise<{ drafts: Draft[]; by: "ai" | "offline" }> {
  try {
    const { items } = ExtractResponse.parse(await post("/api/extract", { text, course, today }));
    const drafts = items
      .filter((i) => diffDays(today, i.due) >= 0)
      .map((i, n) => ({ ...i, key: `${n}-${i.due}`, hours: estimateHours(i.kind, i.weight), include: true }));
    return { drafts, by: "ai" };
  } catch {
    return { drafts: parseSyllabusLocally(text, today, course), by: "offline" };
  }
}

export async function planWorries(
  worries: string,
  tasks: Task[],
  blocks: Block[],
  settings: Settings,
  today: ISODate,
): Promise<{ plans: WorryPlan[]; by: "ai" | "offline" }> {
  const upcoming = tasks.filter((t) => t.due >= today).slice(0, 100);
  try {
    const { plans } = WorryResponse.parse(
      await post("/api/plan-worries", {
        worries,
        today,
        startHour: settings.startHour,
        tasks: upcoming.map(({ id, title, course, kind, due }) => ({ id, title, course, kind, due })),
        blocks: blocks.slice(0, 120),
      }),
    );
    return { plans, by: "ai" };
  } catch {
    return { plans: planWorriesLocally(worries, upcoming, blocks, settings, today), by: "offline" };
  }
}

const MAX_FILE = 10 * 1024 * 1024;

/** Reads text out of a PDF, calendar or text file entirely in the browser. */
export async function readFile(file: File): Promise<{ type: "text" | "ics"; text: string }> {
  if (file.size > MAX_FILE) throw new Error("That file is over 10 MB. Try a smaller one, or paste the text.");
  const name = file.name.toLowerCase();
  if (name.endsWith(".ics")) return { type: "ics", text: await file.text() };
  if (name.endsWith(".txt") || name.endsWith(".md")) return { type: "text", text: await file.text() };
  if (!name.endsWith(".pdf")) throw new Error("Use a PDF, a calendar file (.ics) or a text file.");
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  let text = "";
  try {
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    for (let p = 1; p <= Math.min(doc.numPages, 60); p++) {
      const content = await (await doc.getPage(p)).getTextContent();
      for (const item of content.items) if ("str" in item) text += item.str + (item.hasEOL ? "\n" : " ");
      text += "\n";
    }
  } catch {
    throw new Error("That PDF couldn't be opened. Try copying the text out of it and pasting it here.");
  }
  if (text.trim().length < 20) {
    throw new Error("That PDF is a scan with no readable text. Type or paste the dates instead.");
  }
  return { type: "text", text };
}
