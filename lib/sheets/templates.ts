// Sheets are sets of prompts shown on an entry page. Answers are stored in the entry's `details`
// column as rows whose id starts with `sheet:`, so there is no table per sheet and no migration
// per question. Typed ID codes (C4, L2, I12) inside any answer render as links to those entries.
//
// A field key is permanent once answers exist. For the questionnaire the key comes from the
// question wording, so rewording a question means its old answer needs moving by hand.
//
// Phase 11 (EN1): a collection can have one base sheet plus archetype/kind variants. A variant
// either (a) merges 2-4 extra questions into one of the base sheet's existing sections (most
// archetypes), or (b) prepends a whole extra section ahead of the base sheet (used sparingly --
// the two Proust Questionnaires, and Lore's narrative-device kinds, whose shape doesn't fit
// naturally into a world-building section). The base sheet never disappears: picking an archetype
// adds to it, it never swaps in a different set of questions. See `getEntitySheet()` below.

export type SheetField = {
  key: string
  label: string
  hint?: string
  rows?: number
}

export type SheetGroup = { title?: string; fields: SheetField[] }

export type SheetSection = {
  id: string
  title: string
  intro?: string
  groups: SheetGroup[]
}

export type SheetTemplate = {
  title: string
  credit?: string
  sections: SheetSection[]
}

export const SHEET_ROW_PREFIX = 'sheet:'

function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80)
}

function fields(prefix: string, items: (string | [string, string])[]): SheetField[] {
  return items.map((item) => {
    const [label, hint] = Array.isArray(item) ? item : [item, undefined]
    return { key: `${prefix}.${slug(label)}`, label, hint }
  })
}

// ─── Archetype/kind variant mechanism ────────────────────────────────────────

// Options shown in the archetype/kind picker for a collection (characters.role, locations.kind,
// items.itemType, factions.kind, lore.category). "Other" always falls back to the base sheet with
// no extra questions -- picking an archetype only ever adds, never removes or blocks entry.
export type ArchetypeOption = { value: string; label: string }

// Most archetypes: 2-4 extra questions merged into one existing section of the collection's base
// sheet, under their own named group so they stay visually grouped and easy to tell apart from the
// base questions.
export type ArchetypeExtension = {
  value: string
  sectionId: string
  groupTitle: string
  fields: SheetField[]
}

// A few archetypes (the two Proust Questionnaires; Lore's narrative-device kinds) don't fit
// naturally into any base section and get a whole section of their own, prepended before the base
// sheet's own sections.
export type ArchetypeSection = {
  value: string
  section: SheetSection
}

function resolveSheet(
  base: SheetTemplate | undefined,
  extensions: ArchetypeExtension[],
  extraSections: ArchetypeSection[],
  archetype: string | null | undefined,
): SheetTemplate | null {
  if (!base) return null
  const extraSection = extraSections.find((s) => s.value === archetype)
  if (extraSection) {
    return { ...base, sections: [extraSection.section, ...base.sections] }
  }
  const ext = extensions.find((e) => e.value === archetype)
  if (!ext) return base
  return {
    ...base,
    sections: base.sections.map((s) => (s.id === ext.sectionId
      ? { ...s, groups: [...s.groups, { title: ext.groupTitle, fields: ext.fields }] }
      : s)),
  }
}

// ─── Character sheet ─────────────────────────────────────────────────────────

const CHARACTER_SHEET: SheetTemplate = {
  title: 'Character sheet',
  sections: [
    {
      id: 'quicktake',
      title: 'Quick take',
      intro: 'The handful of things that matter most, before the full sheet below. This is usually what a free-write naturally covers first.',
      groups: [{
        fields: fields('char.quicktake', [
          ['Goal', 'What they are actively trying to get or do right now.'],
          ['Want vs. need', 'What they think they want, against what would actually fix them.'],
          ['The lie they believe', 'The false idea about themselves or the world driving their worst choices.'],
          ['One-line wound', 'The injury, loss or betrayal that shaped them, in a sentence.'],
          ['Voice notes', 'How they actually sound: pace, vocabulary, what they avoid saying.'],
          ['Three mannerisms', 'Small physical habits a reader would notice.'],
          ['Two contradictions', 'Ways they act against their own stated values or self-image.'],
          ['One recurring image', 'A picture, object or memory that keeps coming back to them.'],
        ]),
      }],
    },
    {
      id: 'basics',
      title: 'Character basics',
      intro: 'The name is at the top of the page. Race, culture and birthplace are linked in Relationships.',
      groups: [{
        fields: fields('char.basics', [
          'Nickname and aliases',
          'Age',
          'Gender',
          'Background',
          'Social class',
          'Occupation',
          'Religious beliefs',
          'Reputation',
          'Voice and communication style',
          'Other notes',
        ]),
      }],
    },
    {
      id: 'appearance',
      title: 'Appearance',
      intro: 'The portrait goes in the box at the top right.',
      groups: [{
        fields: fields('char.appearance', [
          'Height',
          'Weight',
          'Body build',
          'Eye color',
          'Hair color and style',
          'Skin color',
          'Distinguishing features',
          'Physical disabilities',
          'Unusual physical traits',
        ]),
      }],
    },
    {
      id: 'clothing',
      title: 'Clothing and accessories',
      intro: 'What they wear says a lot about their world and their status.',
      groups: [{
        fields: fields('char.clothing', [
          'Day-to-day wear',
          'Work attire',
          'Formal wear',
          'Sleepwear and undergarments',
          'Accessories',
          ['Weapons', 'Type an item code like I12 to link the actual item.'],
        ]),
      }],
    },
    {
      id: 'personality',
      title: 'Personality and behavior',
      intro: 'The small, specific, odd details are what make a character feel real.',
      groups: [{
        fields: fields('char.personality', [
          'Core personality traits',
          'Strengths',
          'Weaknesses',
          'Moral alignment',
          'General attitude',
          'Fears and phobias',
          'Likes',
          'Dislikes',
          'Quirks and habits',
          'Favorite sayings and catchphrases',
        ]),
      }],
    },
    {
      id: 'backstory',
      title: 'Backstory and history',
      intro: 'What do they show the world, and what are they carrying?',
      groups: [{
        fields: fields('char.backstory', [
          'Family background',
          'Significant ancestors',
          'Childhood',
          'Teenage years',
          'Adulthood',
          'Current internal conflict',
          'Current external conflict',
          ['Main misbelief', 'The deep, unconscious false belief behind their worst decisions.'],
          ['Secrets they keep concealed', 'What they hide, and from whom.'],
        ]),
      }],
    },
    {
      id: 'health',
      title: 'Health and wellbeing',
      intro: 'Anything that affects how they move through the world, kept here so it stays consistent.',
      groups: [{
        fields: fields('char.health', [
          'Physical health',
          'Mental health',
          'Diet and exercise',
          'Sleeping patterns',
        ]),
      }],
    },
    {
      id: 'skills',
      title: 'Skills and abilities',
      intro: 'Keeps them from being overpowered in one scene and helpless in the next.',
      groups: [{
        fields: fields('char.skills', [
          'Natural abilities and innate skills',
          'Learned skills',
          ['Special abilities', 'Type, origin, limits and cost.'],
          'Combat style',
          'Preferred weapons',
          'Combat experience',
        ]),
      }],
    },
    {
      id: 'relationships',
      title: 'Relationships',
      intro: 'Add the actual links in Relationships below, so allies, rivals, love interests and family show on both pages. Use these for how the bonds feel and how they shift over the story.',
      groups: [{
        fields: fields('char.relationships', [
          'Allies and friends',
          'Enemies and rivals',
          'Love interests',
          'Family dynamics',
          'How these relationships change over the story',
        ]),
      }],
    },
    {
      id: 'goals',
      title: 'Goals and motivations',
      intro: 'What they want against what they actually need. Keep this in view while drafting.',
      groups: [{
        fields: fields('char.goals', [
          'What they want (external goal)',
          'What they need (internal need)',
          'Long-term personal goals',
          'Short-term personal goals',
          ['Core motivations', 'Revenge, love, power, identity, survival, or something else.'],
        ]),
      }],
    },
  ],
}

