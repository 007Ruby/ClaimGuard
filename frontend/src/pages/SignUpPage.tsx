import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSignUp } from "../auth/session";
import { PRODUCT_NAME } from "../brand";

export function SignUpPage() {
  const navigate = useNavigate();
  const signUp = useSignUp();
  const [fields, setFields] = useState({ username: "", password: "", company_name: "" });
  const set = (key: keyof typeof fields) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setFields((current) => ({ ...current, [key]: event.target.value }));
  return (
    <main className="signin">
      <form
        className="signin-card"
        onSubmit={(event) => {
          event.preventDefault();
          signUp.mutate(fields, { onSuccess: () => navigate("/") });
        }}
      >
        <h1>Create a {PRODUCT_NAME} account</h1>
        <label className="field">
          Username
          <input autoComplete="username" value={fields.username} onChange={set("username")} />
        </label>
        <p className="quiet small">3 to 30 letters, numbers, dots, dashes or underscores. Colleagues add you to projects with it.</p>
        <label className="field">
          Password
          <input type="password" autoComplete="new-password" value={fields.password} onChange={set("password")} />
        </label>
        <p className="quiet small">At least 10 characters, not a common password.</p>
        <label className="field">
          Company name (optional)
          <input value={fields.company_name} onChange={set("company_name")} />
        </label>
        {signUp.isError && <p className="notice" role="alert">{signUp.error.message}</p>}
        <button type="submit" className="btn btn-primary" disabled={!fields.username || !fields.password || signUp.isPending}>
          Create account
        </button>
        <p className="small">Already have an account? <Link to="/sign-in">Sign in</Link></p>
      </form>
    </main>
  );
}
