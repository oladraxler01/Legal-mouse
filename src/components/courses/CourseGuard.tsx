"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useMyCourses } from "@/lib/coursesClient";

/** Students must pick their courses for the session before using the app. */
export default function CourseGuard() {
  const status = useMyCourses();
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (!status?.enabled || !status.needsPick) return;
    if (pathname.startsWith("/courses") || pathname.startsWith("/supervisor/lecturer") || pathname.startsWith("/pro/callback")) return;
    router.replace("/courses/pick");
  }, [status, pathname, router]);
  return null;
}
