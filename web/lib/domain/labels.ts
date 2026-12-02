// Client-safe display labels (no crypto imports).
import type { LotStatus, Role, StepKey } from "./types";

export const PARTY_NAME: Record<Role, string> = {
  exchange: "Хөрөнгийн бирж",
  mine: "Уурхай ХХК",
  lab: "Итгэмжлэгдсэн лаборатори",
  border: "Хилийн боомт",
  buyer: "Худалдан авагч",
};

export const ROLE_LABEL: Record<Role, string> = {
  exchange: "Бирж",
  mine: "Уурхай",
  lab: "Лаборатори",
  border: "Хил",
  buyer: "Худалдан авагч",
};

export const STEP_LABEL: Record<StepKey, string> = {
  trade: "Арилжаа",
  load: "Ачилт",
  assay: "Шинжилгээ",
  border: "Хил",
  receive: "Хүлээн авалт",
  settle: "Тулгалт",
};

export const LOT_STATUS_LABEL: Record<LotStatus, string> = {
  in_progress: "Явж байна",
  paid: "Төлбөр шилжсэн",
  held: "Төлбөр зогссон",
};
