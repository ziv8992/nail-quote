// The SETTER wordmark. When a brand file is added at public/logo.png, swap it in here.
export function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <span className="inline-flex flex-col items-center gap-1.5" dir="ltr">
      <span className={`wordmark ${size === "lg" ? "text-4xl" : "text-2xl"}`}>SETTER</span>
      <span className="wordmark-sub">The Nail Protocol</span>
    </span>
  );
}
