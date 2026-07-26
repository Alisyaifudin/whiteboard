// Minimal Cloudflare Worker — assets and SPA fallback are handled automatically
// via Cloudflare's asset serving and not_found_handling in wrangler.jsonc.
export default {
  async fetch(_request: Request): Promise<Response> {
    return new Response(null, { status: 404 });
  },
};
