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
  preRenderedStripDataUrl?: string | null;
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
    const stripBlobPromise: Promise<Blob> = options.preRenderedStripDataUrl
      ? Promise.resolve(dataUrlToBlob(options.preRenderedStripDataUrl))
      : composeStrip(options.photos, options.filterCss, options.designId).then(
          (canvas) =>
            new Promise<Blob>((resolve, reject) => {
              canvas.toBlob(
                (b) => (b ? resolve(b) : reject(new Error("Could not render strip image."))),
                "image/jpeg",
                0.92
              );
            })
        );

    const capturedShots = options.photos
      .map((src, i) => (src ? { index: i, src } : null))
      .filter((item): item is { index: number; src: string } => item !== null);

    const stripPath = `${userId}/${sessionId}/strip.jpg`;

    // Upload raw shots + composed strip concurrently instead of sequentially.
    const [photoRows, stripUploadError] = await Promise.all([
      Promise.all(
        capturedShots.map(async ({ index, src }) => {
          const blob = dataUrlToBlob(src);
          const path = `${userId}/${sessionId}/shot-${index + 1}.jpg`;
          const { error: uploadError } = await client.storage
            .from("cl1ck-media")
            .upload(path, blob, { contentType: blob.type, upsert: true });
          if (uploadError) {
            throw new Error(`Could not upload shot ${index + 1}: ${uploadError.message}`);
          }
          uploadedPaths.push(path);
          return {
            session_id: sessionId,
            slot_index: index,
            storage_path: path,
            uploaded_by: userId,
          };
        })
      ),
      stripBlobPromise.then(async (stripBlob) => {
        const { error } = await client.storage
          .from("cl1ck-media")
          .upload(stripPath, stripBlob, { contentType: "image/jpeg", upsert: true });
        if (!error) uploadedPaths.push(stripPath);
        return error;
      }),
    ]);

    if (stripUploadError) {
      throw new Error(`Could not upload strip: ${stripUploadError.message}`);
    }

    // Batch photo rows and strip row inserts together.
    const insertTasks = [
      client.from("strips").insert({
        session_id: sessionId,
        owner_id: userId,
        storage_path: stripPath,
        design_id: options.designId,
      }),
    ];
    if (photoRows.length > 0) {
      insertTasks.push(client.from("photos").insert(photoRows));
    }

    const insertResults = await Promise.all(insertTasks);
    for (const res of insertResults) {
      if (res.error) throw new Error(res.error.message);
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
