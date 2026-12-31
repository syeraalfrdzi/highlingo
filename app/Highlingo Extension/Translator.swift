import Foundation
import NaturalLanguage
import Translation

struct TranslationResult {
    let text: String
    let source: String
    let target: String
}

enum TranslatorError: LocalizedError {
    case unknownLanguage
    case unsupported(source: String, target: String)
    case notInstalled(source: String, target: String)

    var errorDescription: String? {
        switch self {
        case .unknownLanguage:
            "The language of this text was not recognized. Try selecting a longer piece of text."
        case let .unsupported(source, target):
            "Apple Translation does not support \(Self.name(source)) to \(Self.name(target))."
        case let .notInstalled(source, target):
            "The languages for \(Self.name(source)) to \(Self.name(target)) are not downloaded yet. Open System Settings > General > Language & Region > Translation Languages."
        }
    }

    private static func name(_ code: String) -> String {
        Locale(identifier: "en").localizedString(forIdentifier: code) ?? code
    }
}

enum Translator {
    /// Translates `text` to `target`. Text that is already in `target`
    /// is translated to `second` instead, when `second` is given.
    static func translate(_ text: String, target: String, second: String?, pageLanguage: String?) async throws -> TranslationResult {
        let availability = LanguageAvailability()
        let supported = Set(await availability.supportedLanguages.compactMap { $0.languageCode?.identifier })
        guard let source = detectLanguage(of: text, supported: supported, pageLanguage: pageLanguage) else {
            throw TranslatorError.unknownLanguage
        }

        var target = target
        if baseCode(target) == source, let second, baseCode(second) != source {
            target = second
        }
        if baseCode(target) == source {
            return TranslationResult(text: text, source: source, target: target)
        }

        let from = Locale.Language(identifier: source)
        let to = Locale.Language(identifier: target)
        switch await availability.status(from: from, to: to) {
        case .installed:
            break
        case .supported:
            throw TranslatorError.notInstalled(source: source, target: target)
        case .unsupported:
            throw TranslatorError.unsupported(source: source, target: target)
        @unknown default:
            throw TranslatorError.unsupported(source: source, target: target)
        }

        let session = TranslationSession(installedSource: from, target: to)
        let response = try await session.translate(text)
        return TranslationResult(text: response.targetText, source: source, target: target)
    }

    static func detectLanguage(of text: String, supported: Set<String>, pageLanguage: String?) -> String? {
        let recognizer = NLLanguageRecognizer()
        // These hints matter for short text, such as a single word.
        var hints: [NLLanguage: Double] = [.english: 0.4, .indonesian: 0.3]
        if let page = pageLanguage.map(baseCode), supported.contains(page) {
            hints[NLLanguage(page), default: 0] += 0.5
        }
        recognizer.languageHints = hints
        recognizer.processString(text)
        return recognizer.languageHypotheses(withMaximum: 5)
            .sorted { $0.value > $1.value }
            .map { baseCode($0.key.rawValue) }
            .first(where: supported.contains)
    }

    static func baseCode(_ code: String) -> String {
        Locale.Language(identifier: code).languageCode?.identifier ?? code
    }
}
