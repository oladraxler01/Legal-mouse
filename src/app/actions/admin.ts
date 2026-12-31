"use server";

import { cookies, headers } from "next/headers";
import { timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { NOTE_FOLDERS, folderForTag, folderTag, isNoteTag } from "@/lib/noteFolders";
import { TEMPLATE_FOLDERS } from "@/lib/templateFolders";
import { grantSvAccess, type SvPlanKind } from "@/lib/svBilling";
import { ADMIN_COOKIE, ADMIN_SESSION_SECONDS, createAdminToken, verifyAdminToken } from "@/lib/adminSession";

async function isAdmin(): Promise<boolean> {
  const cookieStore = await cookies();
  return verifyAdminToken(cookieStore.get(ADMIN_COOKIE)?.value);
}

// Initialize Supabase admin client with service role key to bypass RLS
function getAdminSupabase() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Missing Supabase credentials for admin service role.");
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

// -------------------------------------------------------------
// 1. Admin Authentication Actions
// -------------------------------------------------------------

// Slows down passphrase guessing: 5 wrong tries per address locks it for 15 minutes
// (per server instance), and every wrong try waits before answering.
const adminFails = new Map<string, { n: number; until: number }>();
const ADMIN_MAX_FAILS = 5;
const ADMIN_LOCK_MS = 15 * 60 * 1000;

function samePassphrase(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function loginAdminAction(formData: FormData): Promise<{ success: boolean; error?: string }> {
  try {
    const h = await headers();
    const ip = (h.get("x-forwarded-for") || "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
    const now = Date.now();
    const rec = adminFails.get(ip);
    if (rec && rec.n >= ADMIN_MAX_FAILS && rec.until > now) {
      return { success: false, error: "Too many wrong attempts. Try again in 15 minutes." };
    }

    const password = (formData.get("password") as string)?.trim();
    const masterPassphrase = process.env.ADMIN_MASTER_PASSPHRASE;

    if (!masterPassphrase) {
      return { success: false, error: "Admin access is not configured. Set ADMIN_MASTER_PASSPHRASE on the server." };
    }

    if (!password) {
      return { success: false, error: "Please enter the admin master passphrase." };
    }

    if (!samePassphrase(password, masterPassphrase)) {
      const cur = rec && rec.until > now ? rec : { n: 0, until: now + ADMIN_LOCK_MS };
      adminFails.set(ip, { n: cur.n + 1, until: cur.until });
      console.warn("Admin login failed", { ip, attempts: cur.n + 1 });
      await new Promise((r) => setTimeout(r, 1500));
      return { success: false, error: "Incorrect passphrase. Access denied." };
    }
    adminFails.delete(ip);

    // Set a signed, expiring HTTP-only session cookie
    const cookieStore = await cookies();
    cookieStore.set(ADMIN_COOKIE, await createAdminToken(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: ADMIN_SESSION_SECONDS,
    });

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Authentication failed." };
  }
}

export async function logoutAdminAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE);
  redirect("/admin/login");
}

// -------------------------------------------------------------
// 2. Universal Upload Pipeline Server Action
// -------------------------------------------------------------

export type DocumentCategory = "Templates" | "Summary Notes" | "Authorities" | "Video Vault";

export interface UploadActionResult {
  success: boolean;
  message?: string;
  error?: string;
  data?: any;
}

/**
 * Gives the browser a one-time link to upload a file straight to storage. Server actions only
 * accept about 1MB, so big notes, statutes and templates must not go through the server.
 */
export async function adminUploadUrlAction(category: string, fileName: string): Promise<{ path?: string; token?: string; error?: string }> {
  if (!(await isAdmin())) return { error: "Unauthorized. Please log in as admin." };
  const dot = fileName.lastIndexOf(".");
  const ext = dot > 0 ? fileName.slice(dot).toLowerCase().replace(/[^.a-z0-9]/g, "").slice(0, 10) : "";
  const base = (dot > 0 ? fileName.slice(0, dot) : fileName).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80) || "file";
  const folder = category.toLowerCase().replace(/[^a-z]+/g, "_").replace(/^_|_$/g, "") || "file";
  const path = `admin/${folder}/${Date.now()}_${base}${ext}`;
  const { data, error } = await getAdminSupabase().storage.from("contributions").createSignedUploadUrl(path);
  if (error || !data) return { error: `Couldn't start the upload: ${error?.message || "unknown error"}` };
  return { path: data.path, token: data.token };
}

