// Rules for predictive inline word completion (Phase 12, P1/P6). Run with: npx tsx scripts/test-predict-index.ts
import { buildPredictIndex, foldInWord, predictCompletion, predictNextWord } from '../lib/studio/predict-index'

let failed = 0
function check(name: string, ok: boolean, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  ' + detail}`)
  if (!ok) failed++
}

// ─── predictCompletion: basic matching ────────────────────────────────────────

{
  const index = buildPredictIndex(['Sero awoke to the loudest noise. The loudest crash came next.'])
  const p = predictCompletion(index, 'lou', null)
  check('completes a word seen more than once', p?.word === 'loudest', JSON.stringify(p))
  check('the completion is only the remaining letters', p?.completion === 'dest', JSON.stringify(p))
}

{
  const index = buildPredictIndex(['the loudest noise'])
  check('a prefix under 3 characters never completes', predictCompletion(index, 'lo', null) === null)
}

{
  const index = buildPredictIndex(['a singular event happened once only'])
  check('a word seen only once is too weak a signal to offer', predictCompletion(index, 'sin', null) === null)
}

{
  const index = buildPredictIndex(['nothing matches this prefix at all'])
  check('no matching candidate returns null', predictCompletion(index, 'zzz', null) === null)
}

{
  const index = buildPredictIndex(['Sero said sero again and sero once more'])
  check('typing the whole known word with nothing left to complete returns null', predictCompletion(index, 'sero', null) === null)
}

// ─── predictCompletion: bigram context ────────────────────────────────────────

{
  // "loudest" and "lounge" both repeat, but only "loudest" follows "the" in this corpus.
  const index = buildPredictIndex([
    'the loudest noise. the loudest crash. a lounge chair. another lounge chair. a third lounge visit.',
  ])
  const withContext = predictCompletion(index, 'lou', 'the')
  check('a previous word tips the ranking toward the phrase actually seen after it', withContext?.word === 'loudest', JSON.stringify(withContext))
}

// ─── predictCompletion: entity boost ──────────────────────────────────────────

{
  // "sermon" and "Sero" are tied on raw frequency; the entity name should win the tie.
  const index = buildPredictIndex(
    ['Sero walked. Sero spoke. a sermon began. another sermon followed.'],
    ['Sero'],
  )
  const p = predictCompletion(index, 'ser', null)
  check('a known entity name wins a tie over an equally frequent plain word', p?.word === 'Sero', JSON.stringify(p))
  check('the prediction is flagged as a known entity', p?.isEntity === true, JSON.stringify(p))
}

// ─── predictCompletion: tie-break rules ───────────────────────────────────────

{
  // "cart" and "cards" both continue "car" with equal counts (2 each) and no bigram/entity signal.
  const index = buildPredictIndex(['a cart rolled. a cart stopped. two cards fell. two cards landed.'])
  const p = predictCompletion(index, 'car', null)
  check('equal scores break toward the shorter completion', p?.word === 'cart', JSON.stringify(p))
}

{
  // "barn" and "bard" tie on every signal; "bard" sorts first alphabetically.
  const index = buildPredictIndex(['a barn stood. a barn fell. a bard sang. a bard played.'])
  const p = predictCompletion(index, 'bar', null)
  check('a remaining tie breaks alphabetically', p?.word === 'bard', JSON.stringify(p))
}

// ─── buildPredictIndex: display casing ────────────────────────────────────────

{
  const index = buildPredictIndex(['Sero spoke. sero again. Sero once more.'])
  const p = predictCompletion(index, 'ser', null)
  check('the most common original casing is kept for display', p?.word === 'Sero', JSON.stringify(p))
}

// ─── foldInWord: in-session learning ──────────────────────────────────────────

{
  const index = buildPredictIndex(['an empty corpus with no relevant words'])
  check('a brand new word is not yet predictable after one sighting', predictCompletion(index, 'gan', null) === null)
  foldInWord(index, null, 'gangly')
  check('still not predictable after only one fold-in', predictCompletion(index, 'gan', null) === null)
  foldInWord(index, null, 'gangly')
  const p = predictCompletion(index, 'gan', null)
  check('predictable once folded in twice', p?.word === 'gangly', JSON.stringify(p))
}

{
  const index = buildPredictIndex(['an empty corpus'])
  foldInWord(index, 'the', 'quokka')
  foldInWord(index, 'the', 'quokka')
  foldInWord(index, null, 'quoll')
  foldInWord(index, null, 'quoll')
  const withContext = predictCompletion(index, 'quo', 'the')
  check('a fold-in bigram still tips the ranking', withContext?.word === 'quokka', JSON.stringify(withContext))
}

// ─── predictNextWord: whole-word prediction on a word boundary (Phase 12, P6) ─

{
  const index = buildPredictIndex(['the loudest noise. the loudest crash. a quiet pause.'])
  const p = predictNextWord(index, 'the')
  check('predicts the whole next word from the bigram that actually follows it', p?.word === 'loudest', JSON.stringify(p))
  check('the completion is the whole word, nothing already typed', p?.completion === 'loudest', JSON.stringify(p))
}

{
  const index = buildPredictIndex(['Sero walked away. Sero walked home.'])
  check('a bigram pair seen only once is too weak a signal to offer', predictNextWord(index, 'walked') === null)
}

{
  const index = buildPredictIndex(['nothing here follows this word'])
  check('a previous word never seen returns null', predictNextWord(index, 'unseen') === null)
}

{
  // "fell" is twice as likely to be followed by "silent" as by "still" in this corpus.
  const index = buildPredictIndex(['it fell silent. it fell silent. it fell still.'])
  const p = predictNextWord(index, 'fell')
  check('the most frequent successor wins', p?.word === 'silent', JSON.stringify(p))
}

{
  const index = buildPredictIndex(['she said Sero. she said sero.'], ['Sero'])
  const p = predictNextWord(index, 'said')
  check('a predicted next word keeps its known display casing', p?.word === 'Sero', JSON.stringify(p))
  check('a known entity name is flagged', p?.isEntity === true, JSON.stringify(p))
}

console.log(failed === 0 ? '\nAll checks passed.' : `\n${failed} check(s) failed.`)
process.exit(failed === 0 ? 0 : 1)
