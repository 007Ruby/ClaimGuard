import { Route, Routes } from "react-router-dom";
import { RequireAuth } from "./auth/RequireAuth";
import { SignInPage } from "./pages/SignInPage";
import { PRODUCT_NAME } from "./brand";

export function App() {
  return (
    <Routes>
      <Route path="/sign-in" element={<SignInPage />} />
      <Route element={<RequireAuth />}>
        <Route path="*" element={<h1>{PRODUCT_NAME}</h1>} />
      </Route>
    </Routes>
  );
}
