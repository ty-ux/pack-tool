import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

const source = await readFile(new URL('../src/utils/clipboard.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const { copyText } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
)

function mockClipboard(writeText) {
  Object.defineProperty(globalThis, 'navigator', {
    value: writeText ? { clipboard: { writeText } } : {},
    configurable: true,
  })
}

function mockDocument(execResult, log) {
  const area = {
    style: {},
    setAttribute() {},
    select() { log.push('select') },
    setSelectionRange() {},
    remove() { log.push('remove') },
  }
  Object.defineProperty(globalThis, 'document', {
    value: {
      activeElement: null,
      createElement() { return area },
      body: { appendChild() { log.push('append') } },
      execCommand(command) { log.push(command); return execResult },
    },
    configurable: true,
  })
}

test('uses the Clipboard API when it is available', async () => {
  let copied = ''
  mockClipboard(async (text) => { copied = text })
  mockDocument(true, [])
  await copyText('build log')
  assert.equal(copied, 'build log')
})

test('falls back to execCommand when the Clipboard API is blocked', async () => {
  const log = []
  mockClipboard(async () => { throw new Error('NotAllowedError') })
  mockDocument(true, log)
  await copyText('build log')
  assert.deepEqual(log, ['append', 'select', 'copy', 'remove'])
})

test('falls back to execCommand when the Clipboard API is missing', async () => {
  const log = []
  mockClipboard(null)
  mockDocument(true, log)
  await copyText('build log')
  assert.deepEqual(log, ['append', 'select', 'copy', 'remove'])
})

test('rejects when both clipboard paths fail', async () => {
  mockClipboard(async () => { throw new Error('NotAllowedError') })
  mockDocument(false, [])
  await assert.rejects(copyText('build log'), /复制失败/)
})
