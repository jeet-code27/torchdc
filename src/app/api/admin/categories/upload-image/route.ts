import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/permissions";
import { uploadToCloudinary } from "@/lib/cloudinary";

/** Cloudinary folders this route uploads to, and who may upload to each */
const FOLDERS: Record<string, string[]> = {
  "torch/categories": ["categories.create", "categories.edit"],
  "torch/products": ["products.create", "products.edit"],
};
const MAX_BYTES = 10 * 1024 * 1024;

/**
 * POST /api/admin/categories/upload-image - category and product images → Cloudinary.
 * Takes either multipart form data ("file", optional "folder") or JSON { file: "data:image/...;base64,...", folder? }
 * (the category page and the product form send JSON).
 */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    let dataUri = "";
    let folder = "torch/categories";
    const type = req.headers.get("content-type") || "";

    if (type.includes("application/json")) {
      const body = await req.json().catch(() => ({}));
      dataUri = typeof body.file === "string" ? body.file : "";
      if (typeof body.folder === "string") folder = body.folder;
    } else if (type.includes("multipart/form-data") || type.includes("application/x-www-form-urlencoded")) {
      const formData = await req.formData();
      const file = formData.get("file");
      const f = formData.get("folder");
      if (typeof f === "string") folder = f;
      if (file instanceof File) {
        if (file.size > MAX_BYTES) {
          return NextResponse.json({ success: false, error: "Image is too big (max 10 MB)" }, { status: 400 });
        }
        const buffer = Buffer.from(await file.arrayBuffer());
        dataUri = `data:${file.type};base64,${buffer.toString("base64")}`;
      }
    } else {
      return NextResponse.json({ success: false, error: "Send the image as form data or JSON" }, { status: 415 });
    }

    const allowed = FOLDERS[folder];
    if (!allowed) {
      return NextResponse.json({ success: false, error: "Unknown upload folder" }, { status: 400 });
    }
    const hasAccess =
      user.role === "super_admin" || user.permissions.includes("*") || allowed.some((p) => user.permissions.includes(p));
    if (!hasAccess) {
      return NextResponse.json({ success: false, error: "Forbidden: you can't upload images here" }, { status: 403 });
    }

    if (!dataUri) {
      return NextResponse.json({ success: false, error: "No image file provided" }, { status: 400 });
    }
    if (!/^data:image\/(png|jpe?g|webp|gif|avif);base64,/i.test(dataUri)) {
      return NextResponse.json({ success: false, error: "Only PNG, JPG, WebP, GIF or AVIF images can be uploaded" }, { status: 400 });
    }
    // base64 is about 4/3 of the file size
    if ((dataUri.length - dataUri.indexOf(",") - 1) * 0.75 > MAX_BYTES) {
      return NextResponse.json({ success: false, error: "Image is too big (max 10 MB)" }, { status: 400 });
    }

    const uploadRes = await uploadToCloudinary(dataUri, folder);
    return NextResponse.json({ success: true, data: uploadRes, message: "Image uploaded to Cloudinary" });
  } catch (error: unknown) {
    console.error("Cloudinary upload error:", error);
    const errMessage = error instanceof Error ? error.message : "Failed to upload image";
    return NextResponse.json({ success: false, error: errMessage }, { status: 500 });
  }
}
