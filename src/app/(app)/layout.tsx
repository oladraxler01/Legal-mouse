import Sidebar from "@/components/Sidebar";
import BottomNav from "@/components/BottomNav";
import LegalMouseAvatar from "@/components/assistant/LegalMouseAvatar";
import StreakTracker from "@/components/StreakTracker";
import InstallBanner from "@/components/pwa/InstallBanner";
import PushPrompt from "@/components/pwa/PushPrompt";
import KeyboardWatcher from "@/components/pwa/KeyboardWatcher";
import AmbassadorGuard from "@/components/pwa/AmbassadorGuard";
import LimitSheet from "@/components/pro/LimitSheet";
import CourseLockSheet from "@/components/courses/CourseLockSheet";
import CourseGuard from "@/components/courses/CourseGuard";
import SavedToast from "@/components/offline/SavedToast";
import ProfileSheet from "@/components/community/ProfileSheet";
import TourHost from "@/components/tour/TourHost";
import RaceActivator from "@/components/race/RaceActivator";
import AnnouncementPopup from "@/components/announce/AnnouncementPopup";
import ActivityPing from "@/components/announce/ActivityPing";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="lm-shell flex h-[100dvh] overflow-hidden bg-surface text-on-surface font-label">
      <Sidebar />
      <main className="lm-main flex-1 min-w-0 ml-0 md:ml-64 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0 overflow-y-auto overflow-x-hidden overscroll-y-contain">
        {children}
      </main>
      <BottomNav />
      <LegalMouseAvatar />
      <StreakTracker />
      <InstallBanner />
      <PushPrompt />
      <KeyboardWatcher />
      <AmbassadorGuard />
      <LimitSheet />
      <CourseLockSheet />
      <CourseGuard />
      <SavedToast />
      <ProfileSheet />
      <TourHost />
      <RaceActivator />
      <AnnouncementPopup />
      <ActivityPing />
    </div>
  );
}
