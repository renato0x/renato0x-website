import PortfolioClient from "@/components/portfolio-client";
import { getProjectStats } from "@/lib/github-stats";

export const revalidate = 3600;

export default async function Home() {
  const stats = await getProjectStats();
  return <PortfolioClient initialStats={stats} />;
}
