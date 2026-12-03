import type { Action, LotStatus, Quality, Slot, Source } from "./types";

export const SLOT_LABEL: Record<Slot, string> = {
  terminal: "Терминалын жингийн акт",
  lab: "Лабораторийн сорилтын дүн",
  customs: "Гаалийн мэдүүлэг",
  buyer: "Хүлээн авалтын акт",
};

export const SLOT_SHORT: Record<Slot, string> = {
  terminal: "Терминал",
  lab: "Лаборатори",
  customs: "Гааль",
  buyer: "Худалдан авагч",
};

/** Legal basis that makes the issuer responsible for the document. */
export const SLOT_BASIS: Record<Slot, string> = {
  terminal: "МХБ журам 7.12, 7.15, 7.19",
  lab: "МХБ журам 7.17, 7.20–7.21",
  customs: "Гаалийн тухай хууль",
  buyer: "Гэрээний хүлээлгэн өгөх нөхцөл",
};

export const SOURCE_LABEL: Record<Source, string> = {
  system: "Системээс",
  scale: "Жинлүүрээс",
  paper: "Цаасан баримт · скан",
};

export const STATUS_LABEL: Record<LotStatus, string> = {
  awaiting_docs: "Баримт дутуу",
  mismatch: "Зөрүүтэй",
  ready: "Шийдвэр хүлээж буй",
  released: "Гэрээ дүгнэсэн",
  held: "Саатуулсан",
  retest: "Давтан шинжилгээ",
};

export const ACTION_LABEL: Record<Action, string> = {
  release: "Гэрээ дүгнэх",
  hold: "Саатуулах (маргаантай)",
  retest: "Давтан шинжилгээ шаардах",
};

export const ACTION_PAST: Record<Action, string> = {
  release: "Гэрээ дүгнэх шийдвэр",
  hold: "Саатуулах шийдвэр (ТТЖ 3.14)",
  retest: "Давтан шинжилгээ шаардсан",
};

export const QUALITY_LABEL: Record<keyof Quality, { name: string; unit: string }> = {
  ash: { name: "Үнслэг (Ad)", unit: "%" },
  sulfur: { name: "Хүхэр (St,d)", unit: "%" },
  moisture: { name: "Чийг (Mt)", unit: "%" },
  calorific: { name: "Илчлэг (Qnet)", unit: "ккал/кг" },
  coking: { name: "Коксжилт (G)", unit: "" },
};

/** Reasons the officer can pick, per action. Free-text note is optional on top. */
export const REASONS: Record<Action, string[]> = {
  release: ["Бүх жин хүлцэлд багтсан", "Чанарын үнийн тохируулгатайгаар (гэрээ 5.6)", "Зөрүү тайлбарлагдсан: чийгийн алдагдал"],
  hold: ["Жингийн зөрүү тайлбаргүй", "Хилийн жин терминалаас бага", "Баримтын тамга, гарын үсэг эргэлзээтэй"],
  retest: ["Чанар зөвшөөрөгдөх хязгаараас гарсан", "Худалдан авагч давтан шинжилгээ хүссэн (7.23)"],
};

/** Demo user. A role, not a real person. */
export const OFFICER = "Хяналтын ажилтан · Гэрээний хэрэгжилт";