export async function universalUploadAction(formData: FormData): Promise<UploadActionResult> {
  try {
    // Verify admin session cookie
    if (!(await isAdmin())) {
      return { success: false, error: "Unauthorized. Please log in as admin." };
    }

    const supabase = getAdminSupabase();

    const category = formData.get("category") as DocumentCategory;
    const title = (formData.get("title") as string)?.trim();
    const isExternalLink = formData.get("is_external_link") === "true";
    const externalUrl = (formData.get("external_url") as string)?.trim();
    const file = formData.get("file") as File | null;
    // Files are uploaded straight to storage by the browser (see adminUploadUrlAction), so big files work.
    const storedPath = ((formData.get("storage_path") as string) || "").trim();

    if (!title) {
      return { success: false, error: "Title is required." };
    }

    // Resolve resource URL (either file upload or external link)
    let resourceUrl = "";

    if (isExternalLink) {
      if (!externalUrl) {
        return { success: false, error: "Please provide an external URL." };
      }
      resourceUrl = externalUrl;
    } else if (storedPath) {
      if (!/^admin\/[a-z_]+\/[\w.-]+$/.test(storedPath)) {
        return { success: false, error: "The uploaded file wasn't found. Please try again." };
      }
      resourceUrl = supabase.storage.from("contributions").getPublicUrl(storedPath).data.publicUrl;
    } else {
      if (!file || file.size === 0) {
        return { success: false, error: "Please select a file to upload or provide an external link." };
      }

      // Upload file to Supabase 'contributions' storage bucket
      const fileExt = file.name.substring(file.name.lastIndexOf("."));
      const sanitizedName = file.name
        .replace(/\.[^/.]+$/, "")
        .replace(/[^a-zA-Z0-9_-]/g, "_");
      const storagePath = `admin/${category.toLowerCase().replace(/\s+/g, "_")}/${Date.now()}_${sanitizedName}${fileExt}`;

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("contributions")
        .upload(storagePath, buffer, {
          contentType: file.type || "application/octet-stream",
          upsert: true,
        });

      if (uploadError) {
        return { success: false, error: `Storage upload failed: ${uploadError.message}` };
      }

      const { data: publicUrlData } = supabase.storage
        .from("contributions")
        .getPublicUrl(uploadData.path);

      resourceUrl = publicUrlData.publicUrl;
    }

    // Dynamic routing logic based on Document Category
    if (category === "Summary Notes") {
      const folderSlug = (formData.get("note_folder") as string) || "";
      const folder = NOTE_FOLDERS.find((f) => f.slug === folderSlug);
      if (!folder) {
        return { success: false, error: "Please choose which Summary Notes folder this belongs to." };
      }
      const summary = (formData.get("summary") as string)?.trim() || "";
      const slug = `${folder.slug}-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${Date.now().toString(36)}`;

      const { data, error } = await supabase.from("notes").insert({
        title,
        file_url: resourceUrl,
        slug,
        summary,
        core_content: "",
        course_tag: folderTag(folder),
      }).select().single();

      if (error) {
        return { success: false, error: `Failed to add note: ${error.message}` };
      }

      return {
        success: true,
        message: `Note "${title}" added to the ${folder.name} folder in Summary Notes.`,
        data,
      };
    } else if (category === "Templates") {
      const summary = (formData.get("summary") as string)?.trim() || "";
      const coreContent = (formData.get("core_content") as string)?.trim() || "";
      const courseTag = (formData.get("course_tag") as string)?.trim() || "";
      if (!(TEMPLATE_FOLDERS as readonly string[]).includes(courseTag)) {
        return { success: false, error: "Choose a folder for this template: Filing, Contracts or Ethics." };
      }
      const customSlug = (formData.get("slug") as string)?.trim();
      const slug = customSlug || title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

      const { data, error } = await supabase.from("notes").insert({
        title,
        file_url: resourceUrl,
        slug,
        summary,
        core_content: coreContent,
        course_tag: courseTag,
      }).select().single();

      if (error) {
        return { success: false, error: `Failed to insert template: ${error.message}` };
      }

      return {
        success: true,
        message: `Template "${title}" published successfully!`,
        data,
      };
    } else if (category === "Authorities") {
      const authorityType = (formData.get("authority_type") as string) || "Statutes";
      const subType = (formData.get("sub_type") as string)?.trim() || null;

      // Map sub-dropdown to authorities table `type`
      let dbType = "Statute";
      if (authorityType === "Cases") {
        dbType = "Case";
      } else if (authorityType === "Black's Law Dictionary") {
        dbType = "Dictionary";
      } else {
        // For Statutes, use specific law type if selected (e.g. CONSTITUTIONAL LAW) or "Statute"
        dbType = subType || "Statute";
      }

      const { data, error } = await supabase.from("authorities").insert({
        title,
        file_url: resourceUrl,
        type: dbType,
        sub_type: subType,
      }).select().single();

      if (error) {
        return { success: false, error: `Failed to insert authority: ${error.message}` };
      }

      return {
        success: true,
        message: `Authority "${title}" (${dbType}) published successfully!`,
        data,
      };
    } else if (category === "Video Vault") {
      const duration = (formData.get("duration") as string)?.trim() || "N/A";
      const tag = (formData.get("tag") as string)?.trim() || "General";
      const thumbnailUrl = (formData.get("thumbnail_url") as string)?.trim() || null;
      const description = (formData.get("description") as string)?.trim() || null;
      const cases = ((formData.get("cases") as string) || "")
        .split("\n")
        .map((c) => c.trim())
        .filter(Boolean)
        .slice(0, 20);

      // Extract YouTube ID if applicable
      let youtubeId: string | null = null;
      if (resourceUrl.includes("youtube.com") || resourceUrl.includes("youtu.be")) {
        const match = resourceUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
        if (match) {
          youtubeId = match[1];
        }
      }

      const base = {
        title,
        video_url: resourceUrl,
        duration,
        thumbnail_url: thumbnailUrl || (youtubeId ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg` : null),
        tag,
      };
      let { data, error } = await supabase.from("videos").insert({ ...base, description, cases }).select().single();
      if (error && /description|cases/.test(error.message)) {
        // The 20261222 database step hasn't been run yet: save without description and cases.
        ({ data, error } = await supabase.from("videos").insert(base).select().single());
      }

      if (error) {
        // Fallback: If table 'videos' isn't created yet, record into authorities with video_url or notify
        return { success: false, error: `Failed to insert video: ${error.message}. Please ensure the 'videos' table is created in Supabase.` };
      }

      return {
        success: true,
        message: `Video "${title}" published to Video Vault successfully!`,
        data,
      };
    }

    return { success: false, error: "Invalid document category selected." };
  } catch (err: any) {
    console.error("universalUploadAction error:", err);
    return { success: false, error: err.message || "An unexpected error occurred during upload." };
  }
}

// -------------------------------------------------------------
// 3. Announcements Server Actions
// -------------------------------------------------------------

export async function postAnnouncementAction(formData: FormData): Promise<UploadActionResult> {
  try {
    if (!(await isAdmin())) {
      return { success: false, error: "Unauthorized. Please log in as admin." };
    }

    const title = (formData.get("title") as string)?.trim();
    const message = (formData.get("message") as string)?.trim();
    const isActive = formData.get("is_active") === "on" || formData.get("is_active") === "true";

    if (!title || !message) {
      return { success: false, error: "Both title and message are required." };
    }

    const supabase = getAdminSupabase();

    const { data, error } = await supabase.from("announcements").insert({
      title,
      message,
      is_active: isActive,
    }).select().single();

    if (error) {
      return { success: false, error: `Failed to post announcement: ${error.message}. Please ensure the 'announcements' table is created.` };
    }

    return {
      success: true,
      message: "Announcement posted successfully!",
      data,
    };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to post announcement." };
  }
}

export async function getAnnouncementsAction() {
  try {
    if (!(await isAdmin())) return [];
    const supabase = getAdminSupabase();
    const { data, error } = await supabase
      .from("announcements")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(10);

    if (error) {
      return [];
    }
    return data || [];
  } catch {
    return [];
  }
}


// -------------------------------------------------------------
// 4. Student contributions review
// -------------------------------------------------------------

export interface PendingContribution {
  id: string;
  title: string;
  folder: string | null;
  file_url: string;
  created_at: string;
  author_name: string;
}

export async function getPendingContributionsAction(): Promise<PendingContribution[]> {
  try {
    if (!(await isAdmin())) return [];
    const supabase = getAdminSupabase();
    const { data, error } = await supabase
      .from("contributions")
      .select("id, title, folder, file_url, created_at, author_id")
      .eq("status", "pending")
      .order("created_at", { ascending: true })
      .limit(100);
    if (error || !data) return [];
    const ids = Array.from(new Set(data.map((c) => c.author_id)));
    const { data: profiles } = await supabase.from("profiles").select("id, full_name").in("id", ids);
    const names = new Map((profiles || []).map((p) => [p.id, p.full_name as string | null]));
    return data.map((c) => ({
      id: c.id,
      title: c.title,
      folder: c.folder,
      file_url: c.file_url,
      created_at: c.created_at,
      author_name: names.get(c.author_id) || "Student",
    }));
  } catch {
    return [];
  }
}

export async function reviewContributionAction(formData: FormData): Promise<UploadActionResult> {
  try {
    if (!(await isAdmin())) {
      return { success: false, error: "Unauthorized. Please log in as admin." };
    }
    const id = formData.get("id") as string;
    const decision = formData.get("decision") as "approve" | "reject";
    const supabase = getAdminSupabase();

    const { data: contribution, error } = await supabase.from("contributions").select("*").eq("id", id).single();
    if (error || !contribution) return { success: false, error: "Contribution not found." };
    if (contribution.status !== "pending") return { success: false, error: "This contribution was already reviewed." };

    if (decision === "reject") {
      const reviewNote = ((formData.get("review_note") as string) || "").trim() || null;
      await supabase.from("contributions").update({ status: "rejected", review_note: reviewNote, reviewed_at: new Date().toISOString() }).eq("id", id);
      return { success: true, message: `"${contribution.title}" sent back to the student.` };
    }

    const folder = NOTE_FOLDERS.find((f) => f.slug === (formData.get("folder") as string)) || NOTE_FOLDERS.find((f) => f.slug === contribution.folder);
    if (!folder) return { success: false, error: "Choose a Summary Notes folder before approving." };
    const title = ((formData.get("title") as string) || contribution.title).trim();

    const { data: note, error: noteError } = await supabase
      .from("notes")
      .insert({
        title,
        file_url: contribution.file_url,
        slug: `${folder.slug}-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${Date.now().toString(36)}`,
        summary: "Contributed by a Legal Mouse student",
        core_content: "",
        course_tag: folderTag(folder),
      })
      .select("id")
      .single();
    if (noteError || !note) return { success: false, error: `Couldn't publish: ${noteError?.message}` };

    await supabase
      .from("contributions")
      .update({ status: "approved", folder: folder.slug, published_note_id: note.id, reviewed_at: new Date().toISOString() })
      .eq("id", id);

    // Credit the student.
    const { data: profile } = await supabase.from("profiles").select("contributions, reputation").eq("id", contribution.author_id).maybeSingle();
    if (profile) {
      await supabase
        .from("profiles")
        .update({ contributions: (profile.contributions || 0) + 1, reputation: (profile.reputation || 0) + 50 })
        .eq("id", contribution.author_id);
    }

    return { success: true, message: `"${title}" published to the ${folder.name} folder.` };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Review failed." };
  }
}

// -------------------------------------------------------------
// 5. Manage templates (move between folders, rename, delete)
// -------------------------------------------------------------

export interface TemplateRow {
  id: string;
  title: string;
  course_tag: string | null;
  file_url: string | null;
}

export async function listTemplatesAction(): Promise<TemplateRow[]> {
  try {
    if (!(await isAdmin())) return [];
    const supabase = getAdminSupabase();
    const { data } = await supabase.from("notes").select("id, title, course_tag, file_url").order("title");
    return ((data || []) as TemplateRow[]).filter((t) => !isNoteTag(t.course_tag));
  } catch {
    return [];
  }
}

export async function updateTemplateAction(formData: FormData): Promise<UploadActionResult> {
  try {
    if (!(await isAdmin())) return { success: false, error: "Unauthorized. Please log in as admin." };
    const id = formData.get("id") as string;
    const title = ((formData.get("title") as string) || "").trim();
    const folder = (formData.get("course_tag") as string) || "";
    if (!id || !title) return { success: false, error: "A template needs a title." };
    if (!(TEMPLATE_FOLDERS as readonly string[]).includes(folder)) return { success: false, error: "Choose Filing, Contracts or Ethics." };
    const { error } = await getAdminSupabase().from("notes").update({ title, course_tag: folder }).eq("id", id);
    if (error) return { success: false, error: error.message };
    return { success: true, message: `"${title}" saved in ${folder}.` };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Couldn't save the template." };
  }
}

// -------------------------------------------------------------
// 5b. Manage notes (rename, move to another course folder, replace the file, delete)
// -------------------------------------------------------------

export interface NoteRow {
  id: string;
  title: string;
  folder: string; // folder slug ("" when the note's tag isn't a known folder)
  file_url: string | null;
  created_at: string | null;
}

export async function listNotesAction(): Promise<NoteRow[]> {
  try {
    if (!(await isAdmin())) return [];
    const { data } = await getAdminSupabase().from("notes").select("id, title, course_tag, file_url, created_at").order("title").limit(5000);
    return ((data || []) as { id: string; title: string; course_tag: string | null; file_url: string | null; created_at: string | null }[])
      .filter((n) => isNoteTag(n.course_tag))
      .map((n) => ({ id: n.id, title: n.title, folder: folderForTag(n.course_tag)?.slug || "", file_url: n.file_url, created_at: n.created_at }));
  } catch {
    return [];
  }
}

export async function updateNoteAction(id: string, title: string, folderSlug: string): Promise<UploadActionResult> {
  try {
    if (!(await isAdmin())) return { success: false, error: "Unauthorized. Please log in as admin." };
    const name = title.trim();
    const folder = NOTE_FOLDERS.find((f) => f.slug === folderSlug);
    if (!id || !name) return { success: false, error: "A note needs a title." };
    if (!folder) return { success: false, error: "Choose the course folder for this note." };
    const { error } = await getAdminSupabase().from("notes").update({ title: name, course_tag: folderTag(folder) }).eq("id", id);
    if (error) return { success: false, error: error.message };
    return { success: true, message: `"${name}" saved in ${folder.label || folder.name}.` };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Couldn't save the note." };
  }
}

/** Points a note at a new file the browser already uploaded with adminUploadUrlAction. */
export async function replaceNoteFileAction(id: string, storagePath: string): Promise<UploadActionResult> {
  try {
    if (!(await isAdmin())) return { success: false, error: "Unauthorized. Please log in as admin." };
    if (!id || !/^admin\/[a-z_]+\/[\w.-]+$/.test(storagePath)) return { success: false, error: "The uploaded file wasn't found. Please try again." };
    const supabase = getAdminSupabase();
    const url = supabase.storage.from("contributions").getPublicUrl(storagePath).data.publicUrl;
    const { error } = await supabase.from("notes").update({ file_url: url }).eq("id", id);
    if (error) return { success: false, error: error.message };
    return { success: true, message: "File replaced. Students now get the new file." };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Couldn't replace the file." };
  }
}

export async function deleteTemplateAction(id: string): Promise<UploadActionResult> {
  try {
    if (!(await isAdmin())) return { success: false, error: "Unauthorized. Please log in as admin." };
    const { error } = await getAdminSupabase().from("notes").delete().eq("id", id);
    if (error) return { success: false, error: error.message };
    return { success: true, message: "Template deleted." };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Couldn't delete the template." };
  }
}

// -------------------------------------------------------------
// Project Supervisor: verify lecturers who request supervisor access
// -------------------------------------------------------------

export interface SupervisorRequest {
  user_id: string;
  full_name: string;
  title: string | null;
  institution: string;
  department: string | null;
  staff_email: string | null;
  account_email: string | null;
  status: "pending" | "approved" | "rejected";
  requested_at: string;
  access_until: string | null;
}

export async function listSupervisorRequestsAction(): Promise<SupervisorRequest[]> {
  try {
    if (!(await isAdmin())) return [];
    const supabase = getAdminSupabase();
    const { data, error } = await supabase
      .from("supervisors")
      .select("user_id, full_name, title, institution, department, staff_email, status, requested_at")
      .order("requested_at", { ascending: false })
      .limit(200);
    if (error || !data) return [];
    // The sign-in email helps confirm the person (e.g. a university address).
    const emails = new Map<string, string | null>();
    await Promise.all(
      data.map(async (r) => {
        const { data: u } = await supabase.auth.admin.getUserById(r.user_id);
        emails.set(r.user_id, u?.user?.email || null);
      })
    );
    const { data: access } = await supabase.from("sv_access").select("user_id, expires_at").eq("kind", "supervisor").in("user_id", data.map((r) => r.user_id));
    const until = new Map((access || []).map((a) => [a.user_id as string, a.expires_at as string]));
    return data.map((r) => ({ ...r, account_email: emails.get(r.user_id) || null, access_until: until.get(r.user_id) || null })) as SupervisorRequest[];
  } catch {
    return [];
  }
}

export async function reviewSupervisorAction(userId: string, decision: "approved" | "rejected"): Promise<{ success: boolean; error?: string }> {
  try {
    if (!(await isAdmin())) return { success: false, error: "Not authorised." };
    if (!["approved", "rejected"].includes(decision)) return { success: false, error: "Invalid decision." };
    const { error } = await getAdminSupabase()
      .from("supervisors")
      .update({ status: decision, reviewed_at: new Date().toISOString() })
      .eq("user_id", userId);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

// -------------------------------------------------------------
// Project Supervisor: paid access (manual grants for bank transfers, promos and refunds)
// -------------------------------------------------------------

export interface SvAccessRow {
  user_id: string;
  email: string | null;
  name: string | null;
  kind: SvPlanKind;
  expires_at: string;
  source: string;
  note: string | null;
}

export async function listSvAccessAction(): Promise<SvAccessRow[]> {
  try {
    if (!(await isAdmin())) return [];
    const supabase = getAdminSupabase();
    const { data } = await supabase.from("sv_access").select("user_id, kind, expires_at, source, note").order("updated_at", { ascending: false }).limit(200);
    if (!data) return [];
    const ids = [...new Set(data.map((r) => r.user_id as string))];
    const { data: profiles } = await supabase.from("profiles").select("id, full_name").in("id", ids);
    const names = new Map((profiles || []).map((p) => [p.id as string, p.full_name as string | null]));
    const emails = new Map<string, string | null>();
    await Promise.all(
      ids.map(async (id) => {
        const { data: u } = await supabase.auth.admin.getUserById(id);
        emails.set(id, u?.user?.email || null);
      })
    );
    return data.map((r) => ({ ...r, email: emails.get(r.user_id) || null, name: names.get(r.user_id) || null })) as SvAccessRow[];
  } catch {
    return [];
  }
}

async function findUserIdByEmail(email: string): Promise<string | null> {
  const supabase = getAdminSupabase();
  const target = email.trim().toLowerCase();
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data?.users?.length) return null;
    const hit = data.users.find((u) => u.email?.toLowerCase() === target);
    if (hit) return hit.id;
    if (data.users.length < 1000) return null;
  }
  return null;
}

export async function grantSvAccessAction(input: { userId?: string; email?: string; kind: SvPlanKind; months: number; note?: string }): Promise<{ success: boolean; error?: string; expires?: string }> {
  try {
    if (!(await isAdmin())) return { success: false, error: "Not authorised." };
    if (input.kind !== "student" && input.kind !== "supervisor") return { success: false, error: "Choose student or supervisor." };
    const months = Math.round(Number(input.months));
    if (!(months >= 1 && months <= 36)) return { success: false, error: "Months must be between 1 and 36." };
    const userId = input.userId || (input.email ? await findUserIdByEmail(input.email) : null);
    if (!userId) return { success: false, error: "No Legal Mouse account uses that email." };
    const expires = await grantSvAccess(getAdminSupabase(), userId, input.kind, months, "manual", input.note?.trim() || "Granted by admin");
    return { success: true, expires };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export async function revokeSvAccessAction(userId: string, kind: SvPlanKind): Promise<{ success: boolean; error?: string }> {
  try {
    if (!(await isAdmin())) return { success: false, error: "Not authorised." };
    const { error } = await getAdminSupabase().from("sv_access").update({ expires_at: new Date().toISOString(), note: "Revoked by admin", updated_at: new Date().toISOString() }).eq("user_id", userId).eq("kind", kind);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

// -------------------------------------------------------------
// Manage content: find and delete anything posted by mistake
// -------------------------------------------------------------

export type ContentKind = "notes" | "authorities" | "videos" | "announcements" | "questions" | "answers";

export interface ContentRow {
  id: string;
  title: string;
  detail: string;
  created_at: string | null;
}

const CONTENT: Record<ContentKind, { table: string; title: (r: Record<string, unknown>) => string; detail: (r: Record<string, unknown>) => string; filter?: (r: Record<string, unknown>) => boolean }> = {
  notes: { table: "notes", title: (r) => String(r.title || "Untitled"), detail: (r) => String(r.course_tag || ""), filter: (r) => isNoteTag((r.course_tag as string) || null) },
  authorities: { table: "authorities", title: (r) => String(r.title || "Untitled"), detail: (r) => [r.type, r.sub_type].filter(Boolean).join(" · ") },
  videos: { table: "videos", title: (r) => String(r.title || "Untitled"), detail: (r) => String(r.tag || r.video_url || "") },
  announcements: { table: "announcements", title: (r) => String(r.title || "Untitled"), detail: (r) => `${r.is_active ? "Active" : "Inactive"} · ${String(r.message || "").slice(0, 120)}` },
  questions: { table: "questions", title: (r) => String(r.title || "Untitled"), detail: (r) => `${(r.tags as string[] | null)?.[0] || "General"} · ${r.answer_count ?? 0} answers` },
  answers: { table: "answers", title: (r) => String(r.body || "").slice(0, 140), detail: () => "Community answer" },
};

export async function listContentAction(kind: ContentKind, search = ""): Promise<{ rows: ContentRow[]; error?: string }> {
  try {
    if (!(await isAdmin())) return { rows: [], error: "Not authorised." };
    const cfg = CONTENT[kind];
    if (!cfg) return { rows: [], error: "Unknown content type." };
    const supabase = getAdminSupabase();
    let res = await supabase.from(cfg.table).select("*").order("created_at", { ascending: false }).limit(500);
    if (res.error) res = await supabase.from(cfg.table).select("*").limit(500); // table without created_at
    if (res.error) return { rows: [], error: res.error.message };
    const q = search.trim().toLowerCase();
    const rows = ((res.data || []) as Record<string, unknown>[])
      .filter((r) => !cfg.filter || cfg.filter(r))
      .map((r) => ({ id: String(r.id), title: cfg.title(r), detail: cfg.detail(r), created_at: (r.created_at as string) || null }))
      .filter((r) => !q || r.title.toLowerCase().includes(q) || r.detail.toLowerCase().includes(q));
    return { rows };
  } catch (err) {
    return { rows: [], error: (err as Error).message };
  }
}

export async function deleteContentAction(kind: ContentKind, id: string): Promise<{ success: boolean; error?: string }> {
  try {
    if (!(await isAdmin())) return { success: false, error: "Not authorised." };
    const cfg = CONTENT[kind];
    if (!cfg || !id) return { success: false, error: "Nothing to delete." };
    const supabase = getAdminSupabase();
    // Remove an uploaded file from storage too, if it lives in our bucket.
    const { data: row } = await supabase.from(cfg.table).select("*").eq("id", id).maybeSingle();
    const url = (row?.file_url as string) || "";
    const marker = "/storage/v1/object/public/contributions/";
    const { error } = await supabase.from(cfg.table).delete().eq("id", id);
    if (error) return { success: false, error: error.message };
    if (url.includes(marker)) await supabase.storage.from("contributions").remove([decodeURIComponent(url.split(marker)[1].split("?")[0])]);
    return { success: true };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

// -------------------------------------------------------------
// Waitlist: everyone who signed up on /waitlist
// -------------------------------------------------------------

export interface WaitlistEntry {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: string;
  institution: string | null;
  level: string | null;
  interests: string[];
  heard_from: string | null;
  invited_at: string | null;
  invite_token?: string | null;
  created_at: string;
  /** Campus Race code they joined with, and the ambassador it belongs to. */
  ref_code?: string | null;
  referred_by?: string | null;
}

export async function listWaitlistAction(): Promise<{ rows: WaitlistEntry[]; error?: string }> {
  try {
    if (!(await isAdmin())) return { rows: [], error: "Not authorised." };
    const db = getAdminSupabase();
    const base = "id, full_name, email, phone, role, institution, level, interests, heard_from, invited_at, invite_token, created_at";
    const list = (cols: string) => db.from("waitlist").select(cols).order("created_at", { ascending: false }).limit(5000);
    let { data, error } = await list(`${base}, ref_code`);
    if (error && /ref_code/.test(error.message)) ({ data, error } = await list(base)); // before the Campus Race SQL
    if (error) return { rows: [], error: error.code === "42P01" || error.code === "PGRST205" ? "Run supabase/migrations/20261204_waitlist.sql in Supabase to create the waitlist." : error.message };
    const rows = (data || []) as unknown as WaitlistEntry[];
    // Name the ambassador behind each code.
    const codes = [...new Set(rows.map((r) => r.ref_code).filter(Boolean))] as string[];
    if (codes.length) {
      const { data: amb } = await db.from("race_ambassadors").select("user_id, code").in("code", codes);
      const ambs = (amb || []) as { user_id: string; code: string }[];
      const { data: names } = ambs.length ? await db.from("profiles").select("id, full_name").in("id", ambs.map((a) => a.user_id)) : { data: [] };
      const nameOf = new Map(((names || []) as { id: string; full_name: string | null }[]).map((n) => [n.id, n.full_name || ""]));
      const byCode = new Map(ambs.map((a) => [a.code, nameOf.get(a.user_id) || ""]));
      rows.forEach((r) => {
        if (r.ref_code) r.referred_by = byCode.get(r.ref_code) || null;
      });
    }
    return { rows };
  } catch (err) {
    return { rows: [], error: (err as Error).message };
  }
}

export async function markWaitlistInvitedAction(ids: string[], invited: boolean): Promise<{ success: boolean; error?: string }> {
  try {
    if (!(await isAdmin())) return { success: false, error: "Not authorised." };
    if (!ids.length) return { success: true };
    // Undoing an invite also cancels the personal sign-up link.
    const patch = invited ? { invited_at: new Date().toISOString() } : { invited_at: null, invite_token: null };
    let { error } = await getAdminSupabase().from("waitlist").update(patch).in("id", ids);
    if (error && !invited && error.message.includes("invite_token")) ({ error } = await getAdminSupabase().from("waitlist").update({ invited_at: null }).in("id", ids));
    return error ? { success: false, error: error.message } : { success: true };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export async function deleteWaitlistAction(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    if (!(await isAdmin())) return { success: false, error: "Not authorised." };
    const { error } = await getAdminSupabase().from("waitlist").delete().eq("id", id);
    return error ? { success: false, error: error.message } : { success: true };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

// -------------------------------------------------------------
// Waitlist invites: personal sign-up links sent by email
// -------------------------------------------------------------

export interface InviteResult {
  success: boolean;
  error?: string;
  invited: number;
  emailed: number;
  /** Links for anyone whose email didn't send, so the admin can share them by hand. */
  links: { email: string; link: string; error?: string }[];
  invitedAt?: string;
}

async function inviteRows(rows: { id: string; email: string; full_name: string; invite_token: string | null }[]): Promise<InviteResult> {
  const { randomBytes } = await import("crypto");
  const { sendEmail, SITE_URL } = await import("@/lib/email");
  const { accessInviteEmail } = await import("@/lib/emailTemplates");
  const admin = getAdminSupabase();
  const invitedAt = new Date().toISOString();
  const out: InviteResult = { success: true, invited: 0, emailed: 0, links: [], invitedAt };
  for (const r of rows) {
    const token = r.invite_token || randomBytes(24).toString("hex");
    const { error } = await admin.from("waitlist").update({ invite_token: token, invited_at: invitedAt }).eq("id", r.id);
    if (error) {
      const missing = error.message.includes("invite_token");
      return { ...out, success: false, error: missing ? "Run supabase/migrations/20261205_waitlist_invites.sql in Supabase first." : error.message };
    }
    out.invited++;
    const link = `${SITE_URL}/register?invite=${token}`;
    const sent = await sendEmail({ to: r.email, ...accessInviteEmail({ name: r.full_name, link }) });
    if (sent.ok) out.emailed++;
    else out.links.push({ email: r.email, link, error: sent.error });
  }
  return out;
}

/** Invite people already on the waitlist (max 50 at a time). Re-sending reuses their link. */
export async function sendWaitlistInvitesAction(ids: string[]): Promise<InviteResult> {
  const empty: InviteResult = { success: false, invited: 0, emailed: 0, links: [] };
  try {
    if (!(await isAdmin())) return { ...empty, error: "Not authorised." };
    if (!ids.length) return { ...empty, success: true };
    if (ids.length > 50) return { ...empty, error: "Invite at most 50 people at a time." };
    const { data, error } = await getAdminSupabase().from("waitlist").select("id, email, full_name, invite_token").in("id", ids);
    if (error) return { ...empty, error: error.message.includes("invite_token") ? "Run supabase/migrations/20261205_waitlist_invites.sql in Supabase first." : error.message };
    return await inviteRows(data || []);
  } catch (err) {
    return { ...empty, error: (err as Error).message };
  }
}

/** Invite someone who isn't on the waitlist yet (e.g. a team member or tester). */
export async function inviteByEmailAction(fullName: string, email: string): Promise<InviteResult & { entry?: WaitlistEntry }> {
  const empty: InviteResult = { success: false, invited: 0, emailed: 0, links: [] };
  try {
    if (!(await isAdmin())) return { ...empty, error: "Not authorised." };
    const name = fullName.trim().slice(0, 120);
    const em = email.trim().toLowerCase();
    if (name.length < 2) return { ...empty, error: "Enter their name." };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) return { ...empty, error: "Enter a valid email." };
    const admin = getAdminSupabase();
    const cols = "id, full_name, email, phone, role, institution, level, interests, heard_from, invited_at, created_at, invite_token";
    let { data: row } = await admin.from("waitlist").select(cols).eq("email", em).maybeSingle();
    if (!row) {
      const ins = await admin.from("waitlist").insert({ full_name: name, email: em, role: "other", source: "admin-invite" }).select(cols).single();
      if (ins.error) return { ...empty, error: ins.error.message };
      row = ins.data;
    }
    const res = await inviteRows([row]);
    const { invite_token: _t, ...entry } = row; // eslint-disable-line @typescript-eslint/no-unused-vars
    return { ...res, entry: { ...(entry as WaitlistEntry), invited_at: res.invitedAt || null } };
  } catch (err) {
    return { ...empty, error: (err as Error).message };
  }
}

// -------------------------------------------------------------
// Email diagnostics for the Waitlist tab
// -------------------------------------------------------------

export async function emailStatusAction(): Promise<{ configured: boolean; via: string; from: string | null; missing: string[] } | null> {
  if (!(await isAdmin())) return null;
  const { emailSetup } = await import("@/lib/email");
  return emailSetup();
}

export async function sendTestEmailAction(to: string): Promise<{ success: boolean; error?: string }> {
  try {
    if (!(await isAdmin())) return { success: false, error: "Not authorised." };
    const email = to.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { success: false, error: "Enter a valid email address." };
    const { sendEmail, SITE_URL } = await import("@/lib/email");
    const res = await sendEmail({
      to: email,
      subject: "Legal Mouse test email",
      text: `This is a test from the Legal Mouse admin page. If you can read this, invite emails are working. ${SITE_URL}`,
      html: `<p>This is a test from the Legal Mouse admin page.</p><p>If you can read this, invite emails are working.</p><p><a href="${SITE_URL}">${SITE_URL}</a></p>`,
    });
    return res.ok ? { success: true } : { success: false, error: res.error };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

/** Phone notifications: which of the two Vercel keys are set, and how many phones are signed up. */
export async function pushSetupStatusAction(): Promise<{ ok: boolean; publicKey: boolean; privateKey: boolean; phones: number | null }> {
  if (!(await isAdmin())) return { ok: false, publicKey: false, privateKey: false, phones: null };
  let phones: number | null = null;
  try {
    const { count, error } = await getAdminSupabase().from("push_subscriptions").select("id", { count: "exact", head: true });
    if (!error) phones = count ?? 0;
  } catch {}
  return {
    ok: true,
    publicKey: !!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    privateKey: !!process.env.VAPID_PRIVATE_KEY,
    phones,
  };
}

// -------------------------------------------------------------
// Library files are private: admins open them with a short-lived link.
// -------------------------------------------------------------
export async function adminFileLinkAction(url: string): Promise<{ url?: string; error?: string }> {
  if (!(await isAdmin())) return { error: "Not signed in as admin." };
  const { parseStorageUrl } = await import("@/lib/storageFiles");
  const file = parseStorageUrl(url);
  if (!file) return { url };
  const { data, error } = await getAdminSupabase().storage.from(file.bucket).createSignedUrl(file.path, 900);
  if (error || !data?.signedUrl) return { error: error?.message || "Couldn't open the file." };
  return { url: data.signedUrl };
}
