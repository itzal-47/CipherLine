import { createClient } from "npm:@supabase/supabase-js@2.57.4";

// ============================================================
// media-access — acesso aos ficheiros de SALA (audio/, images/, rooms/)
//
// Os ficheiros de sala deixam de ter regras públicas no armazenamento.
// Esta função confirma que quem pede é participante da sala
// (participantId + participantSecret, validados na base de dados) e só
// então devolve endereços temporários para ver, enviar ou apagar.
//
// Ações (POST JSON):
//   { action: "download", participantId, participantSecret, paths: [..] }
//       -> { urls: { "<path>": "<url>" | null } }       (válidos 5 min)
//   { action: "upload", participantId, participantSecret, path }
//       -> { path, token }   (usar com uploadToSignedUrl; válido 2 h)
//   { action: "remove", participantId, participantSecret, paths: [..] }
//       -> { removed: n }
// ============================================================

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const BUCKET = "cipherline-media";
const MAX_PATHS = 50;
const DOWNLOAD_TTL_SECONDS = 300;

const UUID = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// Caminhos de sala permitidos (a sala vem do segredo do participante, nunca do cliente).
function roomPathPatterns(roomId: string): RegExp[] {
  return [
    new RegExp(`^audio/${roomId}/${UUID}\\.webm$`),
    new RegExp(`^images/${roomId}/${UUID}\\.(enc|jpg)$`),
    new RegExp(`^rooms/${roomId}/avatar-${UUID}\\.jpg$`),
  ];
}

function isAllowedPath(path: unknown, patterns: RegExp[]): path is string {
  return typeof path === "string" && path.length <= 300 && !path.includes("..") &&
    patterns.some((re) => re.test(path));
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);

  try {
    const body = await req.json();
    const action = body?.action;
    const participantId = typeof body?.participantId === "string" ? body.participantId : "";
    const participantSecret = typeof body?.participantSecret === "string" ? body.participantSecret : "";
    if (!participantId || !participantSecret) return json({ error: "UNAUTHORIZED" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) return json({ error: "Servidor mal configurado." }, 500);

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: roomId, error: authErr } = await admin.rpc("media_participant_room", {
      p_participant_id: participantId,
      p_secret: participantSecret,
    });
    if (authErr) return json({ error: "Falha ao validar o pedido." }, 500);
    if (!roomId || typeof roomId !== "string") return json({ error: "UNAUTHORIZED" }, 401);

    const patterns = roomPathPatterns(roomId);
    const storage = admin.storage.from(BUCKET);

    if (action === "upload") {
      if (!isAllowedPath(body.path, patterns)) return json({ error: "PATH_NOT_ALLOWED" }, 403);
      const { data, error } = await storage.createSignedUploadUrl(body.path, { upsert: true });
      if (error || !data) return json({ error: "Falha ao preparar o envio." }, 500);
      return json({ path: data.path, token: data.token });
    }

    if (action === "download" || action === "remove") {
      const paths = body.paths;
      if (!Array.isArray(paths) || paths.length === 0 || paths.length > MAX_PATHS) {
        return json({ error: "BAD_REQUEST" }, 400);
      }
      if (!paths.every((p) => isAllowedPath(p, patterns))) return json({ error: "PATH_NOT_ALLOWED" }, 403);

      if (action === "download") {
        const { data, error } = await storage.createSignedUrls(paths, DOWNLOAD_TTL_SECONDS);
        if (error || !data) return json({ error: "Falha ao preparar o acesso." }, 500);
        const urls: Record<string, string | null> = {};
        for (const item of data) {
          if (item.path) urls[item.path] = item.error ? null : item.signedUrl;
        }
        return json({ urls });
      }

      const { error } = await storage.remove(paths);
      if (error) return json({ error: "Falha ao apagar." }, 500);
      return json({ removed: paths.length });
    }

    return json({ error: "BAD_REQUEST" }, 400);
  } catch (_err) {
    console.error("[media-access] Falha ao processar o pedido.");
    return json({ error: "Falha ao processar o pedido." }, 500);
  }
});