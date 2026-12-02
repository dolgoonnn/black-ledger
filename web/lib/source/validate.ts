import type { LotFacts } from "../domain/facts";
import { evaluate } from "../domain/rules";
import { nextStep } from "../domain/derive";
import { LedgerError, type StepInput } from "./types";

const MAX_WEIGHT_T = 100_000;

function positive(name: string, v: number, max: number) {
  if (!Number.isFinite(v) || v <= 0 || v > max) {
    throw new LedgerError("VALIDATION", `${name}: 0-ээс их, ${max}-аас бага тоо оруулна уу.`);
  }
}

export function validateInput(input: StepInput): void {
  if (input.step === "assay") {
    const q = input.quality;
    positive("Ad", q.ash, 100);
    positive("St,d", q.sulfur, 100);
    positive("Mt", q.moisture, 100);
    positive("Qnet,ar", q.calorific, 10_000);
    positive("G", q.coking, 200);
    return;
  }
  positive("Жин", input.weightT, MAX_WEIGHT_T);
}

/** Throws unless `input.step` is exactly the lot's next step. */
export function assertNextStep(f: LotFacts, input: StepInput): void {
  const ev = evaluate(f);
  if (ev.status === "held") {
    throw new LedgerError("STEP_OUT_OF_ORDER", `${f.id} зогссон тул шинэ алхам бүртгэхгүй.`);
  }
  const next = nextStep(f, ev);
  if (next !== input.step) {
    throw new LedgerError(
      "STEP_OUT_OF_ORDER",
      next ? `${f.id}: дараагийн алхам "${next}", "${input.step}" биш.` : `${f.id} дууссан.`,
    );
  }
}

/** Parse multipart form fields for a step. Throws VALIDATION on bad input. */
export function parseStepInput(step: string, form: FormData): StepInput {
  const num = (key: string): number => {
    const raw = form.get(key);
    if (typeof raw !== "string" || raw.trim() === "") {
      throw new LedgerError("VALIDATION", `"${key}" талбар дутуу.`);
    }
    const v = Number(raw.replace(/,/g, ""));
    if (!Number.isFinite(v)) throw new LedgerError("VALIDATION", `"${key}" тоо биш.`);
    return v;
  };
  let input: StepInput;
  switch (step) {
    case "load":
    case "border":
    case "receive":
      input = { step, weightT: num("weightT") };
      break;
    case "assay":
      input = {
        step,
        quality: {
          ash: num("ash"),
          sulfur: num("sulfur"),
          moisture: num("moisture"),
          calorific: num("calorific"),
          coking: num("coking"),
        },
      };
      break;
    case "trade":
    case "settle":
      throw new LedgerError("VALIDATION", `"${step}" алхмыг API-аар бүртгэхгүй.`);
    default:
      throw new LedgerError("VALIDATION", `Тодорхойгүй алхам "${step}".`);
  }
  validateInput(input);
  return input;
}
