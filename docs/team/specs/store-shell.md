# What the store app's shell gives the web app

`storeApp()` (`public/js/core/store-app.js`) says which store app this is. What only native code can do comes through one
object, put on the page before its own scripts run and read by `shellHas(name)`. Every member may be missing; the app then
does without it. A browser never reads it.

```js
window.OverhumanShell = {
  // iOS. Apple's own sheet (ASAuthorizationAppleIDProvider), scopes .fullName and .email; request.nonce = nonce, as given.
  // Rejects with {code:'canceled'} when the person closes the sheet, with anything else when it failed.
  appleSignIn({nonce}) → Promise<{identityToken, authorizationCode, givenName, familyName}>,   // strings, UTF-8

  // iOS. Apple's downloaded logo file for buttons with text (developer.apple.com/design/resources, "Sign in with Apple
  // Logo"), uncropped, as data: addresses. The web app draws the button around it and never the mark itself.
  appleLogo: {black, white},
};
```

- Without `appleSignIn`, `appleLogo` or the server's secrets, the App Store app shows the code by email alone, no Google.
- Google's page refuses to open inside a web view: `/api/auth/google/start` has to open in the system's sign-in window
  (ASWebAuthenticationSession, Custom Tabs) and `/?signin=…` come back into the app.
- When iOS reports that the Apple credential was revoked nothing has to be done: Apple tells the server, the session
  ends, and the app shows the sign-in screen at its next request.
