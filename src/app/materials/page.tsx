"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { FileText, Eye, Download, Lock, BookOpen, Loader2 } from "lucide-react";

interface Material {
  id: string;
  title: string;
  description: string | null;
  courseId: string;
  courseTitle: string;
  pdfUrl: string;
  isDownloadable: boolean;
}

export default function MaterialsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    if (session) {
      fetch("/api/materials")
        .then((res) => res.json())
        .then((data) => {
          setMaterials(data.materials || []);
          setLoading(false);
        });
    }
  }, [session]);

  const handleView = (material: Material) => {
    // Open PDF in new tab (view only - browser handles this)
    window.open(material.pdfUrl, "_blank");
  };

  const handleDownload = (material: Material) => {
    if (!material.isDownloadable) return;
    // Create a download link
    const link = document.createElement("a");
    link.href = material.pdfUrl;
    link.download = material.title + ".pdf";
    link.target = "_blank";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#075aae]" />
      </div>
    );
  }

  // Group materials by course
  const materialsByCourse = materials.reduce((acc, material) => {
    if (!acc[material.courseTitle]) {
      acc[material.courseTitle] = [];
    }
    acc[material.courseTitle].push(material);
    return acc;
  }, {} as Record<string, Material[]>);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6 lg:space-y-8">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center gap-3 mb-1">
            <BookOpen className="w-5 h-5 sm:w-6 sm:h-6 text-[#075aae]" />
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-gray-900">Course Materials</h1>
          </div>
          <p className="text-sm sm:text-base text-gray-500">Access study materials for your enrolled courses.</p>
        </motion.div>

        {materials.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl p-8 sm:p-12 text-center border border-gray-100"
          >
            <Lock className="w-10 h-10 sm:w-12 sm:h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900">No materials available</h3>
            <p className="text-gray-500 mt-1">
              You need to be enrolled in a course to access its materials. Please contact the admin.
            </p>
          </motion.div>
        ) : (
          <div className="space-y-6">
            {Object.entries(materialsByCourse).map(([courseTitle, courseMaterials], courseIndex) => (
              <motion.div
                key={courseTitle}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: courseIndex * 0.1 }}
              >
                <h2 className="text-lg font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <div className="w-2 h-2 bg-[#075aae] rounded-full" />
                  {courseTitle}
                </h2>
                <div className="grid gap-3">
                  {courseMaterials.map((material, i) => (
                    <motion.div
                      key={material.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="bg-white rounded-xl border border-gray-100 p-4 sm:p-5 hover:shadow-lg transition-shadow"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3 sm:gap-4">
                          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-[#075aae] to-[#0ea5e9] rounded-xl flex items-center justify-center shrink-0">
                            <FileText className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-gray-900 text-sm sm:text-base">{material.title}</h3>
                            {material.description && (
                              <p className="text-xs sm:text-sm text-gray-500 mt-0.5 line-clamp-1">{material.description}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleView(material)}
                            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[#075aae] to-[#0ea5e9] text-white text-sm font-medium rounded-xl hover:shadow-lg hover:shadow-blue-500/25 transition-all"
                          >
                            <Eye className="w-4 h-4" />
                            View
                          </button>
                          {material.isDownloadable ? (
                            <button
                              onClick={() => handleDownload(material)}
                              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-green-500 text-white text-sm font-medium rounded-xl hover:bg-green-600 transition-colors"
                            >
                              <Download className="w-4 h-4" />
                              Download
                            </button>
                          ) : (
                            <span className="flex items-center gap-1.5 px-3 py-2 bg-gray-100 text-gray-500 text-xs font-medium rounded-lg">
                              <Lock className="w-3 h-3" />
                              View Only
                            </span>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
