import Link from "next/link";
import { LoginForm } from "./LoginForm";
export const metadata = { title: "Sign in" };
export default function Login() {
  return (
    <div className="wrap grid min-h-[70dvh] place-items-center py-12">
      <div className="card w-full max-w-md p-7">
        <h1 className="display text-4xl">Sign in</h1>
        <p className="mt-2 text-sm text-muted">Retailers, administrators and customers with an account.</p>
        <LoginForm />
        <p className="mt-6 text-sm text-muted">New retailer? <Link className="btn-link" href="/merchant/register">List your shop</Link><br />Shopping? You don&apos;t need an account. <Link className="btn-link" href="/signup">Create one anyway</Link></p>
      </div>
    </div>
  );
}
