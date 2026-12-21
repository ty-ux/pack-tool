// Denies every browser permission except clipboard writes from the app's own page,
// which navigator.clipboard.writeText needs (Electron maps it to clipboard-sanitized-write).
function installPermissions(webSession, contents, origin) {
  const isOwnClipboardWrite = (requestingContents, permission, url) => {
    if (requestingContents !== contents || permission !== 'clipboard-sanitized-write') return false
    try { return new URL(url).origin === origin } catch { return false }
  }
  webSession.setPermissionCheckHandler((requestingContents, permission, requestingOrigin) =>
    isOwnClipboardWrite(requestingContents, permission, requestingOrigin))
  webSession.setPermissionRequestHandler((requestingContents, permission, callback, details) =>
    callback(isOwnClipboardWrite(requestingContents, permission, details.requestingUrl)))
}

module.exports = { installPermissions }
