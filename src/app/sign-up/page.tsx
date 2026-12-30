import { AuthForm } from "@/components/auth-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isGoogleOAuthConfigured } from "@/lib/auth/google";

export default function SignUpPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 py-10">
      <Card>
        <CardHeader>
          <CardTitle>Sign up</CardTitle>
          <CardDescription>
            New accounts need a league invite code. The first owner can leave it blank.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AuthForm mode="sign-up" googleEnabled={isGoogleOAuthConfigured()} />
        </CardContent>
      </Card>
    </main>
  );
}
