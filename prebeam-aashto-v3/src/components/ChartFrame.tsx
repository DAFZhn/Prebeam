import type { ReactNode } from "react";

export default function ChartFrame({ title, desc, children, h = 340 }: { title: string; desc?: string; children: ReactNode; h?: number }) {
  return <div className="card overflow-hidden"><div className="border-b border-[#e0e3d8] px-4 py-3"><h3 className="text-xs font-extrabold uppercase tracking-[.04em]">{title}</h3>{desc && <p className="mt-1 text-[10px] leading-relaxed text-slate-500">{desc}</p>}</div><div className="w-full p-2" style={{ height: h }}>{children}</div></div>;
}

