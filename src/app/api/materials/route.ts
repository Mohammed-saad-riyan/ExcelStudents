import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

// GET /api/materials — get list of materials for enrolled courses or serve PDF
export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = session.user as { id: string; role: string };
  const { searchParams } = new URL(request.url);
  const materialId = searchParams.get("materialId");
  const action = searchParams.get("action");

  // If materialId provided, serve or redirect to the PDF
  if (materialId) {
    // Get the material
    const { data: material, error } = await supabase
      .from("materials")
      .select("*, courses:course_id (id, title)")
      .eq("id", materialId)
      .single();

    if (error || !material) {
      return NextResponse.json({ error: "Material not found" }, { status: 404 });
    }

    // Check enrollment (admin bypasses)
    if (user.role !== "admin") {
      const { data: enrollment } = await supabase
        .from("enrollments")
        .select("id")
        .eq("user_id", user.id)
        .eq("course_id", material.course_id)
        .single();

      if (!enrollment) {
        return NextResponse.json({ error: "You are not enrolled in this course" }, { status: 403 });
      }
    }

    // If download requested but not allowed, deny
    if (action === "download" && !material.is_downloadable) {
      return NextResponse.json({ error: "Download not allowed for this material" }, { status: 403 });
    }

    // Redirect to the PDF URL
    // For view-only, we could add headers but Supabase Storage URLs are direct
    return NextResponse.redirect(material.pdf_url);
  }

  // Return list of materials for enrolled courses
  if (user.role === "admin") {
    // Admin can see all materials
    const { data: materials } = await supabase
      .from("materials")
      .select(`
        *,
        courses:course_id (id, title)
      `)
      .order("created_at", { ascending: false });

    return NextResponse.json({
      materials: materials?.map((m) => ({
        id: m.id,
        title: m.title,
        description: m.description,
        courseId: m.course_id,
        courseTitle: m.courses?.title || "Unknown",
        pdfUrl: m.pdf_url,
        isDownloadable: m.is_downloadable,
      })) || [],
    });
  }

  // Student: only show enrolled course materials
  const { data: enrollments } = await supabase
    .from("enrollments")
    .select("course_id")
    .eq("user_id", user.id);

  if (!enrollments || enrollments.length === 0) {
    return NextResponse.json({ materials: [] });
  }

  const courseIds = enrollments.map((e) => e.course_id);

  const { data: materials } = await supabase
    .from("materials")
    .select(`
      *,
      courses:course_id (id, title)
    `)
    .in("course_id", courseIds)
    .order("created_at", { ascending: false });

  return NextResponse.json({
    materials: materials?.map((m) => ({
      id: m.id,
      title: m.title,
      description: m.description,
      courseId: m.course_id,
      courseTitle: m.courses?.title || "Unknown",
      pdfUrl: m.pdf_url,
      isDownloadable: m.is_downloadable,
    })) || [],
  });
}