export const CHARACTER_ARCHETYPES: ArchetypeOption[] = [
  { value: 'protagonist', label: 'Protagonist' },
  { value: 'antihero', label: 'Antihero' },
  { value: 'antagonist', label: 'Antagonist' },
  { value: 'villain', label: 'Villain' },
  { value: 'mentor', label: 'Mentor' },
  { value: 'confidant', label: 'Confidant' },
  { value: 'supporting_character', label: 'Supporting Character' },
  { value: 'very_important_person', label: 'Very Important Person' },
  { value: 'proust_i', label: 'Proust Questionnaire I' },
  { value: 'proust_ii', label: 'Proust Questionnaire II' },
  { value: 'other', label: 'Other' },
]

const CHARACTER_EXTENSIONS: ArchetypeExtension[] = [
  {
    value: 'protagonist',
    sectionId: 'goals',
    groupTitle: 'Protagonist notes',
    fields: fields('char.archetype.protagonist', [
      ['Arc', 'Who they are at the start versus who they become by the end.'],
      ['Agency', 'The point where their choices, not luck, start driving events.'],
      'What the story costs them personally',
    ]),
  },
  {
    value: 'antihero',
    sectionId: 'personality',
    groupTitle: 'Antihero notes',
    fields: fields('char.archetype.antihero', [
      ['Code they still keep', 'The one line they will not cross, even doing wrong everywhere else.'],
      ['What a reader forgives them for, and why', ''],
      'What pushed them away from being a straightforward hero',
    ]),
  },
  {
    value: 'antagonist',
    sectionId: 'goals',
    groupTitle: 'Antagonist notes',
    fields: fields('char.archetype.antagonist', [
      ['Their own goal', 'What they want on its own terms, not just "stop the protagonist."'],
      ['Why they believe they are right', ''],
      'Where their goal collides with the protagonist’s',
    ]),
  },
  {
    value: 'villain',
    sectionId: 'backstory',
    groupTitle: 'Villain notes',
    fields: fields('char.archetype.villain', [
      ['Line they already crossed', 'The act that put them past redemption, in the story’s own terms.'],
      ['What they would say in their own defense', ''],
      'What they actually enjoy about what they do',
    ]),
  },
  {
    value: 'mentor',
    sectionId: 'relationships',
    groupTitle: 'Mentor notes',
    fields: fields('char.archetype.mentor', [
      ['What they teach', ''],
      ['What they withhold, and why', 'A mentor who tells everything removes all tension from the relationship.'],
      'Their own unresolved failure',
    ]),
  },
  {
    value: 'confidant',
    sectionId: 'relationships',
    groupTitle: 'Confidant notes',
    fields: fields('char.archetype.confidant', [
      ['What they are told that no one else is', ''],
      ['What they want in return for listening', 'Even a loyal ear usually wants something back.'],
      'Where their loyalty has a limit',
    ]),
  },
  {
    value: 'supporting_character',
    sectionId: 'goals',
    groupTitle: 'Supporting character notes',
    fields: fields('char.archetype.supporting_character', [
      ['Their own small story', 'What they are dealing with when the main plot isn’t looking at them.'],
      'What they add that no one else in the cast does',
    ]),
  },
  {
    value: 'very_important_person',
    sectionId: 'basics',
    groupTitle: 'Very Important Person notes',
    fields: fields('char.archetype.very_important_person', [
      ['Title and formal standing', ''],
      ['What their position actually controls', ''],
      'How approachable they really are versus how approachable they appear',
    ]),
  },
]

