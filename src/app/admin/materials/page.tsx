"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield,
  FileText,
  Plus,
  Trash2,
  Pencil,
  X,
  Upload,
  BookOpen,
  Filter,
  Eye,
  Download,
  Loader2,
} from "lucide-react";

interface Course {
  id: string;
  title: string;
}

interface Material {
  id: string;
  title: string;
  description: string | null;
  courseId: string;
  courseName: string;
  pdfUrl: string;
  pdfName: string;
  isDownloadable: boolean;
  createdAt: string;
}

export default function AdminMaterialsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [form, setForm] = useState({
    title: "",
    description: "",
    courseId: "",
    pdfUrl: "",
    pdfName: "",
    isDownloadable: false,
  });
  const [filterCourse, setFilterCourse] = useState<string>("all");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
    if (status === "authenticated" && (session?.user as { role?: string })?.role !== "admin") {
      router.push("/dashboard");
    }
  }, [status, session, router]);

  useEffect(() => {
    if (session && (session.user as { role?: string })?.role === "admin") {
      fetchMaterials();
    }
  }, [session]);

  const fetchMaterials = async () => {
    const res = await fetch("/api/admin/materials");
    const data = await res.json();
    setMaterials(data.materials || []);
    setCourses(data.courses || []);
    setLoading(false);
  };

  const handleUpload = async (file: File) => {
    setUploading(true);
    setUploadError("");
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();

      if (res.ok) {
        setForm((prev) => ({ ...prev, pdfUrl: data.url, pdfName: data.name }));
      } else {
        setUploadError(data.error || "Failed to upload file");
      }
    } catch {
      setUploadError("Failed to upload file. Please try again.");
    }
    setUploading(false);
  };

  const handleCreate = async () => {
    if (!form.title || !form.courseId || !form.pdfUrl) {
      setUploadError("Please fill in all required fields and upload a PDF");
      return;
    }
    setSaving(true);
    await fetch("/api/admin/materials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    await fetchMaterials();
    resetForm();
    setSaving(false);
  };

  const handleUpdate = async () => {
    if (!editingMaterial || !form.title || !form.courseId) return;
    setSaving(true);
    await fetch("/api/admin/materials", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: editingMaterial, ...form }),
    });
    await fetchMaterials();
    resetForm();
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/admin/materials?id=${id}`, { method: "DELETE" });
    await fetchMaterials();
    setConfirmDelete(null);
  };

  const startEdit = (material: Material) => {
    setForm({
      title: material.title,
      description: material.description || "",
      courseId: material.courseId,
      pdfUrl: material.pdfUrl,
      pdfName: material.pdfName,
      isDownloadable: material.isDownloadable,
    });
    setEditingMaterial(material.id);
    setShowForm(true);
  };

  const resetForm = () => {
    setForm({ title: "", description: "", courseId: "", pdfUrl: "", pdfName: "", isDownloadable: false });
    setEditingMaterial(null);
    setShowForm(false);
    setUploadError("");
  };

  const filteredMaterials = filterCourse === "all"
    ? materials
    : materials.filter((m) => m.courseId === filterCourse);

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#075aae]" />
      </div>
    );
  }

  if ((session?.user as { role?: string })?.role !== "admin") return null;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6 lg:space-y-8">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <Shield className="w-5 h-5 sm:w-6 sm:h-6 text-[#075aae]" />
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-gray-900">Course Materials</h1>
              </div>
              <p className="text-sm sm:text-base text-gray-500">Upload and manage PDF materials for each course</p>
            </div>
            <button
              onClick={() => setShowForm(true)}
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#075aae] to-[#0ea5e9] text-white font-medium rounded-xl hover:shadow-lg hover:shadow-blue-500/25 transition-all"
            >
              <Plus className="w-4 h-4" />
              Add Material
            </button>
          </div>
        </motion.div>

        {/* Filter */}
        {courses.length > 0 && (
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <select
              value={filterCourse}
              onChange={(e) => setFilterCourse(e.target.value)}
              className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
            >
              <option value="all">All Courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
          </div>
        )}

        {/* Materials List */}
        {filteredMaterials.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl p-8 sm:p-12 text-center border border-gray-100"
          >
            <BookOpen className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900">No materials yet</h3>
            <p className="text-gray-500 mt-1">Upload your first course material to get started.</p>
          </motion.div>
        ) : (
          <div className="grid gap-4">
            {filteredMaterials.map((material, i) => (
              <motion.div
                key={material.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="bg-white rounded-xl border border-gray-100 p-4 sm:p-6 hover:shadow-lg transition-shadow"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-gradient-to-br from-[#075aae] to-[#0ea5e9] rounded-xl flex items-center justify-center shrink-0">
                      <FileText className="w-6 h-6 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900">{material.title}</h3>
                      <p className="text-sm text-gray-500 mt-0.5">{material.courseName}</p>
                      {material.description && (
                        <p className="text-sm text-gray-600 mt-2 line-clamp-2">{material.description}</p>
                      )}
                      <div className="flex items-center gap-3 mt-3">
                        <span className="text-xs text-gray-400">{material.pdfName}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${
                          material.isDownloadable
                            ? "bg-green-100 text-green-700"
                            : "bg-amber-100 text-amber-700"
                        }`}>
                          {material.isDownloadable ? "Downloadable" : "View Only"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:shrink-0">
                    <a
                      href={material.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      title="View PDF"
                    >
                      <Eye className="w-5 h-5" />
                    </a>
                    <button
                      onClick={() => startEdit(material)}
                      className="p-2 text-gray-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                      title="Edit"
                    >
                      <Pencil className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => setConfirmDelete(material.id)}
                      className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Delete Confirmation */}
                <AnimatePresence>
                  {confirmDelete === material.id && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-4 p-4 bg-red-50 rounded-lg"
                    >
                      <p className="text-sm text-red-700 mb-3">Delete this material? This cannot be undone.</p>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleDelete(material.id)}
                          className="px-4 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700"
                        >
                          Delete
                        </button>
                        <button
                          onClick={() => setConfirmDelete(null)}
                          className="px-4 py-2 bg-white text-gray-700 text-sm font-medium rounded-lg border border-gray-200 hover:bg-gray-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </div>
        )}

        {/* Add/Edit Form Modal */}
        <AnimatePresence>
          {showForm && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
              onClick={(e) => e.target === e.currentTarget && resetForm()}
            >
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
              >
                <div className="p-6">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-bold text-gray-900">
                      {editingMaterial ? "Edit Material" : "Add Material"}
                    </h2>
                    <button onClick={resetForm} className="p-2 hover:bg-gray-100 rounded-lg">
                      <X className="w-5 h-5 text-gray-500" />
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">Title *</label>
                      <input
                        type="text"
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                        placeholder="e.g., Course Handbook"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">Course *</label>
                      <select
                        value={form.courseId}
                        onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                        className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none bg-white"
                      >
                        <option value="">Select course...</option>
                        {courses.map((c) => (
                          <option key={c.id} value={c.id}>{c.title}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">Description</label>
                      <textarea
                        value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                        rows={3}
                        className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none resize-none"
                        placeholder="Brief description of the material..."
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">PDF File *</label>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf"
                        onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
                        className="hidden"
                      />
                      {form.pdfUrl ? (
                        <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-xl">
                          <FileText className="w-5 h-5 text-green-600" />
                          <span className="text-sm text-green-700 flex-1 truncate">{form.pdfName}</span>
                          <button
                            onClick={() => fileInputRef.current?.click()}
                            className="text-sm text-green-600 hover:underline"
                          >
                            Replace
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => fileInputRef.current?.click()}
                          disabled={uploading}
                          className="w-full flex items-center justify-center gap-2 p-4 border-2 border-dashed border-gray-200 rounded-xl text-gray-500 hover:border-blue-300 hover:text-blue-600 transition-colors"
                        >
                          {uploading ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                          ) : (
                            <>
                              <Upload className="w-5 h-5" />
                              <span>Click to upload PDF</span>
                            </>
                          )}
                        </button>
                      )}
                      {uploadError && (
                        <p className="mt-2 text-sm text-red-600">{uploadError}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl">
                      <input
                        type="checkbox"
                        id="downloadable"
                        checked={form.isDownloadable}
                        onChange={(e) => setForm({ ...form, isDownloadable: e.target.checked })}
                        className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                      />
                      <label htmlFor="downloadable" className="flex-1">
                        <span className="text-sm font-medium text-gray-700">Allow Download</span>
                        <p className="text-xs text-gray-500 mt-0.5">
                          If unchecked, students can only view the PDF in browser
                        </p>
                      </label>
                    </div>
                  </div>

                  <div className="flex gap-3 mt-6">
                    <button
                      onClick={editingMaterial ? handleUpdate : handleCreate}
                      disabled={saving || !form.title || !form.courseId || !form.pdfUrl}
                      className="flex-1 flex items-center justify-center gap-2 px-5 py-3 bg-gradient-to-r from-[#075aae] to-[#0ea5e9] text-white font-medium rounded-xl hover:shadow-lg transition-all disabled:opacity-50"
                    >
                      {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                      {editingMaterial ? "Save Changes" : "Add Material"}
                    </button>
                    <button
                      onClick={resetForm}
                      className="px-5 py-3 bg-gray-100 text-gray-700 font-medium rounded-xl hover:bg-gray-200 transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
