// Digital Asset Links for the Android TWA. Configure on Railway:
//   ANDROID_PACKAGE_NAME        e.g. app.railway.splitwise.twa
//   ANDROID_SHA256_FINGERPRINTS comma-separated SHA-256 signing cert fingerprints
export const dynamic = "force-dynamic";

export function GET() {
  const pkg = process.env.ANDROID_PACKAGE_NAME?.trim();
  const fingerprints = (process.env.ANDROID_SHA256_FINGERPRINTS ?? "")
    .split(",")
    .map((f) => f.trim().toUpperCase())
    .filter((f) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(f));

  const body =
    pkg && fingerprints.length > 0
      ? [
          {
            relation: ["delegate_permission/common.handle_all_urls"],
            target: {
              namespace: "android_app",
              package_name: pkg,
              sha256_cert_fingerprints: fingerprints,
            },
          },
        ]
      : [];

  return Response.json(body, { headers: { "cache-control": "public, max-age=300" } });
}
