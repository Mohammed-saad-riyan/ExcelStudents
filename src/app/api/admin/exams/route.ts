import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabase, generateId } from "@/lib/supabase";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as { role: string }).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Get exams with course info
  const { data: exams, error } = await supabase
    .from("exams")
    .select(`
      *,
      courses:course_id (id, title)
    `)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: "Failed to fetch exams" }, { status: 500 });
  }

  // Get attempt counts for each exam
  const examIds = exams?.map((e) => e.id) || [];
  const { data: attemptCounts } = await supabase
    .from("exam_attempts")
    .select("exam_id")
    .in("exam_id", examIds);

  const countMap: Record<string, number> = {};
  attemptCounts?.forEach((a) => {
    countMap[a.exam_id] = (countMap[a.exam_id] || 0) + 1;
  });

  // Transform exams
  const transformedExams = exams?.map((e) => ({
    id: e.id,
    title: e.title,
    description: e.description,
    courseId: e.course_id,
    courseIds: e.quiz_course_ids,
    type: e.type,
    examType: e.exam_type || e.type,
    duration: e.duration,
    totalMarks: e.total_marks,
    passingMarks: e.passing_marks,
    questions: e.questions,
    formUrl: e.form_url,
    isActive: e.is_active,
    createdAt: e.created_at,
    course: e.courses,
    _count: { attempts: countMap[e.id] || 0 },
  }));

  // Get courses for dropdown
  const { data: courses } = await supabase
    .from("courses")
    .select("id, title")
    .order("title");

  return NextResponse.json({ exams: transformedExams, courses });
}

async function validateQuizCourses(ids: unknown) {
  if (!Array.isArray(ids) || !ids.length || !ids.every(id => typeof id === "string" && id.length)) {
    return NextResponse.json({ error: "Select at least one course." }, { status: 400 });
  }
  const { data, error } = await supabase.from("courses").select("id").in("id", ids);
  if (error) return NextResponse.json({ error: "Could not check courses." }, { status: 500 });
  if (data.length !== new Set(ids).size) {
    return NextResponse.json({ error: "One or more selected courses no longer exist." }, { status: 400 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as { role: string }).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { type, title, description, courseId } = body;

  if (!title || !type || (type !== "final" && !courseId)) {
    return NextResponse.json({ error: "Title and type are required. Course is required for on-platform exams." }, { status: 400 });
  }

  // Google Form exam (external)
  if (type === "final") {
    const { formUrl, courseIds } = body;
    const invalid = await validateQuizCourses(courseIds);
    if (invalid) return invalid;
    const { data: exam, error } = await supabase
      .from("exams")
      .insert({
        id: generateId(),
        type: "final",
        exam_type: "google_form",
        title,
        description: description || "",
        course_id: null,
        quiz_course_ids: [...new Set(courseIds)],
        form_url: formUrl || null,
        duration: 0,
        total_marks: 0,
        passing_marks: 0,
        questions: "[]",
        sections: "[]",
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: "Failed to create exam" }, { status: 500 });
    }

    return NextResponse.json({ exam });
  }

  // On-platform exam with sections
  if (type === "on_platform") {
    const { duration, totalMarks, passingMarks, sections, instructions, isActive } = body;

    if (!duration || !sections || !sections.length) {
      return NextResponse.json({ error: "On-platform exams need duration and sections" }, { status: 400 });
    }

    const { data: exam, error } = await supabase
      .from("exams")
      .insert({
        id: generateId(),
        type: "on_platform",
        exam_type: "on_platform",
        title,
        description: description || "",
        course_id: courseId,
        duration,
        total_marks: totalMarks || 0,
        passing_marks: passingMarks || 0,
        questions: "[]",
        sections: JSON.stringify(sections),
        instructions: instructions || null,
        is_active: isActive ?? false,
      })
      .select()
      .single();

    if (error) {
      console.error("Error creating exam:", error);
      return NextResponse.json({ error: "Failed to create exam" }, { status: 500 });
    }

    return NextResponse.json({ exam });
  }

  // Legacy MCQ exam
  const { duration, totalMarks, passingMarks, questions } = body;

  if (!duration || !totalMarks || !passingMarks || !questions || !questions.length) {
    return NextResponse.json({ error: "MCQ exams need duration, marks, and questions" }, { status: 400 });
  }

  const { data: exam, error } = await supabase
    .from("exams")
    .insert({
      id: generateId(),
      type: "mcq",
      exam_type: "on_platform",
      title,
      description: description || "",
      course_id: courseId,
      duration,
      total_marks: totalMarks,
      passing_marks: passingMarks,
      questions: JSON.stringify(questions),
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: "Failed to create exam" }, { status: 500 });
  }

  return NextResponse.json({ exam });
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as { role: string }).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { examId, isActive, formUrl, title, description, duration, passingMarks, totalMarks, sections, instructions } = body;

  if (!examId) {
    return NextResponse.json({ error: "Exam ID required" }, { status: 400 });
  }

  const data: Record<string, unknown> = {};
  if (body.courseIds !== undefined) {
    const invalid = await validateQuizCourses(body.courseIds);
    if (invalid) return invalid;
    data.quiz_course_ids = [...new Set(body.courseIds)];
    data.course_id = null;
  }
  if (isActive !== undefined) data.is_active = isActive;
  if (formUrl !== undefined) data.form_url = formUrl;
  if (title !== undefined) data.title = title;
  if (description !== undefined) data.description = description;
  if (duration !== undefined) data.duration = duration;
  if (passingMarks !== undefined) data.passing_marks = passingMarks;
  if (totalMarks !== undefined) data.total_marks = totalMarks;
  if (sections !== undefined) data.sections = JSON.stringify(sections);
  if (instructions !== undefined) data.instructions = instructions;

  let update = supabase.from("exams").update(data).eq("id", examId);
  if (body.courseIds !== undefined) {
    update = update.or("exam_type.eq.google_form,and(type.eq.final,exam_type.is.null),and(type.eq.final,exam_type.eq.final)");
  }
  const { data: exam, error } = await update.select().single();

  if (error) {
    return NextResponse.json({ error: "Failed to update exam" }, { status: 500 });
  }

  return NextResponse.json({ exam });
}

export async function DELETE(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as { role: string }).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const examId = searchParams.get("id");

  if (!examId) {
    return NextResponse.json({ error: "Exam ID required" }, { status: 400 });
  }

  await supabase.from("exam_attempts").delete().eq("exam_id", examId);
  await supabase.from("exams").delete().eq("id", examId);

  return NextResponse.json({ message: "Exam deleted" });
}
