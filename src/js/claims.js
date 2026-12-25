// Stops a model's answer from saying that something is agreed or signed when it is not.
// Plain code compares each sentence with the checked signatures. A false sentence is taken
// out before the visitor sees it, and before the model can read it again.

const DONE = "agreed|signed|confirmed|accepted|approved|closed|completed?|finali[sz]ed|final|settled|sealed|booked|arranged|official|locked in|in place|done";
const SAID = "agreed|signed|confirmed|accepted|approved|said yes|says yes|committed|signed up|signed off";
const LITTLE = "(?:\\s+(?:is|are|was|has|have|had|been|now|all|both|just|already|also|fully|officially|successfully|then|each|today|been))*";

// The whole loop is a deal.
const WHOLE = [
  new RegExp(`\\b(?:swap|swaps|loop|circle|exchange|trade|letter|agreement|deal|everything|it|this|that|signatures?)\\b(?:'s)?${LITTLE}\\s+(?:${DONE})\\b`, "i"),
  new RegExp(`\\b(?:everyone|everybody|all(?:\\s+of\\s+(?:them|you))?(?:\\s+(?:\\w+))?(?:\\s+(?:people|parties|participants|friends))?|both(?:\\s+\\w+)?|they|the others)${LITTLE}\\s+(?:(?:${SAID}|on board)\\b|in(?=\\W*$))`, "i"),
  /\b(?:all set|good to go|it'?s a deal|deal (?:done|closed|sealed)|you have a deal|we have a deal|consider it done)\b/i,
  /^\W*(?:agreed|confirmed|deal|all signed|all done)\W*$/i,
];
// This page's own person has signed.
const OWN = [
  new RegExp(`\\b(?:i|we|you)(?:'ve|\\s+have)?${LITTLE}\\s+(?:${SAID})\\b`, "i"),
  /^\W*signed\b/i,
  new RegExp(`\\byour\\s+(?:yes|signature|answer)${LITTLE}\\s+(?:signed|recorded|confirmed|added|in|saved|registered)\\b`, "i"),
];
// Words that turn a clause into something else than a claim.
const DENIED = /\b(?:not|never|nobody|nothing|none|neither|no one|no|cannot|without|unsigned|will|would|can|could|may|might|must|should|shall|needs?|to be|whether|yet to|has to|have to|waiting|only (?:when|if|after|once))\b|n't\b|n’t\b|\?/i;
const CONDITION = /\b(?:if|once|when|until|unless|as soon as|before|after everyone|after everybody|after all)\b/i;

const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Is this one sentence a claim that the signatures do not support? */
export function isFalseClaim(sentence, { state, yes = [], owner = "", names = [] }) {
  if (state === "closed") return false;
  const text = sentence.replace(/[*_`#>]/g, "").replace(/’/g, "'");
  if (CONDITION.test(text) || /\?\s*$/.test(text)) return false;
  return text.split(/[,;:()–—]|\s(?:but|so|because|although)\s/i).some(clause => {
    if (DENIED.test(clause)) return false;
    if (WHOLE.some(pattern => pattern.test(clause))) return true;
    if (!yes.includes(owner) && OWN.some(pattern => pattern.test(clause))) return true;
    const said = names.filter(name => new RegExp(`\\b${escape(name)}\\b(?:\\s*(?:and|&)\\s*\\w+)*${LITTLE}\\s+(?:(?:${SAID}|on board)\\b|in(?=\\W*$))`, "i").test(clause));
    return said.some(name => !yes.includes(name));
  });
}

/** Take false claims out of an answer. Returns the text to show and what was removed. */
export function honest(text, truth) {
  const removed = [];
  const lines = String(text ?? "").split("\n").map(line => {
    const parts = line.split(/(?<=[.!?…])(\s+)/);
    const kept = parts.filter(part => {
      if (!part.trim() || !isFalseClaim(part, truth)) return true;
      removed.push(part.trim());
      return false;
    });
    return kept.length === parts.length ? line : kept.join("").trim();
  });
  return { removed, text: lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() };
}
