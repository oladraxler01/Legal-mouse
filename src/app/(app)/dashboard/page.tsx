import { createServerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import Link from "next/link";
import { 
  ArrowRight, 
  MessageSquare, 
  FileText, 
  Scale, 
  Users, 
  HelpCircle, 
  Upload,
  Search,
  BookMarked,
  Gavel,
  PlaySquare,
  UsersRound,
} from "lucide-react";
import ContinueLearning from "@/components/ContinueLearning";
import { StreakBadge } from "@/components/StreakTracker";

async function getDashboardData() {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
      },
    }
  );

  const { data: { session } } = await supabase.auth.getSession();
  const userMetadata = session?.user?.user_metadata;
  const userId = session?.user?.id;

  // Fetch profile for streak
  const { data: profile } = userId 
    ? await supabase.from("profiles").select("current_streak").eq("id", userId).single()
    : { data: null };

  // Fetch all legal insights to pick one for the day
  const { data: insights } = await supabase
    .from("legal_insights")
    .select("latin_term, meaning, principle");

  let dailyInsight = {
    latin_term: "Pacta Sunt Servanda",
    meaning: "Agreements must be kept.",
    principle: "The fundamental principle in international law that every treaty in force is binding upon the parties to it and must be performed by them in good faith."
  };

  if (insights && insights.length > 0) {
    // Generate a consistent index for the day
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, ""); // YYYYMMDD
    const seed = parseInt(today);
    const index = seed % insights.length;
    dailyInsight = insights[index];
  }

  return {
    user: {
      name: userMetadata?.full_name || "Student",
      initials: userMetadata?.full_name ? userMetadata.full_name.charAt(0) : "S",
      streak: profile?.current_streak || 0
    },
    dailyInsight
  };
}

export default async function DashboardPage() {
  const { user, dailyInsight } = await getDashboardData();

  const quickAccess = [
    { title: "AI Assistant", icon: MessageSquare, href: "/assistant" },
    { title: "Smart Notes", icon: FileText, href: "/notes" },
    { title: "Case Law", icon: Scale, href: "/authorities/cases" },
    { title: "Study Groups", icon: Users, href: "/groups" },
    { title: "Q&A Forum", icon: HelpCircle, href: "/community" },
    { title: "Contribute", icon: Upload, href: "/contribute" },
  ];

  const phoneQuickAccess = [
    { title: "Assistant", icon: MessageSquare, href: "/assistant" },
    { title: "Notes", icon: FileText, href: "/notes" },
    { title: "Case Law", icon: Scale, href: "/authorities/cases" },
    { title: "Coach", icon: Gavel, href: "/coach" },
    { title: "Videos", icon: PlaySquare, href: "/videos" },
    { title: "Groups", icon: UsersRound, href: "/groups" },
    { title: "Q&A", icon: HelpCircle, href: "/community" },
    { title: "Contribute", icon: Upload, href: "/contribute" },
  ];

  return (
    <div className="min-h-screen bg-surface text-on-surface p-6 md:p-12 pb-32 md:pb-12 transition-colors duration-300">
      {/* Header */}
      <header className="flex justify-between items-center mb-12">
        <div>
          <h1 className="font-headline text-3xl font-bold tracking-tight mb-1 text-on-surface">Legal Mouse</h1>
          <div className="flex items-center gap-3">
            <p className="font-body text-on-surface-variant/70 text-sm">Welcome back, {user.name}</p>
            <StreakBadge initial={user.streak} />
          </div>
        </div>
        <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center font-bold text-lg text-on-primary shadow-lg shadow-primary/20">
          {user.initials}
        </div>
      </header>

      {/* Search Bar */}
      <div className="relative mb-12 max-w-2xl">
        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
          <Search className="h-5 w-5 text-on-surface-variant/40" />
        </div>
        <input 
          type="text" 
          placeholder="Search cases, notes, or topics..." 
          className="w-full bg-surface-container-low border border-outline-variant/10 rounded-2xl py-4 pl-12 pr-4 text-sm font-label focus:border-primary/50 transition-all outline-none text-on-surface"
        />
      </div>

      {/* Daily Legal Insight Card */}
      <section className="mb-12">
        <div className="bg-primary rounded-3xl p-8 md:p-10 relative overflow-hidden group hover:shadow-2xl hover:shadow-primary/30 transition-all duration-500">
           <div className="relative z-10 text-on-primary">
              <div className="flex items-center gap-2 text-on-primary/80 text-xs font-bold uppercase tracking-widest mb-6">
                <BookMarked className="h-4 w-4" />
                Daily Legal Insight
              </div>
              <h2 className="font-headline text-3xl md:text-4xl font-bold mb-4 leading-tight">
                {dailyInsight.latin_term}
              </h2>
              <div className="space-y-4 mb-8">
                <p className="font-serif text-lg md:text-xl text-on-primary/90 leading-relaxed max-w-4xl italic">
                  "{dailyInsight.meaning}"
                </p>
                <p className="font-body text-sm md:text-base text-on-primary/70 leading-relaxed max-w-3xl">
                  {dailyInsight.principle}
                </p>
              </div>
              <Link href="/insights" className="inline-flex items-center gap-2 text-sm font-bold border-b border-on-primary/30 pb-0.5 hover:border-on-primary transition-all">
                View All Insights <ArrowRight className="h-4 w-4" />
              </Link>
           </div>
           <div className="absolute top-0 right-0 w-64 h-64 bg-on-primary/10 rounded-full blur-3xl -mr-32 -mt-32 group-hover:bg-on-primary/20 transition-colors duration-500" />
        </div>
      </section>

      {/* Quick Access Grid */}
      <section className="mb-10 md:mb-16">
        <h3 className="font-label text-sm font-bold uppercase tracking-[0.2em] text-on-surface-variant/50 mb-4 md:mb-8">Quick Access</h3>
        {/* Phone: small icon tiles, four to a row */}
        <div className="md:hidden grid grid-cols-4 gap-x-1 gap-y-4 rounded-3xl border border-outline-variant/10 bg-surface-container-low px-2 py-4">
          {phoneQuickAccess.map((item) => (
            <Link key={item.title} href={item.href} className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform">
              <span className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <item.icon className="h-[22px] w-[22px]" />
              </span>
              <span className="text-[11px] font-semibold text-on-surface-variant text-center leading-tight">{item.title}</span>
            </Link>
          ))}
        </div>
        <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {quickAccess.map((item) => (
            <Link 
              key={item.title} 
              href={item.href}
              className="bg-surface-container-low border border-outline-variant/5 p-6 rounded-2xl flex items-center gap-6 hover:bg-surface-container-high hover:border-primary/20 transition-all group"
            >
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform shadow-inner">
                <item.icon className="h-6 w-6" />
              </div>
              <span className="font-headline font-bold text-lg text-on-surface group-hover:text-primary transition-colors">{item.title}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Continue Learning */}
      <section>
        <h3 className="font-label text-sm font-bold uppercase tracking-[0.2em] text-on-surface-variant/50 mb-8">Continue Learning</h3>
        <ContinueLearning />
      </section>
    </div>
  );
}
