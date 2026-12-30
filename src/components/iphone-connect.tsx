export function IphoneConnect() {
  return (
    <div className="flex flex-col gap-4">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        <li>Install Daily League from TestFlight.</li>
        <li>Open the app and tap Sign in with Google.</li>
        <li>
          Finish Google sign-in in the browser sheet — you’ll return to the app
          connected (same account as the website).
        </li>
      </ol>
      <p className="text-xs text-muted-foreground">
        No token pasting required. The app stores a personal credential in the
        iOS Keychain / App Group so the Share Extension keeps working. Existing
        tokens continue to work if you already connected that way.
      </p>
    </div>
  );
}