// The two Proust Questionnaires: a public-domain 19th-century parlor game, usable as written --
// the one place in Phase 11 that borrows wording directly rather than writing it fresh (hard rule
// 17's own stated exception, since nothing here is World Anvil's).
const PROUST_I: ArchetypeSection = {
  value: 'proust_i',
  section: {
    id: 'proust_i',
    title: 'Proust Questionnaire I',
    intro: 'The classic long form. Answer in their voice, not yours.',
    groups: [{
      fields: fields('char.proust_i', [
        'What is your idea of perfect happiness?',
        'What is your greatest fear?',
        'What is the trait you most deplore in yourself?',
        'What is the trait you most deplore in others?',
        'Which living person do you most admire?',
        'What is your greatest extravagance?',
        'What is your current state of mind?',
        'What do you consider the most overrated virtue?',
        'On what occasion do you lie?',
        'What do you most dislike about your appearance?',
        'Which living person do you most despise?',
        'What is the quality you most like in a man?',
        'What is the quality you most like in a woman?',
        'Which words or phrases do you most overuse?',
        'What or who is the greatest love of your life?',
        'When and where were you happiest?',
        'What is your most treasured possession?',
        'What do you regard as the lowest depth of misery?',
        'What is your favorite occupation?',
        'What is your most marked characteristic?',
        'What do you most value in your friends?',
        'Who are your favorite heroes in fiction?',
        'Who are your heroes in real life?',
        'What are your favorite names?',
        'What is it that you most dislike?',
        'What is your greatest regret?',
        'How would you like to die?',
        'What is your motto?',
      ]),
    }],
  },
}

const PROUST_II: ArchetypeSection = {
  value: 'proust_ii',
  section: {
    id: 'proust_ii',
    title: 'Proust Questionnaire II',
    intro: 'The shorter, better-known modern form (as popularized by Vanity Fair).',
    groups: [{
      fields: fields('char.proust_ii', [
        'What is your idea of perfect happiness?',
        'What is your greatest fear?',
        'What is the trait you most deplore in yourself?',
        'What is the trait you most deplore in others?',
        'Which living person do you most admire?',
        'What is your greatest extravagance?',
        'What is your favorite journey?',
        'What do you consider the most overrated virtue?',
        'On what occasion do you lie?',
        'Which words or phrases do you most overuse?',
        'What or who is the greatest love of your life?',
        'When and where were you happiest?',
        'Which talent would you most like to have?',
        'What do you consider your greatest achievement?',
        'What is your most treasured possession?',
        'What is your most marked characteristic?',
        'Who are your heroes in real life?',
        'What is it that you most dislike?',
        'What is your greatest regret?',
        'How would you like to be remembered?',
      ]),
    }],
  },
}

// ─── Location questionnaire ──────────────────────────────────────────────────

function qgroup(title: string, questions: string[]): SheetGroup {
  return { title, fields: questions.map((q) => ({ key: `loc.${slug(q)}`, label: q, rows: 2 })) }
}

