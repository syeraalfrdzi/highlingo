import Foundation
import SafariServices
import os.log

/// Receives messages from `background.js` and replies with the translation.
class SafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {
    func beginRequest(with context: NSExtensionContext) {
        let request = context.inputItems.first as? NSExtensionItem
        let message = request?.userInfo?[SFExtensionMessageKey] as? [String: Any]

        Task {
            let response = NSExtensionItem()
            response.userInfo = [SFExtensionMessageKey: await Self.reply(to: message ?? [:])]
            context.completeRequest(returningItems: [response], completionHandler: nil)
        }
    }

    private static func reply(to message: [String: Any]) async -> [String: Any] {
        guard let text = message["text"] as? String, let target = message["target"] as? String else {
            return ["error": "The translation request is incomplete."]
        }
        do {
            let result = try await Translator.translate(
                text,
                target: target,
                second: message["second"] as? String,
                pageLanguage: message["pageLanguage"] as? String
            )
            return ["text": result.text, "source": result.source, "target": result.target]
        } catch let error as TranslatorError {
            return ["error": error.localizedDescription]
        } catch {
            // The text itself is deliberately kept out of the log.
            os_log(.error, "Translation failed: %{public}@", String(describing: error))
            return ["error": "Apple Translation could not translate this text. Try again."]
        }
    }
}
