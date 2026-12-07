import { SecurityDirectory } from "@/components/market-data/security-directory";
import { ListingVerifier } from "@/components/market-data/listing-verifier";
export default function MarketsPage() {
  return <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8"><SecurityDirectory /><ListingVerifier /></div>;
}
