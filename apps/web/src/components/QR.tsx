import qrcode from "qrcode-generator";
import { useMemo } from "react";

// 公開版ツールURLのQR（ベクター）。患者情報はURLに入れない。
export default function QR({ url, size = "14mm", label }: { url: string; size?: string; label: string }) {
  const path = useMemo(() => {
    const q = qrcode(0, "M");
    q.addData(url);
    q.make();
    const n = q.getModuleCount();
    let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 1} ${r + 1}h1v1h-1z`;
    return { d, n: n + 2 };
  }, [url]);
  return (
    <svg className="qr" viewBox={`0 0 ${path.n} ${path.n}`} style={{ width: size, height: size }} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={path.n} height={path.n} fill="#fff" />
      <path d={path.d} fill="#111" />
    </svg>
  );
}
