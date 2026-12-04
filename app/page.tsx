import { CompactHeaderSearch } from "@/components/myComponents/subs/CompactHeaderSearch";
import { HeroBannerSection } from "@/components/myComponents/subs/hero";
import { HomeHealthConcernsSection } from "@/components/myComponents/subs/HomeHealthConcernsSection";
import {
  HomeCategoriesSection,
  HomeOffersSection,
} from "@/components/myComponents/subs/HomeCategoriesAndOffers";
import { DoYouKnowSection } from "@/components/myComponents/subs/DoYouKnowSection";
import { HealthPacksCarousel } from "@/components/myComponents/subs/HealthPacksCarousel";
import { RecentlyViewedSection } from "@/components/myComponents/subs/RecentlyViewedSection";
import { HomeAssistanceSection } from "@/components/myComponents/subs/HomeAssistanceSection";
import { HomeTrustAndInfoSection } from "@/components/myComponents/subs/HomeTrustAndInfoSection";
import { name } from "@/data/env";

export default function Home() {
  return (
    <main aria-label={name} className="bg-background text-foreground w-screen overflow-x-clip overflow-y-scroll">
      <CompactHeaderSearch />
      <HeroBannerSection />
      <HomeHealthConcernsSection />
      <HomeCategoriesSection />
      <DoYouKnowSection />
      <HealthPacksCarousel />
      <RecentlyViewedSection />
      <HomeOffersSection />
      <HomeAssistanceSection />
      <HomeTrustAndInfoSection />
    </main>
  );
}
