# Blok Translate

A Safari web extension for macOS 26 or later that translates selected text on the Mac with Apple Translation. No account, API key or quota. The default target language is Indonesian; text that is already Indonesian goes to a second language (English by default).

## Layout

- `extension/`: the web extension (content script, background script, settings page).
- `app/`: the Xcode project. Safari needs an app around the extension, and only native code can call Apple Translation (`Translator.swift`).

## Install

1. In Xcode > Settings > Accounts, add your Apple ID (a free one is enough).
2. Open `app/Blok Translate.xcodeproj`. For both targets, choose your Team under Signing & Capabilities. Xcode writes the Team ID into the project file; do not commit that line.
3. Press Run, then enable "Blok Translate" in Safari > Settings > Extensions and allow it on the websites you want.

Or build it signed from the terminal, which leaves the project file unchanged:

```sh
xcodebuild -project "app/Blok Translate.xcodeproj" -scheme "Blok Translate" \
  -configuration Release -derivedDataPath build -allowProvisioningUpdates \
  DEVELOPMENT_TEAM=YOUR_TEAM_ID build
open "build/Build/Products/Release/Blok Translate.app"
```

Without a Team, build it unsigned and turn on "Allow unsigned extensions" in Safari > Settings > Developer after every Safari restart:

```sh
xcodebuild -project "app/Blok Translate.xcodeproj" -scheme "Blok Translate" \
  -configuration Release -derivedDataPath build CODE_SIGN_IDENTITY=- build
open "build/Build/Products/Release/Blok Translate.app"
```

Loading `extension/` as a temporary extension does not work, because it has no app to translate with.

## Use

- Select text: the translation appears by itself. In editable fields and for more than 1,000 characters, click the "ID" button first. Option+Shift+T works everywhere.
- One translation takes at most 4,000 characters. Apple Translation handled about 270 characters per second in a test.
- The settings page (toolbar button) changes the languages and can switch to "button first" or "shortcut only".
- Download more languages in System Settings > General > Language & Region > Translation Languages.

## License

[MIT](LICENSE)
