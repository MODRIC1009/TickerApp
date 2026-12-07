import { SecurityDirectory } from "@/components/market-data/security-directory";
import { ListingVerifier } from "@/components/market-data/listing-verifier";
import Link from "next/link";
export default function MarketsPage() {
  return <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8"><SecurityDirectory /><ListingVerifier /><Link className="mt-4 inline-block text-sm text-accent underline" href="/methodology">View measured coverage and validation limits</Link></div>;
}