const LOCATION_QUESTIONNAIRE: SheetTemplate = {
  title: 'Location questionnaire',
  credit: "Questions adapted from The Novel Factory's World Building Questionnaire.",
  sections: [
    {
      id: 'geography',
      title: 'Geography and nature',
      groups: [
        qgroup('Landscape', [
          'Are there forests?',
          'Are there tropical areas?',
          'Are there grasslands / plains?',
          'Describe the night sky.',
          'Describe the sky during the day.',
          'Are there multiple suns / moons?',
        ]),
        qgroup('Continents and countries', [
          'How are the continents laid out?',
          'How are the countries laid out?',
          'How much land is temperate, equatorial or polar?',
        ]),
        qgroup('Climate', [
          'What is the climate like?',
          'Is the climate consistent or changeable?',
        ]),
        qgroup('Natural resources', [
          'What natural resources are available in different regions?',
          'Which natural resources are scarce?',
        ]),
        qgroup('Seasons', [
          'How many seasons are there?',
          'How long are the seasons?',
          'What seasons are there? (spring / summer / autumn / winter or dry and wet? Something else?)',
        ]),
        qgroup('Weather', [
          'What is the weather like?',
          'Is the weather consistent or changeable?',
          'How does the weather affect people’s way of life?',
        ]),
        qgroup('Animals', [
          'Are there any unusual animals?',
          'What are the birds like?',
          'What are the small animals like?',
          'What are the large animals like?',
          'What are the reptiles like?',
          'What are the insects like?',
          'What are the sea creatures like?',
        ]),
        qgroup('Plants', [
          'What are the plants like?',
          'Are there many plants or just a few types?',
        ]),
      ],
    },
    {
      id: 'population',
      title: 'Population and politics',
      groups: [
        qgroup('Races', [
          'Are there non-human sentient species? Describe them.',
          'Did the people evolve on this planet or come from elsewhere?',
          'What is the relationship between the different species?',
          'What is the total population (of the planet / the country / the city, etc.)',
        ]),
        qgroup('Governance and economics', [
          'What titles / formalities are used?',
          'What is the system of government? Democracy? Dictatorship? Administration? Something else?',
          'Is it a matriarchy or a patriarchy?',
          'Does the leader have special protection (Kingsguard, secret service)?',
          'How long has the system of government been in place?',
          'What calendar is used?',
          'Does the government provide social assistance?',
          'Is there any centralised healthcare?',
          'Is there public transport?',
          'Are there publicly run communications systems?',
          'Do people trust the government?',
          'Do the majority of people approve of or disapprove of the government?',
          'What is the system or taxation?',
          'Does the government spy on its enemies? Its people?',
        ]),
        qgroup('Socio-economic classes', [
          'Are the people diverse or uniform?',
          'How big is the gap between rich and poor?',
          'Where and when did civilization begin?',
          'Do most people live in rural or urban areas?',
          'Is there a class system? Different levels of citizenship?',
          'Is there slavery?',
          'Is social mobility easy or hard?',
        ]),
        qgroup('Education', [
          'Is there any formal education?',
          'At what age do children start school?',
          'Is education available to all or only certain groups?',
          'Are different groups of people educated separately?',
          'Is there a written language?',
          'Are most people literate or illiterate?',
          'What are schools like?',
          'What are the different types of school for?',
        ]),
        qgroup('Employment', [
          'What is a highly desirable job?',
          'What is a lowly job?',
          'What are some common jobs?',
          'Are there professional guilds / institutes/ etc?',
          'How do you get into a professional guild?',
          'What benefits do you gain from being a member of a guild?',
        ]),
        qgroup('Agriculture', [
          'Are there any domesticated animals?',
          'What are the main crops?',
          'Are crops mostly consumed locally or traded?',
          'Is agriculture mostly local or industrially scaled?',
        ]),
        qgroup('Trade', [
          'What is the monetary system?',
          'Are there multiple currencies?',
          'Is there widespread trade?',
          'What goods and services are traded?',
        ]),
        qgroup('Conflict', [
          'Is there a form of police?',
          'Is there a formal army?',
          'How are wrongdoers tried and punished?',
          'Are criminals common or rare?',
          'Is there a military? What is it like?',
          'Are relations with neighbouring regions friendly or hostile?',
          'Is there any risk of civil war?',
          'Is there widespread conflict?',
          'How long ago was the most recent war?',
          'How damaging was the most recent war?',
          'What was the cause of the most recent war?',
        ]),
      ],
    },
    {
      id: 'culture',
      title: 'Culture',
      groups: [
        qgroup('Family and friendships', [
          'What is a normal family unit?',
          'Do people marry for love or other reasons? What reasons?',
          'Are the genders treated differently?',
          'Who raises the children?',
        ]),
        qgroup('Social rules', [
          'What is a gesture of respect (bowing, saluting)?',
          'What is considered a rude gesture?',
          'How do they curse? Gods? Body parts?',
          'What topics of conversation are controversial?',
          'Which topics of conversation are safe?',
          'What constitutes a social faux pas?',
          'Do people live in happiness or fear?',
          'Does the culture value strength or compassion more highly?',
          'Does the culture value wealth or generosity more highly?',
        ]),
        qgroup('Food', [
          'What does a feast look like?',
          'What does a basic pauper’s meal look like?',
          'Do people mostly eat meat, fish or vegetables?',
          'Do people eat plain or heavily flavoured food?',
          'Do people eat together or separately?',
          'Do people eat in small or large groups?',
          'What utensils do people use to eat?',
          'Are there many restaurants? Who goes to them?',
          'Are there street food sellers?',
          'What do people drink?',
          'Is the water generally clean enough to drink?',
          'Are some foods poisonous to certain people?',
          'What are the tables like? Shape? High or low?',
        ]),
        qgroup('Art', [
          'What forms of art are there?',
          'Do people value art?',
          'Can everyone afford art, or only the wealthy?',
          'What subjects does art concern itself with?',
        ]),
        qgroup('Religion', [
          'Do people believe in one God, many or none?',
          'Is there more than one religion?',
          'Do people make sacrifices to Gods?',
          'Do an elite control religion or is it accessible to all?',
          'What are temples like?',
          'What are the common superstitions?',
        ]),
        qgroup('Languages', [
          'What languages do people speak?',
          'Do most people speak more than one language?',
          'Is there a common language for trade?',
        ]),
        qgroup('Architecture', [
          'What are the cities like, if any?',
          'What are the houses like?',
          'Is architecture indulgent or functional?',
        ]),
        qgroup('Clothing and fashion', [
          'What do people wear?',
          'What is in fashion this year?',
          'What was in fashion last year?',
        ]),
        qgroup('Entertainment, celebrations and festivals', [
          'Is there theatre? Is it common or reserved for the wealthy?',
          'What’s the most popular form of entertainment?',
          'What are the major festivals?',
          'Describe a wedding.',
          'Describe a funeral.',
          'What are special celebratory foods?',
          'What sort of clothes do people wear on special occasions?',
        ]),
      ],
    },
    {
      id: 'technology',
      title: 'Science and technology',
      groups: [
        qgroup('Science and technology', [
          'Are the laws of nature / physics different to earth? Elaborate.',
          'What is the level of technology (stone age, hi tech)?',
          'Is technology use restricted?',
        ]),
      ],
    },
  ],
}

export const LOCATION_ARCHETYPES: ArchetypeOption[] = [
  { value: 'planet', label: 'Planet' },
  { value: 'continent', label: 'Continent' },
  { value: 'country', label: 'Country' },
  { value: 'city', label: 'City' },
  { value: 'locale', label: 'Locale' },
  { value: 'biome', label: 'Biome' },
  { value: 'landform', label: 'Landform' },
  { value: 'landmark', label: 'Landmark' },
  { value: 'other', label: 'Other' },
]

const LOCATION_EXTENSIONS: ArchetypeExtension[] = [
  {
    value: 'planet',
    sectionId: 'geography',
    groupTitle: 'Planet notes',
    fields: fields('loc.archetype.planet', [
      ['Orbit and day length', 'How long a year and a day run here, if different from Earth-like defaults.'],
      ['Moons', ''],
      'What, if anything, orbits it or is visible from its sky',
    ]),
  },
  {
    value: 'continent',
    sectionId: 'geography',
    groupTitle: 'Continent notes',
    fields: fields('loc.archetype.continent', [
      ['Shape and scale', 'Roughly how it reads on a map, and how long it takes to cross.'],
      'What divides it internally (mountains, rivers, borders)',
      'What it is known for across the rest of the world',
    ]),
  },
  {
    value: 'country',
    sectionId: 'population',
    groupTitle: 'Country notes',
    fields: fields('loc.archetype.country', [
      ['Capital and major cities', ''],
      ['Borders and neighbors', 'Who it shares a border with, and how tense that border is.'],
      'What it is known for abroad',
    ]),
  },
  {
    value: 'city',
    sectionId: 'population',
    groupTitle: 'City notes',
    fields: fields('loc.archetype.city', [
      ['Districts or quarters', 'The neighborhoods a resident would actually name.'],
      ['What runs the city day to day', 'Who actually keeps it functioning, not just who rules it.'],
      'What a newcomer notices first',
    ]),
  },
  {
    value: 'locale',
    sectionId: 'culture',
    groupTitle: 'Locale notes',
    fields: fields('loc.archetype.locale', [
      ['What kind of place this is', 'An inn, a market square, a single building — whatever makes it specific.'],
      ['Who is usually here', ''],
      'What it smells, sounds and feels like to stand in it',
    ]),
  },
  {
    value: 'biome',
    sectionId: 'geography',
    groupTitle: 'Biome notes',
    fields: fields('loc.archetype.biome', [
      ['Defining conditions', 'Temperature, moisture, light — whatever makes this biome distinct.'],
      'What has adapted to survive here',
      'What makes it dangerous or hospitable to travel through',
    ]),
  },
  {
    value: 'landform',
    sectionId: 'geography',
    groupTitle: 'Landform notes',
    fields: fields('loc.archetype.landform', [
      ['How it formed', ''],
      'How it shapes travel or settlement around it',
      'What it looks like from a distance versus up close',
    ]),
  },
  {
    value: 'landmark',
    sectionId: 'culture',
    groupTitle: 'Landmark notes',
    fields: fields('loc.archetype.landmark', [
      ['Why it matters', 'Historical, religious, strategic, or something else.'],
      'Who visits or avoids it, and why',
      'What it looked like before it became what it is now',
    ]),
  },
]

