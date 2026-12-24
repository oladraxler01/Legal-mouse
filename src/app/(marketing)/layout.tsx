import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import SiteMotion from "@/components/site/SiteMotion";
import "./site.css";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="lms">
      <SiteHeader />
      {children}
      <SiteFooter />
      <SiteMotion />
    </div>
  );
}
