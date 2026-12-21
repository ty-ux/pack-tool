const assert = require('node:assert/strict')
const test = require('node:test')
const { installPermissions } = require('./permissions.cjs')

function install() {
  const contents = {}
  const origin = 'http://127.0.0.1:8765'
  let check
  let request
  installPermissions({
    setPermissionCheckHandler(handler) { check = handler },
    setPermissionRequestHandler(handler) { request = handler },
  }, contents, origin)
  return { contents, origin, check, request }
}

test('allows clipboard writes from the PackTool page', () => {
  const { contents, origin, check, request } = install()
  assert.equal(check(contents, 'clipboard-sanitized-write', origin), true)
  let granted
  request(contents, 'clipboard-sanitized-write', (value) => { granted = value }, { requestingUrl: origin + '/logs' })
  assert.equal(granted, true)
})

test('denies other permissions', () => {
  const { contents, origin, check, request } = install()
  for (const permission of ['clipboard-read', 'media', 'notifications', 'fullscreen']) {
    assert.equal(check(contents, permission, origin), false)
    let granted
    request(contents, permission, (value) => { granted = value }, { requestingUrl: origin + '/' })
    assert.equal(granted, false)
  }
})

test('denies clipboard writes from other windows and origins', () => {
  const { contents, origin, check, request } = install()
  const otherContents = {}
  assert.equal(check(otherContents, 'clipboard-sanitized-write', origin), false)
  assert.equal(check(contents, 'clipboard-sanitized-write', 'http://127.0.0.1:9999'), false)
  assert.equal(check(contents, 'clipboard-sanitized-write', 'https://example.com'), false)
  assert.equal(check(contents, 'clipboard-sanitized-write', 'not a url'), false)
  let granted
  request(otherContents, 'clipboard-sanitized-write', (value) => { granted = value }, { requestingUrl: origin + '/' })
  assert.equal(granted, false)
  request(contents, 'clipboard-sanitized-write', (value) => { granted = value }, { requestingUrl: 'https://example.com/' })
  assert.equal(granted, false)
})
