# Blok Translate

Select text on any web page in Safari and the translation appears next to it. The translation runs on your Mac with Apple Translation, so there is no account, API key or quota.

![Two selected English paragraphs with their Indonesian translation in a panel](docs/screenshot.png)

The default target language is Indonesian. Text that is already Indonesian is translated to English. You can change both languages. The interface of the extension is in Indonesian.

## Requirements

- macOS 26 or later
- [Xcode](https://apps.apple.com/app/xcode/id497799835) that supports your macOS version
- An Apple Account. A free one is enough.

There is no ready-made download. You build the app yourself, one time, with the steps below.

## Install

### 1. Download the code

```sh
git clone https://github.com/syeraalfrdzi/safari-translate.git
cd safari-translate
```

### 2. Download the languages

1. Open System Settings > General > Language & Region.
2. Click **Translation Languages** at the bottom.
3. Download **Indonesian**, **English** and any other language you want to translate.

### 3. Add your Apple Account to Xcode

1. Open Xcode > Settings > **Apple Accounts** and sign in.
2. Open your team (a free account shows "Personal Team") and click **Manage Certificates…**
3. If the list has no Apple Development certificate, click **+** and choose **Apple Development**.

### 4. Build the app

1. Open the project:

   ```sh
   open "app/Blok Translate.xcodeproj"
   ```

2. Click the blue **Blok Translate** project at the top of the left sidebar, then open the **Signing & Capabilities** tab.
3. Under Targets, select **Blok Translate** and choose your **Team**.
4. Select **Blok Translate Extension** and choose the same **Team**.
5. Press **Run** (▶). A small window of the app opens when the build is done.

If macOS asks for your password for `codesign`, enter it and click **Always Allow**.

### 5. Turn on the extension in Safari

1. Quit Safari with Cmd+Q and open it again.
2. Open Safari > Settings > **Extensions** and tick **Blok Translate**.
3. On the same page, allow it on the websites you want, or on every website.
4. Reload the pages that were already open.

### 6. Try it

Select an English sentence on a web page. The Indonesian translation appears next to it.

## Use

| What you want | What to do |
|---|---|
| Translate text | Select it with the mouse |
| Translate text in an editable field, or more than 1,000 characters | Select it, then click the **ID** button |
| Translate with the keyboard | Select the text and press Option+Shift+T |
| Copy the translation | Click **Salin** |
| Replace the text in an editable field | Click **Ganti teks** |
| Close the panel | Press Esc or click outside it |
| Change the languages, or turn off automatic translation | Click the extension's button in the toolbar |

One translation takes at most 4,000 characters. Long text takes a while: about 270 characters per second in a test. Bold text, links and images are not kept, but paragraphs are.

## Troubleshooting

**Blok Translate is not in Safari's list of extensions.** Open the app once, then quit and reopen Safari. If you built it without a Team, see [Build without an Apple Account](#build-without-an-apple-account).

**Nothing happens when I select text.** Reload the page and check that the extension is allowed on that website. It does not work in text that a site draws as an image or canvas, such as Google Docs.

**"Bahasa untuk … belum diunduh".** The language is not on your Mac yet. Do [step 2](#2-download-the-languages) for that language.

**"Bahasa teks ini tidak dikenali".** The language could not be detected. Select a longer piece of text.

**Xcode says the bundle identifier is not available.** Change it in Signing & Capabilities for both targets, for example to `com.example.blok-translate` and `com.example.blok-translate.Extension`. The second must be the first plus `.Extension`. Also change `extensionBundleIdentifier` in `app/Blok Translate/ViewController.swift`.

**The extension disappeared.** Safari runs it from the built app, so it is gone when the build folder is deleted. Press **Run** in Xcode again. Do the same when your certificate has expired.

## Build from the terminal

This does not change the project file. Replace `YOUR_TEAM_ID` with the 10-character "Organizational Unit" of your Apple Development certificate, which Keychain Access shows.

```sh
xcodebuild -project "app/Blok Translate.xcodeproj" -scheme "Blok Translate" \
  -configuration Release -derivedDataPath build -allowProvisioningUpdates \
  DEVELOPMENT_TEAM=YOUR_TEAM_ID build
open "build/Build/Products/Release/Blok Translate.app"
```

Then continue with [step 5](#5-turn-on-the-extension-in-safari).

### Build without an Apple Account

1. Build and open the app:

   ```sh
   xcodebuild -project "app/Blok Translate.xcodeproj" -scheme "Blok Translate" \
     -configuration Release -derivedDataPath build CODE_SIGN_IDENTITY=- build
   open "build/Build/Products/Release/Blok Translate.app"
   ```

2. In Safari > Settings > Advanced, tick **Show features for web developers**.
3. In the **Developer** tab, tick **Allow unsigned extensions**. You have to do this again every time you reopen Safari.
4. Continue with [step 5](#5-turn-on-the-extension-in-safari), but do not quit Safari.

## Development

- `extension/`: the web extension (content script, background script, settings page).
- `app/`: the Xcode project. Safari needs an app around the extension, and only native code can call Apple Translation. That part is in `app/Blok Translate Extension/Translator.swift`.

After a change, press **Run** and reload the web page. Loading `extension/` as a temporary extension does not work, because it has no app to translate with.

When you choose a Team, Xcode writes your Team ID into `project.xcproj`. Do not commit that line.

## License

[MIT](LICENSE)
