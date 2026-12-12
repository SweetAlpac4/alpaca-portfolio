/// <reference lib="es2022.intl" />
import type { DiaryPage } from '../lib/diary'

const graphemes = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  : null

export type DiaryLeaf = Pick<DiaryPage, 'title' | 'body'>

export function paginateDiary(pages: DiaryPage[], writing: HTMLDivElement): DiaryLeaf[] {
  const heading = writing.querySelector('h2')!
  const paragraph = writing.querySelector('p')!
  const height = writing.clientHeight
  const result: DiaryLeaf[] = []

  for (const page of pages) {
    heading.hidden = !page.title
    heading.textContent = page.title
    paragraph.textContent = page.body
    if (!page.body || writing.scrollHeight <= height) {
      result.push(page)
      continue
    }

    const offsets = graphemes
      ? Array.from(graphemes.segment(page.body), ({ index }) => index)
      : Array.from(page.body.matchAll(/./gsu), ({ index }) => index)
    offsets.push(page.body.length)
    let start = 0
    while (start < offsets.length - 1) {
      let low = start
      let high = offsets.length - 1
      while (low < high) {
        const middle = Math.ceil((low + high) / 2)
        paragraph.textContent = page.body.slice(offsets[start], offsets[middle])
        if (writing.scrollHeight <= height) low = middle
        else high = middle - 1
      }

      let end = low
      if (end < offsets.length - 1 && !/\s/u.test(page.body.slice(offsets[end], offsets[end + 1]))) {
        // Prefer a nearby word break. Long unbroken text can split at a grapheme.
        const earliestBreak = start + Math.ceil((end - start) * 0.9)
        for (let boundary = end; boundary >= earliestBreak && boundary > start; boundary--) {
          if (/\s/u.test(page.body.slice(offsets[boundary - 1], offsets[boundary]))) {
            end = boundary
            break
          }
        }
      }

      const title = heading.textContent ?? ''
      // A title may take the entire first page on a short screen.
      if (end === start && !title) end = start + 1
      result.push({ title, body: page.body.slice(offsets[start], offsets[end]) })
      start = end
      heading.hidden = true
      heading.textContent = ''
    }
  }

  paragraph.textContent = ''
  heading.textContent = ''
  heading.hidden = true
  return result
}
