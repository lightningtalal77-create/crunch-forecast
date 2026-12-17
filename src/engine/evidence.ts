export interface Evidence {
  /** Shown instead of "Why this works" */
  title?: string;
  claim: string;
  source: string;
  doi: string;
  /** Said out loud when the research is weaker or disputed */
  caveat?: string;
}

/** Every calm feature cites its source, including where the evidence is mixed. */
export const EVIDENCE = {
  spacing: {
    claim: "Spreading study over several days beats cramming the same hours into one.",
    source: "Cepeda et al., 2006, Psychological Bulletin",
    doi: "10.1037/0033-2909.132.3.354",
  },
  ifThen: {
    claim: "Plans written as “If this happens, then I'll do that” make people more likely to follow through.",
    source: "Gollwitzer & Sheeran, 2006, Advances in Experimental Social Psychology",
    doi: "10.1016/S0065-2601(06)38002-1",
  },
  breath: {
    claim: "Five minutes a day of cyclic sighing, with long exhales, lifted mood more than mindfulness meditation did.",
    source: "Balban et al., 2023, Cell Reports Medicine",
    doi: "10.1016/j.xcrm.2022.100895",
    caveat: "The study used five minutes a day for a month. One minute is a starting point.",
  },
  worry: {
    claim: "Making a specific plan for an unfinished goal stops it from intruding on your thoughts.",
    source: "Masicampo & Baumeister, 2011, Journal of Personality and Social Psychology",
    doi: "10.1037/a0024192",
  },
  writing: {
    claim: "Writing about exam worries for ten minutes just before a test raised scores, mostly for anxious students.",
    source: "Ramirez & Beilock, 2011, Science",
    doi: "10.1126/science.1199427",
    caveat: "The evidence is mixed: a 2021 study in a college classroom found no benefit. Use it if it helps you.",
  },
  forgive: {
    claim: "Students who forgave themselves for putting off studying put it off less before the next exam.",
    source: "Wohl et al., 2010, Personality and Individual Differences",
    doi: "10.1016/j.paid.2010.01.029",
  },
  nature: {
    claim: "Looking at a green, flowering roof for 40 seconds helped people keep their attention on a dull task.",
    source: "Lee et al., 2015, Journal of Environmental Psychology",
    doi: "10.1016/j.jenvp.2015.04.003",
  },
  animals: {
    title: "About petting animals",
    claim: "Ten minutes of petting cats and dogs lowered university students' levels of the stress hormone cortisol.",
    source: "Pendry & Vandagriff, 2019, AERA Open",
    doi: "10.1177/2332858419852592",
    caveat: "Those were real animals. Looking at pictures didn't help as much, so if there's a real pet nearby, go and say hello.",
  },
} satisfies Record<string, Evidence>;
