import { supabaseClient } from "@/lib/supabase/client";
import { type StripDesignId, composeStrip } from "@/lib/strip";

function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(",");
  if (parts.length !== 2 || !parts[0].includes(";base64")) {
    throw new Error("Invalid photo data.");
  }
  const [header, base64] = parts;
  const mimeMatch = header.match(/data:(.*?);base64/);
  const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function saveSessionToCloud(options: {
  mode: "solo" | "duo" | "group";
  filterId: string;
  filterCss: string;
  designId: StripDesignId;
  photos: Array<string | null>;
}): Promise<{ ok: boolean; sessionId?: string; error?: string }> {
  const client = supabaseClient();
  if (!client) {
    return { ok: false, error: "Supabase is not configured yet." };
  }

  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError || !userData.user) {
    return { ok: false, error: "Sign in first to save your strip to the cloud." };
  }
  const userId = userData.user.id;

  const { data: session, error: sessionError } = await client
    .from("sessions")
    .insert({
      owner_id: userId,
      mode: options.mode,
      filter_id: options.filterId,
      design_id: options.designId,
    })
    .select("id")
    .single();

  if (sessionError || !session) {
    return { ok: false, error: sessionError?.message ?? "Could not create session." };
  }

  const sessionId = session.id as string;
  const uploadedPaths: string[] = [];

  async function rollback() {
    if (uploadedPaths.length > 0) {
      await client!.storage.from("cl1ck-media").remove(uploadedPaths);
    }
    await client!.from("sessions").delete().eq("id", sessionId);
  }

  try {
    // Upload all captured raw photos.
    for (let i = 0; i < options.photos.length; i++) {
      const src = options.photos[i];
      if (!src) continue;
      const blob = dataUrlToBlob(src);
      const path = `${userId}/${sessionId}/shot-${i + 1}.jpg`;
      const { error: uploadError } = await client.storage
        .from("cl1ck-media")
        .upload(path, blob, { contentType: blob.type, upsert: true });
      if (uploadError) {
        throw new Error(`Could not upload shot ${i + 1}: ${uploadError.message}`);
      }
      uploadedPaths.push(path);

      const { error: photoRowError } = await client.from("photos").insert({
        session_id: sessionId,
        slot_index: i,
        storage_path: path,
        uploaded_by: userId,
      });
      if (photoRowError) {
        throw new Error(photoRowError.message);
      }
    }

    // Render and upload the finished strip JPEG.
    const canvas = await composeStrip(options.photos, options.filterCss, options.designId);
    const stripBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.92)
    );
    if (!stripBlob) {
      throw new Error("Could not render strip image.");
    }

    const stripPath = `${userId}/${sessionId}/strip.jpg`;
    const { error: stripUploadError } = await client.storage
      .from("cl1ck-media")
      .upload(stripPath, stripBlob, { contentType: "image/jpeg", upsert: true });
    if (stripUploadError) {
      throw new Error(`Could not upload strip: ${stripUploadError.message}`);
    }
    uploadedPaths.push(stripPath);

    const { error: stripRowError } = await client.from("strips").insert({
      session_id: sessionId,
      owner_id: userId,
      storage_path: stripPath,
      design_id: options.designId,
    });
    if (stripRowError) {
      throw new Error(stripRowError.message);
    }

    return { ok: true, sessionId };
  } catch (err) {
    await rollback();
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not save strip to cloud.",
    };
  }
}
