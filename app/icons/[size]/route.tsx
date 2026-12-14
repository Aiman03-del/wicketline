import { ImageResponse } from "next/og";

/** PWA / apple-touch icons generated from Logo A (ChatGPT logo chosen by
 *  Siam: cream stumps + bails, brass ball, maroon ground) so the repo
 *  stays text-only and icons always match the brand. */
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
  const u = size / 100; // Logo A viewBox units
  const scale = maskable ? 0.78 : 0.96; // maskable safe zone
  const off = (100 - 100 * scale) / 2;
  const X = (v: number) => (off + v * scale) * u;
  const S = (v: number) => v * scale * u;

  const stump = (x: number, y: number, w: number, h: number, rotate: number) => (
    <div style={{
      position: "absolute", left: X(x), top: X(y), width: S(w), height: S(h),
      borderRadius: S(3.6), background: "#fae5c4",
      transform: `rotate(${rotate}deg)`, transformOrigin: "50% 100%",
    }} />
  );
  const bail = (x: number, y: number, rotate: number) => (
    <div style={{
      position: "absolute", left: X(x), top: X(y), width: S(3.6), height: S(2.7),
      borderRadius: S(1.2), background: "#fae5c4", transform: `rotate(${rotate}deg)`,
    }} />
  );

  return new ImageResponse(
    (
      <div style={{ width: size, height: size, display: "flex", background: "#5b1220", position: "relative" }}>
        {bail(27.5, 21.5, -14)}{bail(31.8, 20.4, -14)}{bail(36.1, 19.3, -14)}{bail(40.4, 18.2, -14)}
        {bail(56, 18.2, 14)}{bail(60.3, 19.3, 14)}{bail(64.6, 20.4, 14)}{bail(68.9, 21.5, 14)}
        {stump(30.5, 28, 8, 45, -3)}
        {stump(46, 25, 9, 48, 0)}
        {stump(61.5, 28, 8, 31, 4)}
        <div style={{
          position: "absolute", left: X(67 - 15.5), top: X(60 - 15.5),
          width: S(31), height: S(31), borderRadius: S(31), background: "#c89444",
          display: "flex",
        }} />
        <div style={{
          position: "absolute", left: X(15), top: X(75.5), width: S(70), height: S(2.6),
          borderRadius: S(2.6), background: "#fae5c4",
        }} />
      </div>
    ),
    { width: size, height: size }
  );
}
