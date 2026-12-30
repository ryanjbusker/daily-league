import { AuthForm } from "@/components/auth-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { safeInternalNext } from "@/lib/connect/codes";
import { isGoogleOAuthConfigured } from "@/lib/auth/google";

export const instant = false;

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const callbackURL = safeInternalNext(next) ?? "/leagues";

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 py-10">
      <Card>
        <CardHeader>
          <CardTitle>Sign in</CardTitle>
          <CardDescription>
            Continue with Google (preferred) or use your email and password.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AuthForm
            mode="sign-in"
            googleEnabled={isGoogleOAuthConfigured()}
            callbackURL={callbackURL}
          />
        </CardContent>
      </Card>
    </main>
  );
}
