import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabase, generateId } from "@/lib/supabase";

// GET - List all materials with course info
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as { role: string }).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Get all materials with course info
  const { data: materials, error } = await supabase
    .from("materials")
    .select(`
      *,
      courses:course_id (id, title)
    `)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching materials:", error);
    return NextResponse.json({ error: "Failed to fetch materials" }, { status: 500 });
  }

  // Get all courses for the dropdown
  const { data: courses } = await supabase
    .from("courses")
    .select("id, title")
    .order("title");

  return NextResponse.json({
    materials: materials?.map((m) => ({
      id: m.id,
      title: m.title,
      description: m.description,
      courseId: m.course_id,
      courseName: m.courses?.title || "Unknown",
      pdfUrl: m.pdf_url,
      pdfName: m.pdf_name,
      isDownloadable: m.is_downloadable,
      createdAt: m.created_at,
    })) || [],
    courses: courses || [],
  });
}

// POST - Create new material
export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as { role: string }).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { title, description, courseId, pdfUrl, pdfName, isDownloadable } = body;

  if (!title || !courseId || !pdfUrl) {
    return NextResponse.json({ error: "Title, course, and PDF are required" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("materials")
    .insert({
      id: generateId(),
      title,
      description: description || null,
      course_id: courseId,
      pdf_url: pdfUrl,
      pdf_name: pdfName || "document.pdf",
      is_downloadable: isDownloadable ?? false,
    })
    .select()
    .single();

  if (error) {
    console.error("Error creating material:", error);
    return NextResponse.json({ error: "Failed to create material" }, { status: 500 });
  }

  return NextResponse.json({ material: data });
}

// PATCH - Update material
export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as { role: string }).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { id, title, description, courseId, pdfUrl, pdfName, isDownloadable } = body;

  if (!id) {
    return NextResponse.json({ error: "Material ID required" }, { status: 400 });
  }

  const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (title) updateData.title = title;
  if (description !== undefined) updateData.description = description;
  if (courseId) updateData.course_id = courseId;
  if (pdfUrl) updateData.pdf_url = pdfUrl;
  if (pdfName) updateData.pdf_name = pdfName;
  if (isDownloadable !== undefined) updateData.is_downloadable = isDownloadable;

  const { error } = await supabase
    .from("materials")
    .update(updateData)
    .eq("id", id);

  if (error) {
    console.error("Error updating material:", error);
    return NextResponse.json({ error: "Failed to update material" }, { status: 500 });
  }

  return NextResponse.json({ message: "Material updated" });
}

// DELETE - Delete material
export async function DELETE(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as { role: string }).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "Material ID required" }, { status: 400 });
  }

  const { error } = await supabase
    .from("materials")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("Error deleting material:", error);
    return NextResponse.json({ error: "Failed to delete material" }, { status: 500 });
  }

  return NextResponse.json({ message: "Material deleted" });
}
