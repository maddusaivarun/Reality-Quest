import type { Choice, Summary, State } from "../shared";
declare const __QUEST_CATALOG__: (Summary & {
  choices: Choice[];
  responses: Choice[];
  twist: string;
})[];
export const guest: State = {
  p: null,
  list: __QUEST_CATALOG__,
  categories: [],
  skills: {},
  teams: [],
  history: [],
  badges: [],
  messages: [],
  events: [],
};
export function previewChoices(id: number) {
  return __QUEST_CATALOG__.find((m) => m.id === id)?.choices ?? [];
}

export const soloCatalog = __QUEST_CATALOG__.filter((m) => !m.team);
