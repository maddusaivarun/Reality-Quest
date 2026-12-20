import { expansion } from "./campaign";
import { schoolMissions } from "./school";
import type { Choice, Summary, State } from "../shared";
declare const __QUEST_CATALOG__: (Summary & {
  choices: Choice[];
  responses: Choice[];
  twist: string;
})[];
const catalog = __QUEST_CATALOG__;
export const soloCatalog = [
  ...catalog.filter((m) => !m.team),
  ...schoolMissions,
  ...expansion,
];
export const guest: State = {
  p: null,
  list: soloCatalog,
  categories: [],
  skills: {},
  teams: [],
  history: [],
  badges: [],
  messages: [],
  events: [],
};
export function previewChoices(id: number) {
  return soloCatalog.find((m) => m.id === id)?.choices ?? [];
}