// Sheets by collection. Collections not listed here have no sheet.
export const SHEET_TEMPLATES: Record<string, SheetTemplate> = {
  characters: CHARACTER_SHEET,
  locations: LOCATION_QUESTIONNAIRE,
  cultures: {
    title: 'Culture sheet',
    sections: [
      {
        id: 'identity',
        title: 'Identity and values',
        groups: [{
          fields: fields('culture.identity', [
            'What this culture calls itself, and what outsiders call it',
            'Core values, in order of importance',
            'What they are proudest of',
            'What they are most ashamed of or avoid discussing',
            'A stranger’s first impression of them',
          ]),
        }],
      },
      {
        id: 'structure',
        title: 'Society and structure',
        groups: [{
          fields: fields('culture.structure', [
            'How authority and status work',
            'The family or kinship unit',
            'How children are raised and what they are taught',
            'How outsiders are treated',
          ]),
        }],
      },
      {
        id: 'practice',
        title: 'Daily life and practice',
        groups: [{
          fields: fields('culture.practice', [
            'Food, dress and craft that mark this culture',
            'Religious or spiritual practice',
            'Coming-of-age, marriage and death customs',
            'Art, music and storytelling traditions',
          ]),
        }],
      },
      {
        id: 'history',
        title: 'History and reach',
        groups: [{
          fields: fields('culture.history', [
            'Where this culture began',
            'How it spread or contracted over time',
            'Its relationship to neighboring cultures',
            'A turning point that changed it',
          ]),
        }],
      },
    ],
  },
  races: {
    title: 'Species sheet',
    sections: [
      {
        id: 'biology',
        title: 'Biology',
        groups: [{
          fields: fields('species.biology', [
            'Physical form and variation',
            'Lifespan and life stages',
            'Senses, abilities or limits ordinary humans don’t have',
            'Diet and physical needs',
          ]),
        }],
      },
      {
        id: 'society',
        title: 'Society and relations',
        groups: [{
          fields: fields('species.society', [
            'How they typically organize themselves',
            'Relationship to other species',
            'How they are perceived by others, fairly or not',
            'Where and how they usually live',
          ]),
        }],
      },
      {
        id: 'origins',
        title: 'Origins',
        groups: [{
          fields: fields('species.origins', [
            'Where this species came from',
            'Any myth or account of their origin they tell themselves',
            'How their numbers or range have changed over time',
          ]),
        }],
      },
    ],
  },
  themes: {
    title: 'Theme sheet',
    credit: 'Prompt shape adapted from Reedsy’s theme worksheet.',
    sections: [
      {
        id: 'depth',
        title: 'Going deeper',
        intro: 'The question above is the theme in one line. These push past it.',
        groups: [{
          fields: fields('theme.depth', [
            ['Subtheme', 'A second, smaller idea this theme carries alongside its main question.'],
            ['Statement of purpose', 'What this theme ultimately argues, stated as a claim rather than a question.'],
            ['How it threads through plot', 'Where the plot itself is shaped by this theme, not just commented on by it.'],
            ['How it threads through conflict', 'Which conflicts in the story are, underneath, this theme in disguise.'],
            ['How it threads through character', 'Who embodies this theme, who argues against it, and who changes because of it.'],
            ['How it threads through symbol', 'Objects, settings or images that carry this theme without stating it.'],
          ]),
        }],
      },
    ],
  },
  languages: {
    title: 'Language sheet',
    sections: [
      {
        id: 'form',
        title: 'Form and sound',
        groups: [{
          fields: fields('lang.form', [
            'What it sounds like to an outsider',
            'Writing system, if any',
            'Notably easy or difficult features',
          ]),
        }],
      },
      {
        id: 'use',
        title: 'Use and reach',
        groups: [{
          fields: fields('lang.use', [
            'Who speaks it natively',
            'Where it is used as a trade or second language',
            'Formal versus informal registers',
            'Words or phrases with no clean translation',
          ]),
        }],
      },
      {
        id: 'history',
        title: 'History',
        groups: [{
          fields: fields('lang.history', [
            'What it descended from, if anything',
            'How it has changed or is changing',
            'Its status: thriving, declining, or revived',
          ]),
        }],
      },
    ],
  },
}

// ─── Factions ────────────────────────────────────────────────────────────────

const FACTION_SHEET: SheetTemplate = {
  title: 'Faction sheet',
  sections: [
    {
      id: 'purpose',
      title: 'Identity and purpose',
      groups: [{
        fields: fields('faction.purpose', [
          'What this faction actually exists to do',
          'What it says its purpose is, if different',
          'Symbols, colors or signs it is known by',
          'Reputation among those outside it',
        ]),
      }],
    },
    {
      id: 'structure',
      title: 'Structure and leadership',
      groups: [{
        fields: fields('faction.structure', [
          'Who leads it and how they got there',
          'How decisions get made',
          'How someone joins, rises, or is cast out',
          'Internal factions or disagreements',
        ]),
      }],
    },
    {
      id: 'reach',
      title: 'Resources and reach',
      groups: [{
        fields: fields('faction.reach', [
          'What resources it controls or depends on',
          'Where it operates',
          'Numbers: roughly how many people are in it',
        ]),
      }],
    },
    {
      id: 'relations',
      title: 'Relationships',
      groups: [{
        fields: fields('faction.relations', [
          'Allies',
          'Rivals and enemies',
          'What it wants that it doesn’t have yet',
        ]),
      }],
    },
  ],
}

