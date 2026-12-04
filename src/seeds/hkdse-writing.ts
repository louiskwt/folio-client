// The only bundled list. src/app/seeds.tsx passes this object to remixSeed.
// Another seed is a sibling module that exports a SeedList, plus a button on that screen.

import type { SeedList } from './types';

const PAPER = 'HKDSE English Paper 2';

function entry(
  headword: string,
  partOfSpeech: string,
  sense: string,
  pattern: string,
  example: string,
) {
  return {
    values: {
      headword,
      'part of speech': partOfSpeech,
      sense,
      pattern,
      example,
      paper: PAPER,
    },
  };
}

export const hkdseWritingSeed: SeedList = {
  id: 'seed-hkdse-english-paper-2-writing',
  title: 'HKDSE English writing lexis',
  summary:
    'Forty original cards for formal letters and argument essays. Each card has a headword, its part of speech, the sense a writing paper rewards, a pattern, a blanked example, and the paper.',
  disclaimer:
    'Original writing lexis for HKDSE English Paper 2. Definitions and examples are original. This is not an official or endorsed pack. The wording is a draft for you to confirm.',
  fields: ['headword', 'part of speech', 'sense', 'pattern', 'example', 'paper'],
  recipe: { promptField: 'sense', answerField: 'headword', mode: 'recall' },
  cards: [
    entry('advocate', 'verb', 'publicly support a proposal', 'advocate for', 'Several residents ___ for a later bus.'),
    entry('undermine', 'verb', 'weaken something gradually', 'undermine something', 'A vague ending can ___ a careful argument.'),
    entry('address', 'verb', 'deal with a problem directly', 'address a problem', 'The letter should ___ the noise problem.'),
    entry('propose', 'verb', 'put a plan forward', 'propose a plan', 'The class should ___ a quieter study hour.'),
    entry('implement', 'verb', 'put a decision into action', 'implement a policy', 'The school can ___ the rule next term.'),
    entry('allocate', 'verb', 'set something aside for a purpose', 'allocate something to', 'The committee should ___ more time to speaking practice.'),
    entry('compensate', 'verb', 'make up for a loss', 'compensate for', 'A longer lunch cannot ___ for a cancelled lesson.'),
    entry('deteriorate', 'verb', 'become worse over time', 'deteriorate', 'Air quality will ___ if traffic keeps rising.'),
    entry('enhance', 'verb', 'improve the quality of something', 'enhance something', 'Clubs can ___ a student’s school life.'),
    entry('emphasise', 'verb', 'give special importance to something', 'emphasise that', 'The conclusion should ___ that the cost is shared.'),
    entry('facilitate', 'verb', 'make a process easier', 'facilitate something', 'A quiet room would ___ group discussion.'),
    entry('justify', 'verb', 'show that something is reasonable', 'justify a decision', 'The school must ___ the rise in fees.'),
    entry('maintain', 'verb', 'keep something at the same level', 'maintain a standard', 'Writers should ___ a formal tone throughout.'),
    entry('neglect', 'verb', 'fail to give something needed attention', 'neglect something', 'Students who ___ sleep find revision harder.'),
    entry('outweigh', 'verb', 'be more important than something else', 'outweigh something', 'The benefits of the ban ___ the inconvenience.'),
    entry('prohibit', 'verb', 'formally not allow something', 'prohibit someone from', 'The rules ___ students from using phones in class.'),
    entry('reinforce', 'verb', 'make a point or habit stronger', 'reinforce a point', 'A clear example can ___ the main argument.'),
    entry('resolve', 'verb', 'settle a problem', 'resolve a dispute', 'A meeting could ___ the dispute between the two classes.'),
    entry('urge', 'verb', 'strongly ask someone to act', 'urge someone to', 'I write to ___ the principal to review the policy.'),
    entry('acknowledge', 'verb', 'accept that something is true', 'acknowledge that', 'A fair essay should ___ that some students disagree.'),
    entry('substantial', 'adjective', 'large enough to matter', 'a substantial change', 'The plan needs a ___ change before it is fair.'),
    entry('reluctant', 'adjective', 'unwilling because of doubt', 'reluctant to', 'Residents are ___ to accept the fee yet.'),
    entry('controversial', 'adjective', 'causing strong public disagreement', 'a controversial decision', 'The phone ban remains a ___ decision.'),
    entry('feasible', 'adjective', 'possible to carry out', 'a feasible plan', 'A Saturday class is ___ if enough teachers agree.'),
    entry('detrimental', 'adjective', 'causing harm', 'detrimental to', 'Long commutes are ___ to revision.'),
    entry('essential', 'adjective', 'so important that it cannot be left out', 'essential to', 'Clear topic sentences are ___ to a strong essay.'),
    entry('inadequate', 'adjective', 'not enough for the need', 'inadequate for', 'The current bins are ___ for the whole form.'),
    entry('inevitable', 'adjective', 'certain to happen', 'inevitable', 'Some disagreement is ___ when a rule changes.'),
    entry('prevalent', 'adjective', 'widespread at a particular time', 'prevalent among', 'Phone use is ___ among senior students.'),
    entry('reasonable', 'adjective', 'fair and sensible', 'a reasonable request', 'Asking for a quieter study room is a ___ request.'),
    entry('consequence', 'noun', 'a result of an action', 'a consequence of', 'One ___ of the fee is fewer members.'),
    entry('concern', 'noun', 'a matter that worries people', 'a concern about', 'Parents have raised a ___ about road safety.'),
    entry('measure', 'noun', 'an action taken to achieve something', 'a measure to', 'One ___ to cut waste is a refill station.'),
    entry('alternative', 'noun', 'another possible choice', 'an alternative to', 'Cycling is an ___ to the school bus.'),
    entry('compromise', 'noun', 'an agreement in which each side gives way', 'reach a compromise', 'Both sides can reach a ___ on the deadline.'),
    entry('criterion', 'noun', 'a standard used to judge something', 'a criterion for', 'Cost should not be the only ___ for the choice.'),
    entry('drawback', 'noun', 'a disadvantage', 'a drawback of', 'A ___ of the ban is that clubs lose a contact channel.'),
    entry('incentive', 'noun', 'something that encourages an action', 'an incentive to', 'A small prize is an ___ to join the clean-up.'),
    entry('obligation', 'noun', 'a duty that should be met', 'an obligation to', 'The school has an ___ to keep students safe.'),
    entry('priority', 'noun', 'something that should be dealt with first', 'a priority for', 'Sleep should be a ___ for students sitting the exam.'),
  ],
};
