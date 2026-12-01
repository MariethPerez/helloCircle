// Plain-language explanations for the "What does this mean?" links on the
// club detail page (Req 5.4). Short, everyday words, for people reading
// English as a second language. General information only: the app never
// gives immigration advice (docs/prd.md, section 7).
export interface Term {
  id: string;
  title: string; // shown in the link: "What does this mean? – Protected Person"
  match: RegExp; // finds the term in a club's who-can-join wording
  plain: string; // two short sentences
}

export const DISCLAIMER = "This is general information, not immigration advice.";

export const TERMS: Term[] = [
  {
    id: "permanent-resident",
    title: "Permanent Resident (PR)",
    match: /\bpermanent residents?\b|\bPRs?\b/i,
    plain:
      "A permanent resident has the right to live in Canada for the long term, but is not a Canadian citizen. They usually have a PR card or a Confirmation of Permanent Residence.",
  },
  {
    id: "convention-refugee",
    title: "Convention Refugee",
    match: /\bconvention(al)? refugees?\b/i,
    plain:
      "A Convention refugee is a person Canada has recognized as a refugee under the United Nations Refugee Convention. They had to leave their country because of a serious risk of persecution.",
  },
  {
    id: "protected-person",
    title: "Protected Person",
    match: /\bprotected persons?\b/i,
    plain:
      "A protected person is someone the Canadian government has decided to protect, for example after a successful refugee claim. Convention refugees are one kind of protected person.",
  },
  {
    id: "refugee-claimant",
    title: "Refugee Claimant",
    match: /\brefugee claimants?\b/i,
    plain:
      "A refugee claimant is a person who has asked Canada for refugee protection and is still waiting for a decision. Some programs welcome claimants, and others are only for people who already have a decision or PR status.",
  },
  {
    id: "ircc-eligible",
    title: "IRCC eligible",
    match: /\bIRCC\b/i,
    plain:
      "IRCC is Immigration, Refugees and Citizenship Canada, the government department that pays for many free settlement and English programs. \"IRCC eligible\" usually means permanent residents and protected persons, such as Convention refugees.",
  },
  {
    id: "clb",
    title: "CLB (Canadian Language Benchmarks)",
    match: /\bCLB\b/i,
    plain:
      "CLB stands for Canadian Language Benchmarks, the national scale for English skills, from level 1 (beginner) to level 12 (advanced). Programs use it to place you in a group at the right level.",
  },
  {
    id: "linc",
    title: "LINC",
    match: /\bLINC\b/i,
    plain:
      "LINC stands for Language Instruction for Newcomers to Canada: free English classes for eligible newcomers, paid for by IRCC. A conversation club is an extra place to practice while you wait for, or take, LINC classes.",
  },
  {
    id: "live-in-caregiver",
    title: "Live-in Caregiver",
    match: /\blive-in caregivers?\b/i,
    plain:
      "A live-in caregiver is a person who came to Canada through a caregiver program to look after children, older people or people with disabilities in a private home. Some programs accept them together with permanent residents.",
  },
  {
    id: "swis",
    title: "SWIS (Settlement Workers in Schools)",
    match: /\bSWIS\b/i,
    plain:
      "SWIS stands for Settlement Workers in Schools: settlement workers based in schools who help newcomer students and their families. A program offered \"through SWIS\" is run with these workers.",
  },
];

/** The terms that appear in a piece of text, in the order of TERMS, each once. */
export function termsIn(text: string): Term[] {
  return TERMS.filter((term) => term.match.test(text));
}