export const FACTION_ARCHETYPES: ArchetypeOption[] = [
  { value: 'government', label: 'Government' },
  { value: 'business_institution', label: 'Business / Institution' },
  { value: 'other', label: 'Other' },
]

const FACTION_EXTENSIONS: ArchetypeExtension[] = [
  {
    value: 'government',
    sectionId: 'structure',
    groupTitle: 'Government notes',
    fields: fields('faction.archetype.government', [
      ['Form of rule', 'Monarchy, council, administration, something else.'],
      ['Legitimacy', 'What makes people accept its authority — tradition, force, consent, something else.'],
      'What it taxes, conscripts, or otherwise extracts from those under it',
    ]),
  },
  {
    value: 'business_institution',
    sectionId: 'reach',
    groupTitle: 'Business / Institution notes',
    fields: fields('faction.archetype.business_institution', [
      ['What it produces or provides', ''],
      ['Who depends on it, and how badly', ''],
      'What would happen if it collapsed tomorrow',
    ]),
  },
]

// ─── Items ───────────────────────────────────────────────────────────────────

const ITEM_SHEET: SheetTemplate = {
  title: 'Item sheet',
  sections: [
    {
      id: 'origin',
      title: 'Identity and origin',
      groups: [{
        fields: fields('item.origin', [
          'What it is, in plain terms',
          'Who made it, and when',
          'Why it was made',
        ]),
      }],
    },
    {
      id: 'make',
      title: 'Appearance and make',
      groups: [{
        fields: fields('item.make', [
          'Materials',
          'Size and weight',
          'Condition: pristine, worn, damaged',
          'Marks, engravings or distinguishing features',
        ]),
      }],
    },
    {
      id: 'properties',
      title: 'Powers and properties',
      groups: [{
        fields: fields('item.properties', [
          ['What it does', 'Mundane or otherwise.'],
          ['Cost or limit of using it', 'Nothing powerful should be free.'],
          'Who can use it, or what’s required to',
        ]),
      }],
    },
    {
      id: 'history',
      title: 'History and significance',
      groups: [{
        fields: fields('item.history', [
          'Who has owned or carried it',
          'What it has been part of',
          'Why it matters to the people who know it',
        ]),
      }],
    },
  ],
}

export const ITEM_ARCHETYPES: ArchetypeOption[] = [
  { value: 'armor', label: 'Armor' },
  { value: 'weapon', label: 'Weapon' },
  { value: 'other', label: 'Other' },
]

const ITEM_EXTENSIONS: ArchetypeExtension[] = [
  {
    value: 'armor',
    sectionId: 'properties',
    groupTitle: 'Armor notes',
    fields: fields('item.archetype.armor', [
      ['Coverage', 'What part of the body it protects, and how much it leaves exposed.'],
      ['What it protects against', 'And what it doesn’t.'],
      'What it costs the wearer: weight, mobility, heat',
    ]),
  },
  {
    value: 'weapon',
    sectionId: 'properties',
    groupTitle: 'Weapon notes',
    fields: fields('item.archetype.weapon', [
      ['Type and reach', 'Blade, blunt, ranged, something stranger — and how close it needs its target.'],
      ['What it takes to wield well', ''],
      'What using it costs or risks for the wielder',
    ]),
  },
]

// ─── Lore ────────────────────────────────────────────────────────────────────

const LORE_SHEET: SheetTemplate = {
  title: 'Lore sheet',
  sections: [
    {
      id: 'overview',
      title: 'Overview',
      groups: [{
        fields: fields('lore.overview', [
          'What this is, in plain terms',
          'Where it came from',
          'How widely known or understood it is',
        ]),
      }],
    },
    {
      id: 'mechanics',
      title: 'How it works',
      groups: [{
        fields: fields('lore.mechanics', [
          'Rules it follows',
          'Limits or costs',
          'Exceptions people argue about',
        ]),
      }],
    },
    {
      id: 'significance',
      title: 'Significance',
      groups: [{
        fields: fields('lore.significance', [
          'Why it matters to the people who live with it',
          'What would change if it were lost or disproven',
        ]),
      }],
    },
  ],
}

// Lore's archetype/kind options are additive to whatever existing `category` values are already
// in use on real entries (motif stays reserved for step AR's motif mechanism, see
// lib/arcs/queries.ts -- picking it from this list still works, it's simply not given extra sheet
// questions of its own). "Other" covers anything not listed, including every pre-Phase-11 value.
export const LORE_ARCHETYPES: ArchetypeOption[] = [
  { value: 'magic', label: 'Magic' },
  { value: 'religion', label: 'Religion' },
  { value: 'technology', label: 'Technology' },
  { value: 'time', label: 'Time' },
  { value: 'food', label: 'Food' },
  { value: 'flora', label: 'Flora' },
  { value: 'fauna', label: 'Fauna' },
  { value: 'sport', label: 'Sport' },
  { value: 'trade', label: 'Trade' },
  { value: 'transportation', label: 'Transportation' },
  { value: 'historical_event', label: 'Historical Event' },
  { value: 'conflict', label: 'Conflict' },
  { value: 'stakes_consequences', label: 'Stakes & Consequences' },
  { value: 'foreshadowing', label: 'Foreshadowing' },
  { value: 'trope', label: 'Trope' },
  { value: 'motif', label: 'Motif' },
  { value: 'other', label: 'Other' },
]

