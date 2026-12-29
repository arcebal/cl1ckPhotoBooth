import { supabaseClient } from "@/lib/supabase/client";
import { type StripDesignId, composeStrip } from "@/lib/strip";

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(",");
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
      return { ok: false, error: `Could not upload shot ${i + 1}: ${uploadError.message}` };
    }
    const { error: photoRowError } = await client.from("photos").insert({
      session_id: sessionId,
      slot_index: i,
      storage_path: path,
      uploaded_by: userId,
    });
    if (photoRowError) {
      return { ok: false, error: photoRowError.message };
    }
  }

  // Render and upload the finished strip JPEG.
  const canvas = await composeStrip(options.photos, options.filterCss, options.designId);
  const stripBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/jpeg", 0.92)
  );
  if (!stripBlob) {
    return { ok: false, error: "Could not render strip image." };
  }

  const stripPath = `${userId}/${sessionId}/strip.jpg`;
  const { error: stripUploadError } = await client.storage
    .from("cl1ck-media")
    .upload(stripPath, stripBlob, { contentType: "image/jpeg", upsert: true });
  if (stripUploadError) {
    return { ok: false, error: `Could not upload strip: ${stripUploadError.message}` };
  }

  const { error: stripRowError } = await client.from("strips").insert({
    session_id: sessionId,
    owner_id: userId,
    storage_path: stripPath,
    design_id: options.designId,
  });
  if (stripRowError) {
    return { ok: false, error: stripRowError.message };
  }

  return { ok: true, sessionId };
}
