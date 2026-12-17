import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSignIn } from "../auth/session";
import { PRODUCT_NAME } from "../brand";
import { LoadingButton } from "../app/LoadingButton";

export function SignInPage() {
  const navigate = useNavigate();
  const signIn = useSignIn();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  return (
    <main className="signin">
      <form
        className="signin-card"
        onSubmit={(event) => {
          event.preventDefault();
          signIn.mutate({ username, password }, { onSuccess: () => navigate("/") });
        }}
      >
        <h1>{PRODUCT_NAME}</h1>
        <label className="field">
          Username
          <input autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} />
        </label>
        <label className="field">
          Password
          <input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        {signIn.isError && <p className="notice" role="alert">{signIn.error.message}</p>}
        <LoadingButton type="submit" className="btn btn-primary" pending={signIn.isPending} disabled={!username || !password}>Sign in</LoadingButton>
        <p className="small">New here? <Link to="/sign-up">Create an account</Link></p>
      </form>
    </main>
  );
}
