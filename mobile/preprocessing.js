/**
 * Safari / in-app browser preprocessing for the Daily League share extension.
 * Enables NSExtensionActivationSupportsWebPageWithMaxCount and returns page
 * fields via InitialProps.preprocessingResults (url is NOT passed separately
 * when this file is configured — we must include it here).
 */
class ShareExtensionPreprocessor {
  run(args) {
    var selection = "";
    try {
      selection = String(
        (typeof window !== "undefined" &&
          window.getSelection &&
          window.getSelection().toString()) ||
          "",
      );
    } catch (e) {
      selection = "";
    }

    var bodyText = "";
    try {
      bodyText =
        (typeof document !== "undefined" &&
          document.body &&
          document.body.innerText) ||
        "";
    } catch (e) {
      bodyText = "";
    }

    var url = "";
    try {
      url =
        (typeof document !== "undefined" && document.URL) ||
        (typeof location !== "undefined" && location.href) ||
        "";
    } catch (e) {
      url = "";
    }

    var title = "";
    try {
      title =
        (typeof document !== "undefined" && document.title) || "";
    } catch (e) {
      title = "";
    }

    // Prefer an explicit selection; otherwise scoop a game share-looking snippet.
    var text = selection.trim();
    if (!text && bodyText) {
      var patterns = [
        /Fermi[\s\S]{0,280}?(?:\d+(?:\.\d+)?\s*×\s*score|fermi\.gg\/[^\s]*)/i,
        /Krillion[\s\S]{0,200}/i,
        /Noillirk[\s\S]{0,200}/i,
        /MapTap[\s\S]{0,200}/i,
      ];
      for (var i = 0; i < patterns.length; i++) {
        var match = bodyText.match(patterns[i]);
        if (match && match[0]) {
          text = match[0].trim();
          break;
        }
      }
    }

    args.completionFunction({
      title: title,
      url: url,
      selection: selection.trim(),
      text: text,
    });
  }
}

// Must be a global `var` instance for iOS share preprocessing.
var ExtensionPreprocessingJS = new ShareExtensionPreprocessor();
