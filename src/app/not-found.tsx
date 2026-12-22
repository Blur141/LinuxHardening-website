import Link from 'next/link';
import { Footer, Header } from '@/components/Header';

export default function NotFound() {
  return (
    <>
      <Header />
      <main className="lost">
        <h1>This page does not exist</h1>
        <p>The system or topic in the address is not in the guide. Releases that no longer get security updates have been removed.</p>
        <Link className="btn main" href="/">Choose your system</Link>
      </main>
      <Footer />
    </>
  );
}