const LORE_EXTENSIONS: ArchetypeExtension[] = [
  {
    value: 'magic',
    sectionId: 'mechanics',
    groupTitle: 'Magic notes',
    fields: fields('lore.archetype.magic', [
      ['Source', 'Where the power actually comes from.'],
      ['Who can access it, and how they learn to', ''],
      'How ordinary people regard it: feared, revered, mundane',
    ]),
  },
  {
    value: 'religion',
    sectionId: 'significance',
    groupTitle: 'Religion notes',
    fields: fields('lore.archetype.religion', [
      ['What it asks of believers', ''],
      ['What it promises them', ''],
      'How it treats those outside it',
    ]),
  },
  {
    value: 'technology',
    sectionId: 'mechanics',
    groupTitle: 'Technology notes',
    fields: fields('lore.archetype.technology', [
      ['What problem it solves', ''],
      'Who has access to it and who doesn’t',
      'What it displaced or made obsolete',
    ]),
  },
  {
    value: 'time',
    sectionId: 'overview',
    groupTitle: 'Time notes',
    fields: fields('lore.archetype.time', [
      ['How time is measured here', 'Calendar, clock, something stranger.'],
      'Whether it runs evenly, or something complicates it',
    ]),
  },
  {
    value: 'food',
    sectionId: 'overview',
    groupTitle: 'Food notes',
    fields: fields('lore.archetype.food', [
      'Who eats it, and on what occasions',
      'How it is made or obtained',
      'What it signals about status or identity',
    ]),
  },
  {
    value: 'flora',
    sectionId: 'overview',
    groupTitle: 'Flora notes',
    fields: fields('lore.archetype.flora', [
      'Where it grows',
      'What it is used for',
      'Anything dangerous or unusual about it',
    ]),
  },
  {
    value: 'fauna',
    sectionId: 'overview',
    groupTitle: 'Fauna notes',
    fields: fields('lore.archetype.fauna', [
      'Where it lives and how it behaves',
      'Its relationship to people: hunted, feared, kept, ignored',
      'Anything dangerous or unusual about it',
    ]),
  },
  {
    value: 'sport',
    sectionId: 'overview',
    groupTitle: 'Sport notes',
    fields: fields('lore.archetype.sport', [
      'How it is played and won',
      'Who plays it, and who watches',
      'What it means to win or lose publicly',
    ]),
  },
  {
    value: 'trade',
    sectionId: 'overview',
    groupTitle: 'Trade notes',
    fields: fields('lore.archetype.trade', [
      'What is traded and by whom',
      'Routes or methods it depends on',
      'Who controls or taxes it',
    ]),
  },
  {
    value: 'transportation',
    sectionId: 'mechanics',
    groupTitle: 'Transportation notes',
    fields: fields('lore.archetype.transportation', [
      'How people and goods actually move',
      'Who can afford or access it',
      'Its limits: speed, range, danger',
    ]),
  },
  {
    value: 'historical_event',
    sectionId: 'significance',
    groupTitle: 'Historical Event notes',
    fields: fields('lore.archetype.historical_event', [
      ['What happened, as people now remember it', 'As opposed to what actually happened, if different.'],
      ['Who it changed, and how', ''],
      'How it is marked or commemorated, if at all',
    ]),
  },
]

const LORE_NARRATIVE_SECTIONS: ArchetypeSection[] = [
  {
    value: 'conflict',
    section: {
      id: 'narrative_conflict',
      title: 'Conflict',
      intro: 'A craft entry, not a world-building one: what is actually at odds here, in story terms.',
      groups: [{
        fields: fields('lore.narrative.conflict', [
          'The two things in opposition',
          'Why it can’t simply be resolved by talking',
          'Where in the story it comes to a head',
          'What changes once it’s resolved, one way or the other',
        ]),
      }],
    },
  },
  {
    value: 'stakes_consequences',
    section: {
      id: 'narrative_stakes',
      title: 'Stakes & Consequences',
      intro: 'What is actually on the line, and what follows if it goes wrong.',
      groups: [{
        fields: fields('lore.narrative.stakes', [
          'What is risked',
          'Who pays the cost if it goes badly',
          'What the story makes clear is at stake, versus what’s only implied',
        ]),
      }],
    },
  },
  {
    value: 'foreshadowing',
    section: {
      id: 'narrative_foreshadowing',
      title: 'Foreshadowing',
      intro: 'A planted signal and where it pays off.',
      groups: [{
        fields: fields('lore.narrative.foreshadowing', [
          'The signal itself, and where it first appears',
          'What it is quietly preparing the reader for',
          'Where and how it pays off',
        ]),
      }],
    },
  },
  {
    value: 'trope',
    section: {
      id: 'narrative_trope',
      title: 'Trope',
      intro: 'A recognizable story pattern this draws on — and what, if anything, it does differently.',
      groups: [{
        fields: fields('lore.narrative.trope', [
          'The trope, named plainly',
          'Where it shows up in this story',
          'Whether it’s played straight or subverted, and how',
        ]),
      }],
    },
  },
]

// ─── Entity sheet resolution (EN1) ───────────────────────────────────────────

// Archetype/kind picker options per collection. A collection not listed here has no picker (either
// it has no sheet at all, or its sheet is a single fixed template with no variants -- cultures,
// races and languages above).
export const ARCHETYPE_OPTIONS: Record<string, ArchetypeOption[]> = {
  characters: CHARACTER_ARCHETYPES,
  locations: LOCATION_ARCHETYPES,
  factions: FACTION_ARCHETYPES,
  items: ITEM_ARCHETYPES,
  lore: LORE_ARCHETYPES,
}

// Which column holds the archetype/kind value, per collection -- the one other place (besides
// ARCHETYPE_OPTIONS above) that would need a new entry if a ninth collection grows a picker.
export const ARCHETYPE_FIELD_NAME: Record<string, string> = {
  characters: 'role',
  locations: 'kind',
  factions: 'kind',
  items: 'itemType',
  lore: 'category',
}

