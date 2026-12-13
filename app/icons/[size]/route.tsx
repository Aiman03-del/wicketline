import { ImageResponse } from "next/og";

/** App icons generated from the stumps logo mark (same artwork as
 *  app/icon.svg) so the repo stays text-only and icons always match brand. */
export const dynamic = "force-static";

export function generateStaticParams() {
  return [{ size: "180" }, { size: "192" }, { size: "512" }, { size: "maskable-512" }];
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ size: string }> }
) {
  const { size: raw } = await params;
  const maskable = raw.startsWith("maskable");
  const size = maskable ? 512 : Math.min(512, Math.max(48, Number(raw) || 192));
  // Maskable icons keep the mark inside the central safe zone.
  const pad = maskable ? size * 0.2 : size * 0.1;
  const inner = size - pad * 2;
  const stumpW = inner * 0.085;
  const stumpH = inner * 0.52;
  const gap = inner * 0.16;
  const bailW = gap + stumpW;

  const stump = (left: number) => (
    <div
      style={{
        position: "absolute",
        left,
        top: inner * 0.2,
        width: stumpW,
        height: stumpH,
        borderRadius: stumpW,
        background: "#d4af5f",
      }}
    />
  );
  const bail = (left: number) => (
    <div
      style={{
        position: "absolute",
        left,
        top: inner * 0.13,
        width: bailW,
        height: stumpW * 0.85,
        borderRadius: stumpW,
        background: "#fffaf0",
      }}
    />
  );
  const x0 = inner / 2 - gap - stumpW * 1.5;

  return new ImageResponse(
    (
      <div
        style={{
          width: size,
          height: size,
          display: "flex",
          background: "#5b1220",
          position: "relative",
        }}
      >
        <div style={{ position: "absolute", left: pad, top: pad, width: inner, height: inner, display: "flex" }}>
          {bail(x0)}
          {bail(x0 + gap + stumpW)}
          {stump(x0)}
          {stump(x0 + gap + stumpW)}
          {stump(x0 + (gap + stumpW) * 2)}
          <div
            style={{
              position: "absolute",
              left: inner * 0.08,
              top: inner * 0.82,
              width: inner * 0.84,
              height: stumpW * 0.85,
              borderRadius: stumpW,
              background: "#b08d3c",
            }}
          />
        </div>
      </div>
    ),
    { width: size, height: size }
  );
}
