import { AuthForm } from "@/components/auth-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isGoogleOAuthConfigured } from "@/lib/auth/google";

export default function SignInPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 py-10">
      <Card>
        <CardHeader>
          <CardTitle>Sign in</CardTitle>
          <CardDescription>Use the email and password for your league account.</CardDescription>
        </CardHeader>
        <CardContent>
          <AuthForm mode="sign-in" googleEnabled={isGoogleOAuthConfigured()} />
        </CardContent>
      </Card>
    </main>
  );
}
