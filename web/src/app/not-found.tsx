import Link from "next/link";

export default function NotFound() {
  return (
    <div className="max-w-xl py-8">
      <p className="font-medium text-brand">404</p>
      <h1 className="mt-1 text-3xl font-semibold">This page does not exist</h1>
      <Link href="/" className="btn mt-6">Go to the home page</Link>
    </div>
  );
}
