import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseDiary } from '../src/lib/diary.ts'

test('a new diary is empty; authored text and page order survive storage', () => {
  assert.deepEqual(parseDiary(null), { pages: [] })
  const pages = [{ id:'b', title:'Hari ini', body:'Baris satu\n\nBaris dua <script>alert(1)</script>' }, { id:'a', title:'', body:'' }]
  assert.deepEqual(parseDiary({ pages }).pages, pages)
})
test('reject malformed or oversized stored pages instead of rendering corrupt content', () => {
  for(const value of [{}, {pages:'text'}, {pages:[null]}, {pages:[{id:'a',title:{},body:''}]},
    {pages:[{id:'a',title:'',body:''},{id:'a',title:'',body:''}]},
    {pages:[{id:'a',title:'',body:'x'.repeat(12001)}]}]) {
    assert.throws(() => parseDiary(value))
  }
})
