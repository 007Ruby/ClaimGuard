import { useNavigate, useSearchParams } from "react-router-dom";
import { devSignInEnabled, useDevSignIn } from "../auth/session";
import { PRODUCT_NAME } from "../brand";

const ERRORS: Record<string, string> = {
  personal_account: "Use your work Microsoft account. Personal accounts such as outlook.com can't sign in.",
  account_disabled: "This account has been disabled. Ask your company administrator to restore it.",
  sign_in_failed: "Microsoft sign-in didn't finish. Try again.",
};

function DevSignIn() {
  const navigate = useNavigate();
  const signIn = useDevSignIn();
  const start = (persona: "admin" | "colleague") => signIn.mutate(persona, { onSuccess: () => navigate("/") });
  return (
    <div className="row">
      <button type="button" className="btn" onClick={() => start("admin")}>Test as Dev Admin</button>
      <button type="button" className="btn" onClick={() => start("colleague")}>Test as Dev Colleague</button>
      {signIn.isError && <p className="notice" role="alert">Development sign-in is off. Set DJANGO_DEV_SIGN_IN=true in backend/.env.</p>}
    </div>
  );
}

export function SignInPage() {
  const [params] = useSearchParams();
  const code = params.get("error");
  return (
    <main className="signin">
      <div className="signin-card">
        <h1>{PRODUCT_NAME}</h1>
        <p className="quiet">Sign in with the Microsoft work account you use for project email.</p>
        {code && <p className="notice" role="alert">{ERRORS[code] ?? ERRORS.sign_in_failed}</p>}
        <a className="btn btn-primary" style={{ textAlign: "center" }} href="/api/auth/microsoft/login/">
          Sign in with Microsoft
        </a>
        {devSignInEnabled() && <DevSignIn />}
      </div>
    </main>
  );
}
