import { LandingFeed } from "@/components/LandingFeed";
import { getOpenCases } from "@/lib/sample-data";

export default function HomePage() {
  const cases = getOpenCases("student");
  return <LandingFeed kind="student" cases={cases} />;
}
