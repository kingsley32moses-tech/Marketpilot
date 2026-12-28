/**
 * Build short recall prompts only when the page contains a complete, usable
 * explanation. Never turn headings, extraction fragments or malformed text
 * into a question just to fill the question panel.
 */
const clean = value => String(value || '')
  .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
  .replace(/\s+/g, ' ')
  .replace(/^[•●▪◦‣*-]+\s*/, '')
  .trim();

const sentenceParts = value => clean(value)
  .split(/(?<=[.!?])\s+(?=[A-Z0-9])/u)
  .map(clean)
  .filter(sentence => sentence.length >= 35 && sentence.split(/\s+/).length >= 7)
  .filter(sentence => !/^(?:chapter|unit|topic|introduction|contents|page)\b/i.test(sentence));

const validTerm = value => {
  const term = clean(value);
  return term.length >= 3 && term.length <= 48 &&
    !/^(?:this|that|it|they|he|she|there|here|what|something|the following)$/i.test(term) &&
    !/[?~,:;]$/.test(term) && !/^(?:people|effects|changes|things|events|period|region|community|information|process|method|result|results|conditions)$/i.test(term.replace(/^(?:the|a|an)\s+/i, '')) && term.split(/\s+/).length <= 6;
};

function questionFromSentence(sentence) {
  // Prefer a clear, answerable fact pattern rather than a vague "what is this?".
  let match = sentence.match(/^(.{2,42}?)\s+(signed|built|founded|created|introduced|established|formed|declared|passed|started|began|ended|abolished|discovered|invented)\s+(.{2,100})[.!?]?$/i);
  if (match) {
    const subject = clean(match[1]);
    const verb = match[2].toLowerCase();
    if (subject.length >= 3 && !/[?~,:;]$/.test(subject)) {
      const forms = {signed:'sign',built:'build',founded:'found',created:'create',introduced:'introduce',established:'establish',formed:'form',declared:'declare',passed:'pass',started:'start',began:'begin',ended:'end',abolished:'abolish',discovered:'discover',invented:'invent'};
      return `What did ${subject.charAt(0).toLowerCase()}${subject.slice(1)} ${forms[verb] || verb}?`;
    }
  }
  match = sentence.match(/^(.{2,48}?)\s+(?:is|are|was|were|means|refers to)\s+(.{12,130})[.!?]?$/i);
  if (match) {
    const term = clean(match[1]).replace(/^(?:the|a|an)\s+/i, '');
    if (validTerm(term)) return `What does the page explain about ${term}?`;
  }
  return null;
}

export function buildStudyQuestions(blocks = [], rawText = '') {
  const source = (blocks || [])
    .filter(block => block && (block.type === 'p' || block.type === 'li'))
    .map(block => clean(block.text))
    .filter(text => text.length >= 120 && !/^.{1,100}$/.test(text));
  const paragraphs = source.length ? source : clean(rawText)
    .split(/\n{1,}|(?<=[.!?])\s+(?=[A-Z0-9])/u)
    .map(clean)
    .filter(text => text.length >= 120);

  const prompts = [];
  for (const paragraph of paragraphs) {
    const sentences = sentenceParts(paragraph);
    if (sentences.length < 2) continue;

    const definition = paragraph.match(/(?:^|[.!?]\s+)([A-Z][\w -]{1,45}?)\s+(?:is|are|means|refers to)\s+([^.!?]{20,180})[.!?]/);
    if (definition && validTerm(definition[1])) {
      prompts.push(`What does the page explain about ${clean(definition[1]).replace(/^(?:the|a|an)\s+/i, '')}?`);
    } else {
      const process = sentences.find(sentence => /\b(first|next|then|finally|after that)\b/i.test(sentence));
      const cause = sentences.find(sentence => /\b(because|as a result|due to)\b/i.test(sentence));
      const factual = sentences.map(questionFromSentence).find(Boolean);
      if (process) prompts.push('What happens first in the process described on this page?');
      else if (cause) prompts.push('What reason does the page give for this?');
      else if (factual) prompts.push(factual);
      else continue;
    }
    if (prompts.length >= 2) break;
  }
  return [...new Set(prompts)].slice(0, 2);
}
