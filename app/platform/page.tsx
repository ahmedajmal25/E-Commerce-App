import { getPlatform } from "@/lib/api";

const LandingPage = async () => {
  const platform = await getPlatform();
  return <main className="p-10">{platform.name}</main>;
};

export default LandingPage;
