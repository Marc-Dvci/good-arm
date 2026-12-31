import type { Zone } from "./moves.ts";

/** What four weeks did to the strength of the resting arm, without and with training on the other side. */
export interface Study {
  who: string;
  /** What was measured. */
  what: string;
  rest: number;
  trained: number;
  /** What the free arm did. */
  how: string;
  title: string;
  url: string;
}
export const STUDIES: Record<Zone, Study> = {
  hand: {
    who: "four weeks with a forearm in a cast, in 16 volunteers",
    what: "strength of the wrist in the cast",
    rest: -21.6,
    trained: -2.4,
    how: "slow wrist curls with the free hand",
    title: "Andrushko and others, 2018",
    url: "https://pubmed.ncbi.nlm.nih.gov/29357520/",
  },
  elbow: {
    who: "four weeks with one arm strapped for eight hours a day, in 20 volunteers",
    what: "strength of the elbow that was strapped",
    rest: -21.7,
    trained: 12.1,
    how: "curls with the free arm, lowering heavy weights only",
    title: "Valdes and others, 2021",
    url: "https://pubmed.ncbi.nlm.nih.gov/32897568/",
  },
  shoulder: {
    who: "four weeks with one arm in a sling, in 16 volunteers",
    what: "strength of the triceps in the sling",
    rest: -6.1,
    trained: 32.2,
    how: "hard holds with the free arm, bending and straightening the elbow",
    title: "Magnus and others, 2010",
    url: "https://pubmed.ncbi.nlm.nih.gov/20966196/",
  },
};