const EXTENSIONS_BY_COLLECTION: Record<string, ArchetypeExtension[]> = {
  characters: CHARACTER_EXTENSIONS,
  locations: LOCATION_EXTENSIONS,
  factions: FACTION_EXTENSIONS,
  items: ITEM_EXTENSIONS,
  lore: LORE_EXTENSIONS,
}

const EXTRA_SECTIONS_BY_COLLECTION: Record<string, ArchetypeSection[]> = {
  characters: [PROUST_I, PROUST_II],
  lore: LORE_NARRATIVE_SECTIONS,
}

const BASE_SHEETS_WITH_ARCHETYPES: Record<string, SheetTemplate> = {
  characters: CHARACTER_SHEET,
  locations: LOCATION_QUESTIONNAIRE,
  factions: FACTION_SHEET,
  items: ITEM_SHEET,
  lore: LORE_SHEET,
}

// The sheet template to render for one entity, given its collection and its archetype/kind value
// (characters.role, locations.kind, items.itemType, factions.kind, lore.category). Falls back to
// the collection's single fixed sheet (cultures/races/languages) or, for an unmatched/"other"
// archetype, to the base sheet with no extra questions. Returns null for a collection with no
// sheet at all.
export function getEntitySheet(collection: string, archetype?: string | null): SheetTemplate | null {
  if (collection in BASE_SHEETS_WITH_ARCHETYPES) {
    return resolveSheet(
      BASE_SHEETS_WITH_ARCHETYPES[collection],
      EXTENSIONS_BY_COLLECTION[collection] ?? [],
      EXTRA_SECTIONS_BY_COLLECTION[collection] ?? [],
      archetype,
    )
  }
  return SHEET_TEMPLATES[collection] ?? null
}

// ─── Story plot outlines ─────────────────────────────────────────────────────

export type PlotTemplate = {
  id: string
  title: string
  summary: string
  credit?: string
  stages: { name: string; hint: string }[]
}

export const PLOT_TEMPLATES: PlotTemplate[] = [
  {
    id: 'three_act',
    title: 'Three acts',
    summary: 'Beginning, middle and end. The simplest skeleton.',
    stages: [
      { name: 'Beginning', hint: 'Who the protagonist is and what their life is like at the start.' },
      { name: 'Middle', hint: 'What they run into and how the stakes grow.' },
      { name: 'End', hint: 'How it resolves and who they are by the end.' },
    ],
  },
  {
    id: 'five_stage',
    title: 'Five stages',
    summary: 'Status quo, rising action, climax, falling action, final outcome.',
    stages: [
      { name: 'Status quo', hint: 'The normal life before anything changes.' },
      { name: 'Rising action', hint: 'The pressure builds and the complications stack up.' },
      { name: 'Climax', hint: 'The moment everything turns on.' },
      { name: 'Falling action', hint: 'The fallout from the climax.' },
      { name: 'Final outcome', hint: 'Where everyone and everything ends up.' },
    ],
  },
  {
    id: 'heros_journey',
    title: "Hero's Journey",
    summary: 'Twelve stages that follow the protagonist out into the unknown and back.',
    stages: [
      { name: 'Ordinary world', hint: 'The protagonist in their everyday life.' },
      { name: 'Call to adventure', hint: 'What shakes that life up.' },
      { name: 'Refusal of the call', hint: 'Their doubts, and why they would rather stay safe.' },
      { name: 'Meeting the mentor', hint: 'Who gives them advice for what is coming.' },
      { name: 'Crossing the threshold', hint: 'The point where they cannot simply go back.' },
      { name: 'Tests, allies, enemies', hint: 'The challenges they face and who they meet.' },
      { name: 'Approach the innermost cave', hint: 'Preparing for the real danger or inner conflict.' },
      { name: 'The ordeal', hint: 'The great test, internal, external or both.' },
      { name: 'Reward', hint: 'What they gain for facing it.' },
      { name: 'Road back', hint: 'The start of the return to everyday life.' },
      { name: 'Resurrection', hint: 'The greatest battle and most dangerous encounter.' },
      { name: 'Return with the elixir', hint: 'What they bring home, and how they are changed.' },
    ],
  },
  {
    id: 'character_driven',
    title: "Character Driven Hero's Journey",
    summary: 'Twelve stages that follow the protagonist’s flaw, change and choice.',
    credit: 'Structure by Allen Palmer, as described by The Novel Factory.',
    stages: [
      { name: 'Incomplete', hint: 'What the protagonist is missing at the start.' },
      { name: 'Unsettled', hint: 'The outside force that challenges them.' },
      { name: 'Resistant', hint: 'How they refuse to do the right thing.' },
      { name: 'Encouraged', hint: 'What pushes them in the right direction.' },
      { name: 'Committed', hint: 'The bridges they burn so there is no going back.' },
      { name: 'Disoriented', hint: 'The unfamiliar challenges they face.' },
      { name: 'Inauthentic', hint: 'Their flaw comes into view and they still avoid it.' },
      { name: 'Confronted', hint: 'The point they can no longer ignore the flaw.' },
      { name: 'Reborn', hint: 'How they show they have changed.' },
      { name: 'Desperate', hint: 'The complications that ruin everything.' },
      { name: 'Decisive', hint: 'The climax choice between what they want and what they need.' },
      { name: 'Complete', hint: 'The outcome, and why it is morally just.' },
    ],
  },
]

export const PLOT_TEMPLATE_KEY = 'plot.template'

export function plotTemplateById(id: string | null | undefined): PlotTemplate | null {
  return PLOT_TEMPLATES.find((t) => t.id === id) ?? null
}

export function plotStageKey(templateId: string, stageName: string): string {
  return `plot.${templateId}.${slug(stageName)}`
}

// The sections a template shows once it is chosen. Answers are keyed by template, so switching
// templates never throws away what was written under the other one.
export function plotSections(template: PlotTemplate): SheetSection[] {
  return [{
    id: template.id,
    title: template.title,
    groups: [{
      fields: template.stages.map((s) => ({
        key: plotStageKey(template.id, s.name),
        label: s.name,
        hint: s.hint,
        rows: 3,
      })),
    }],
  }]
}
